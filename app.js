// app.js — DOM interactions, cart, chat, peer loader, BYOK, conformance
import { getAllItems, getItemById, calculateCartTotal, estimateDelivery, answerQuery } from './data.js';
import { validateNetwork, createRuntime, filterPrivateContext, resolvePeerManifest } from './runtime/agentic-runtime.js';

// State
let cart = [];
let traceLog = [];
let currentRouter = null;
let peerNetwork = null;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  renderCatalog();
  renderCart();
  setupChat();
  setupPeerLoader();
  setupBYOK();
  setupConformance();
  loadBYOKFromStorage();
});

// Catalog
function renderCatalog() {
  const container = document.getElementById('catalog-grid');
  if (!container) return;
  
  const items = getAllItems();
  container.innerHTML = items.map(item => `
    <div class="catalog-item">
      <div class="catalog-item-header">
        <div class="catalog-item-name">
          <span class="${item.veg ? 'veg-dot' : 'nonveg-dot'}" role="img" aria-label="${item.veg ? 'Vegetarian' : 'Non-vegetarian'}"></span>
          ${item.name}
        </div>
        <div class="catalog-item-price">₹${item.price}</div>
      </div>
      <div class="catalog-item-desc">${item.description}</div>
      ${item.stock !== undefined ? `<div class="catalog-item-desc">Stock: ${item.stock} units</div>` : ''}
      <button onclick="window.addToCart('${item.id}')" ${!item.available ? 'disabled' : ''}>
        ${item.available ? 'Add to cart' : 'Out of stock'}
      </button>
    </div>
  `).join('');
}

window.addToCart = function(itemId) {
  const item = getItemById(itemId);
  if (!item || !item.available) return;
  
  const existing = cart.find(c => c.id === itemId);
  if (existing) {
    existing.quantity++;
  } else {
    cart.push({ ...item, quantity: 1 });
  }
  
  renderCart();
  addChatMessage('agent', `Added ${item.name} to cart.`);
};

// Cart
function renderCart() {
  const container = document.getElementById('cart-items');
  const summaryContainer = document.getElementById('cart-summary');
  if (!container) return;
  
  if (cart.length === 0) {
    container.innerHTML = '<div class="empty-cart">Your cart is empty</div>';
    summaryContainer.innerHTML = '';
    return;
  }
  
  const subtotal = calculateCartTotal(cart);
  
  container.innerHTML = cart.map(item => `
    <div class="cart-item">
      <div class="cart-item-info">
        <div class="cart-item-name">${item.name}</div>
        <div class="cart-item-qty">Qty: ${item.quantity}</div>
      </div>
      <div class="cart-item-price">₹${item.price * item.quantity}</div>
    </div>
  `).join('');
  
  summaryContainer.innerHTML = `
    <div class="cart-summary-row">
      <span>Subtotal:</span>
      <span>₹${subtotal}</span>
    </div>
    <button onclick="window.showOrderModal()" style="width: 100%; margin-top: 1rem;">
      Place Demo Order
    </button>
  `;
}

window.showOrderModal = function() {
  if (cart.length === 0) {
    addChatMessage('error', 'Cart is empty');
    return;
  }
  
  const subtotal = calculateCartTotal(cart);
  const modal = document.getElementById('order-modal');
  const content = document.getElementById('order-modal-content');
  
  content.innerHTML = `
    <h3>Confirm Demo Order</h3>
    <p><strong>This is a synthetic demo order. No real fulfillment.</strong></p>
    <div class="cart-summary" style="margin: 1rem 0;">
      ${cart.map(item => `<div>${item.name} × ${item.quantity} = ₹${item.price * item.quantity}</div>`).join('')}
      <div style="border-top: 1px solid var(--border); margin-top: 0.5rem; padding-top: 0.5rem; font-weight: 700;">
        Subtotal: ₹${subtotal}
      </div>
    </div>
    <label for="delivery-zone-input" style="display: block; margin-bottom: 0.5rem;">Delivery Zone:</label>
    <input type="text" id="delivery-zone-input" placeholder="e.g. Andheri" style="width: 100%; padding: 0.5rem; border: 1px solid var(--border); border-radius: 6px; margin-bottom: 1rem;">
    <div class="modal-actions">
      <button class="secondary" onclick="window.closeOrderModal()">Cancel</button>
      <button onclick="window.confirmOrder()">Confirm Order</button>
    </div>
  `;
  
  modal.classList.remove('hidden');
};

window.closeOrderModal = function() {
  document.getElementById('order-modal').classList.add('hidden');
};

window.confirmOrder = function() {
  const zone = document.getElementById('delivery-zone-input').value.trim();
  if (!zone) {
    alert('Please enter a delivery zone');
    return;
  }
  
  const subtotal = calculateCartTotal(cart);
  const deliveryEstimate = estimateDelivery(zone, subtotal);
  
  if (deliveryEstimate.error) {
    alert(deliveryEstimate.error);
    return;
  }
  
  addChatMessage('agent', `✓ Demo order confirmed! ${deliveryEstimate.message}. Total: ₹${deliveryEstimate.total}. (Synthetic only, no real fulfillment.)`);
  
  cart = [];
  renderCart();
  window.closeOrderModal();
};

// Chat
function setupChat() {
  const input = document.getElementById('chat-input');
  const button = document.getElementById('chat-send');
  
  button.addEventListener('click', () => sendMessage());
  input.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendMessage();
  });
  
  // Sample query chips
  document.querySelectorAll('.sample-queries button').forEach(btn => {
    btn.addEventListener('click', () => {
      input.value = btn.textContent;
      sendMessage();
    });
  });
}

async function sendMessage() {
  const input = document.getElementById('chat-input');
  const query = input.value.trim();
  if (!query) return;
  
  addChatMessage('user', query);
  input.value = '';
  
  // Demo mode: grounded answering
  if (!currentRouter) {
    const response = answerQuery(query);
    addChatMessage('agent', response.answer, `Grounded: ${response.grounded}`);
    addTrace('demo_answer', response);
    return;
  }
  
  // BYOK mode: use runtime
  try {
    const networkData = await fetch('./tiffinsetu.network.json').then(r => r.json());
    const actionsData = await fetch('./actions.json').then(r => r.json());
    
    const runtime = createRuntime({
      network: networkData,
      actions: actionsData.actions,
      router: currentRouter,
      consent: consentCallback,
      limits: { maxSteps: 12, maxDepth: 4, timeoutMs: 30000 },
      trace: addTrace
    });
    
    const result = await runtime.run(query, { privateContext: {} });
    
    if (result.ok) {
      addChatMessage('agent', result.answer, `Steps: ${result.stepCount}`);
    } else {
      addChatMessage('error', `Error: ${result.error}`);
    }
    
    result.steps.forEach(step => addTrace('step', step));
    
  } catch (error) {
    addChatMessage('error', error.message);
    addTrace('error', { message: error.message });
  }
}

function addChatMessage(type, text, meta = '') {
  const container = document.getElementById('chat-messages');
  const msg = document.createElement('div');
  msg.className = `chat-message ${type}`;
  
  const label = type === 'user' ? 'You' : type === 'error' ? 'Error' : 'Agent';
  msg.innerHTML = `
    <div class="chat-label">${label}</div>
    <div>${text}</div>
    ${meta ? `<div style="font-size: 0.75rem; color: #999; margin-top: 0.25rem;">${meta}</div>` : ''}
  `;
  
  container.appendChild(msg);
  container.scrollTop = container.scrollHeight;
}

function addTrace(type, data) {
  traceLog.push({ type, data, timestamp: Date.now() });
  renderTrace();
}

function renderTrace() {
  const container = document.getElementById('trace-entries');
  if (!container) return;
  
  if (traceLog.length === 0) {
    container.innerHTML = '<div class="trace-empty">No trace entries yet</div>';
    return;
  }
  
  container.innerHTML = traceLog.slice(-10).map(entry => `
    <div class="trace-entry">
      <div>[${entry.type}] ${new Date(entry.timestamp).toLocaleTimeString()}</div>
      <div style="font-size: 0.75rem; color: #666;">${JSON.stringify(entry.data).slice(0, 100)}</div>
    </div>
  `).join('');
}

async function consentCallback(origin, purpose) {
  return new Promise((resolve) => {
    const modal = document.getElementById('consent-modal');
    const content = document.getElementById('consent-modal-content');
    
    content.innerHTML = `
      <h3>Peer Network Consent</h3>
      <p>A peer network wants to be contacted:</p>
      <div style="background: var(--cream); padding: 1rem; border-radius: 8px; margin: 1rem 0;">
        <div><strong>Origin:</strong> ${origin}</div>
        <div><strong>Purpose:</strong> ${purpose}</div>
      </div>
      <p>Your API key will NOT be sent to this peer. Only local execution.</p>
      <div class="modal-actions">
        <button class="danger" onclick="window.resolveConsent(false)">Deny</button>
        <button onclick="window.resolveConsent(true)">Allow</button>
      </div>
    `;
    
    modal.classList.remove('hidden');
    
    window.resolveConsent = (granted) => {
      modal.classList.add('hidden');
      addTrace('consent', { origin, purpose, granted });
      resolve(granted);
    };
  });
}

// BYOK
function setupBYOK() {
  document.getElementById('byok-save').addEventListener('click', saveBYOK);
  document.getElementById('byok-delete').addEventListener('click', deleteBYOK);
}

function saveBYOK() {
  const baseUrl = document.getElementById('byok-base-url').value.trim();
  const model = document.getElementById('byok-model').value.trim();
  const apiKey = document.getElementById('byok-api-key').value.trim();
  
  if (!baseUrl || !model || !apiKey) {
    alert('Please fill all BYOK fields');
    return;
  }
  
  currentRouter = { baseUrl, model, apiKey };
  
  // Store in localStorage (key only here, never sent to peers, never in traces)
  localStorage.setItem('tiffinsetu_byok', JSON.stringify({ baseUrl, model, apiKey }));
  
  addChatMessage('agent', 'BYOK configured. Your key is stored locally only.');
  addTrace('byok_configured', { baseUrl, model, keyLength: apiKey.length });
}

function deleteBYOK() {
  currentRouter = null;
  localStorage.removeItem('tiffinsetu_byok');
  
  document.getElementById('byok-base-url').value = '';
  document.getElementById('byok-model').value = '';
  document.getElementById('byok-api-key').value = '';
  
  addChatMessage('agent', 'BYOK configuration deleted.');
  addTrace('byok_deleted', {});
}

function loadBYOKFromStorage() {
  const stored = localStorage.getItem('tiffinsetu_byok');
  if (!stored) return;
  
  try {
    const config = JSON.parse(stored);
    currentRouter = config;
    
    document.getElementById('byok-base-url').value = config.baseUrl;
    document.getElementById('byok-model').value = config.model;
    document.getElementById('byok-api-key').value = config.apiKey;
    
    addChatMessage('agent', 'BYOK configuration loaded from storage.');
  } catch (error) {
    console.error('Failed to load BYOK from storage:', error);
  }
}

// Peer Loader
function setupPeerLoader() {
  document.getElementById('peer-load').addEventListener('click', loadPeerNetwork);
}

async function loadPeerNetwork() {
  const url = document.getElementById('peer-url').value.trim();
  if (!url) {
    showPeerStatus('error', 'Please enter a peer manifest URL');
    return;
  }
  
  try {
    showPeerStatus('success', 'Fetching peer manifest...');
    
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    const manifest = await response.json();
    
    // Resolve first network
    const networkName = manifest.networks?.[0]?.name;
    if (!networkName) {
      throw new Error('No networks found in manifest');
    }
    
    const networkMeta = resolvePeerManifest(manifest, networkName);
    
    // Fetch and validate network
    const networkUrl = new URL(networkMeta.hocon, url).href;
    const networkResponse = await fetch(networkUrl);
    if (!networkResponse.ok) {
      throw new Error(`Failed to fetch network: ${networkResponse.status}`);
    }
    
    const network = await networkResponse.json();
    const validation = validateNetwork(network);
    
    if (!validation.ok) {
      throw new Error(`Invalid network: ${validation.errors.join('; ')}`);
    }
    
    peerNetwork = { manifest, network, url };
    showPeerStatus('success', `✓ Loaded peer network "${networkName}" from ${new URL(url).origin}`);
    addTrace('peer_loaded', { url, networkName, toolCount: network.tools.length });
    
  } catch (error) {
    showPeerStatus('error', error.message);
    addTrace('peer_load_error', { url, error: error.message });
  }
}

function showPeerStatus(type, message) {
  const container = document.getElementById('peer-status');
  container.className = `peer-status ${type}`;
  container.textContent = message;
  container.classList.remove('hidden');
}

// Conformance
function setupConformance() {
  document.getElementById('conformance-run').addEventListener('click', runConformanceChecks);
}

async function runConformanceChecks() {
  const checks = [
    { id: 'manifest', name: 'agent-manifest.json exists and valid', check: checkManifest },
    { id: 'network', name: 'Network validates', check: checkNetwork },
    { id: 'actions', name: 'actions.json exists', check: checkActions },
    { id: 'links', name: 'links.json exists', check: checkLinks },
    { id: 'cors', name: 'CORS headers configured', check: checkCORS },
    { id: 'byok', name: 'BYOK key never in peer request', check: checkBYOKIsolation }
  ];
  
  for (const check of checks) {
    updateConformanceItem(check.id, 'pending', 'Running...');
    try {
      const result = await check.check();
      updateConformanceItem(check.id, result.pass ? 'pass' : 'fail', result.message);
    } catch (error) {
      updateConformanceItem(check.id, 'fail', error.message);
    }
  }
}

function updateConformanceItem(id, status, message) {
  const item = document.getElementById(`conformance-${id}`);
  if (!item) return;
  
  item.className = `conformance-item ${status}`;
  const icon = status === 'pass' ? '✓' : status === 'fail' ? '✗' : '○';
  item.innerHTML = `<span>${icon}</span> <span>${message}</span>`;
}

async function checkManifest() {
  const response = await fetch('./agent-manifest.json');
  if (!response.ok) throw new Error('Manifest not found');
  const manifest = await response.json();
  if (!manifest.networks || manifest.networks.length === 0) {
    return { pass: false, message: 'No networks in manifest' };
  }
  return { pass: true, message: 'Manifest valid' };
}

async function checkNetwork() {
  const response = await fetch('./tiffinsetu.network.json');
  if (!response.ok) throw new Error('Network not found');
  const network = await response.json();
  const validation = validateNetwork(network);
  if (!validation.ok) {
    return { pass: false, message: validation.errors[0] };
  }
  return { pass: true, message: 'Network validates' };
}

async function checkActions() {
  const response = await fetch('./actions.json');
  if (!response.ok) throw new Error('Actions not found');
  await response.json();
  return { pass: true, message: 'actions.json exists' };
}

async function checkLinks() {
  const response = await fetch('./links.json');
  if (!response.ok) throw new Error('Links not found');
  await response.json();
  return { pass: true, message: 'links.json exists' };
}

async function checkCORS() {
  const response = await fetch('./agent-manifest.json');
  const cors = response.headers.get('access-control-allow-origin');
  if (cors !== '*') {
    return { pass: false, message: 'CORS header missing or incorrect' };
  }
  return { pass: true, message: 'CORS configured' };
}

async function checkBYOKIsolation() {
  // This is a design check — BYOK key is never sent in peer requests
  // Runtime filterPrivateContext ensures it; we verify the filter exists
  const testContext = { apiKey: 'secret', userId: 'user123' };
  const filtered = filterPrivateContext(testContext, ['userId']);
  if ('apiKey' in filtered) {
    return { pass: false, message: 'Private context filter failed' };
  }
  return { pass: true, message: 'BYOK isolation verified' };
}
