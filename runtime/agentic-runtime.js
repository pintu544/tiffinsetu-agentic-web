// runtime/agentic-runtime.js — Original browser-compatible runtime
// Implements MVP Profile 0.3 open agentic web spec (network validation, bounded execution, consent, private-context filtering)

/**
 * Validate a network JSON structure
 * @param {Object} network - Neuro SAN-style network with metadata, llm_config, tools, max_steps
 * @returns {{ok: boolean, errors: string[]}}
 */
export function validateNetwork(network) {
  const errors = [];
  
  if (!network || typeof network !== 'object') {
    errors.push('Network must be an object');
    return { ok: false, errors };
  }
  
  // Check metadata
  if (!network.metadata || typeof network.metadata !== 'object') {
    errors.push('Missing or invalid metadata');
  } else {
    if (!network.metadata.description) errors.push('Missing metadata.description');
    if (!Array.isArray(network.metadata.sample_queries)) errors.push('Missing or invalid metadata.sample_queries');
  }
  
  // Check llm_config
  if (!network.llm_config || typeof network.llm_config !== 'object') {
    errors.push('Missing or invalid llm_config');
  } else {
    if (!network.llm_config.model_name) errors.push('Missing llm_config.model_name');
  }
  
  // Check max_steps
  if (typeof network.max_steps !== 'number' || network.max_steps < 1) {
    errors.push('max_steps must be a positive number');
  }
  
  // Check tools array
  if (!Array.isArray(network.tools)) {
    errors.push('tools must be an array');
    return { ok: errors.length === 0, errors };
  }
  
  const toolNames = new Set();
  const duplicates = [];
  
  for (const tool of network.tools) {
    if (!tool.name) {
      errors.push('Tool missing name');
      continue;
    }
    
    if (toolNames.has(tool.name)) {
      duplicates.push(tool.name);
    }
    toolNames.add(tool.name);
    
    // Check function schema
    if (!tool.function || typeof tool.function !== 'object') {
      errors.push(`Tool ${tool.name}: missing or invalid function`);
      continue;
    }
    
    if (!tool.function.description) {
      errors.push(`Tool ${tool.name}: missing function.description`);
    }
    
    if (!tool.function.parameters || typeof tool.function.parameters !== 'object') {
      errors.push(`Tool ${tool.name}: missing or invalid function.parameters`);
    } else {
      if (tool.function.parameters.type !== 'object') {
        errors.push(`Tool ${tool.name}: parameters.type must be "object"`);
      }
      if (!tool.function.parameters.properties || typeof tool.function.parameters.properties !== 'object') {
        errors.push(`Tool ${tool.name}: missing parameters.properties`);
      }
    }
    
    // Check sub-tools references
    if (tool.tools) {
      if (!Array.isArray(tool.tools)) {
        errors.push(`Tool ${tool.name}: tools field must be an array`);
      } else {
        for (const subToolName of tool.tools) {
          if (!toolNames.has(subToolName) && !network.tools.some(t => t.name === subToolName)) {
            errors.push(`Tool ${tool.name}: references unknown tool "${subToolName}"`);
          }
        }
      }
    }
  }
  
  if (duplicates.length > 0) {
    errors.push(`Duplicate tool names: ${duplicates.join(', ')}`);
  }
  
  return { ok: errors.length === 0, errors };
}

/**
 * Filter private context to only allowed fields
 * @param {Object} context - Full private context
 * @param {string[]} allowedFields - Array of allowed field names
 * @returns {Object} Filtered context
 */
export function filterPrivateContext(context, allowedFields = []) {
  if (!context || typeof context !== 'object') return {};
  
  const filtered = {};
  for (const field of allowedFields) {
    if (field in context) {
      filtered[field] = context[field];
    }
  }
  return filtered;
}

/**
 * Resolve a peer manifest and extract the named network
 * @param {Object} manifest - Peer agent-manifest.json
 * @param {string} networkName - Exact network name to resolve
 * @returns {Object} Network definition from manifest.networks
 * @throws {Error} If network not found or manifest invalid
 */
export function resolvePeerManifest(manifest, networkName) {
  if (!manifest || typeof manifest !== 'object') {
    throw new Error('Invalid manifest: not an object');
  }
  
  if (!Array.isArray(manifest.networks)) {
    throw new Error('Invalid manifest: networks must be an array');
  }
  
  const network = manifest.networks.find(n => n.name === networkName);
  if (!network) {
    throw new Error(`Network "${networkName}" not found in manifest (available: ${manifest.networks.map(n => n.name).join(', ')})`);
  }
  
  return network;
}

/**
 * Create a runtime instance
 * @param {Object} config
 * @param {Object} config.network - Validated network
 * @param {Object} config.actions - Site actions map
 * @param {Object} config.router - {baseUrl, model, apiKey} or null for demo mode
 * @param {Function} config.consent - async (origin, purpose) => boolean
 * @param {Object} config.limits - {maxSteps, maxDepth, timeoutMs}
 * @param {Function} config.trace - (entry) => void for execution trace
 * @returns {Object} Runtime with run() method
 */
export function createRuntime(config) {
  const {
    network,
    actions = {},
    router = null,
    consent = async () => true,
    limits = { maxSteps: 12, maxDepth: 4, timeoutMs: 30000 },
    trace = () => {}
  } = config;
  
  const validation = validateNetwork(network);
  if (!validation.ok) {
    throw new Error(`Invalid network: ${validation.errors.join('; ')}`);
  }
  
  let stepCount = 0;
  let startTime = Date.now();
  
  /**
   * Run a request through the network
   * @param {string} request - User query
   * @param {Object} options
   * @param {Object} options.privateContext - Private context (filtered before peer calls)
   * @returns {Promise<Object>} Result with answer, steps, trace
   */
  async function run(request, options = {}) {
    stepCount = 0;
    startTime = Date.now();
    const steps = [];
    
    try {
      // Find front agent
      const frontAgentName = network.metadata.front_agent || network.tools[0]?.name;
      if (!frontAgentName) {
        throw new Error('No front agent defined');
      }
      
      const result = await executeAgent(frontAgentName, request, options.privateContext, 0, steps);
      
      return {
        ok: true,
        answer: result,
        steps,
        stepCount
      };
    } catch (error) {
      return {
        ok: false,
        error: error.message,
        steps,
        stepCount
      };
    }
  }
  
  async function executeAgent(agentName, request, privateContext, depth, steps) {
    // Check limits
    stepCount++;
    if (stepCount > limits.maxSteps) {
      throw new Error(`Exceeded max steps (${limits.maxSteps})`);
    }
    
    if (depth > limits.maxDepth) {
      throw new Error(`Exceeded max depth (${limits.maxDepth})`);
    }
    
    if (Date.now() - startTime > limits.timeoutMs) {
      throw new Error(`Exceeded timeout (${limits.timeoutMs}ms)`);
    }
    
    const tool = network.tools.find(t => t.name === agentName);
    if (!tool) {
      throw new Error(`Agent "${agentName}" not found in network`);
    }
    
    const stepStart = Date.now();
    trace({ type: 'agent_call', agent: agentName, request, depth, step: stepCount });
    
    // Demo mode: simple grounded answering for tiffinsetu_desk
    if (!router && agentName === 'tiffinsetu_desk') {
      // Import data module for grounded answering
      // In browser, this will be loaded as ES module; in tests, via import
      const response = demoAnswer(request);
      steps.push({
        agent: agentName,
        request,
        response,
        mode: 'demo',
        durationMs: Date.now() - stepStart
      });
      return response;
    }
    
    // BYOK mode: call LLM router
    if (router && router.apiKey) {
      const response = await callLLM(router, request, tool, privateContext);
      steps.push({
        agent: agentName,
        request,
        response,
        mode: 'llm',
        durationMs: Date.now() - stepStart
      });
      return response;
    }
    
    // No router and not demo-ready
    throw new Error('No router configured for this agent');
  }
  
  function demoAnswer(query) {
    // Simple grounded answering — no data.js import in runtime for browser compatibility
    // Real grounding is in app.js which has access to data.js
    return `Demo mode: I can help with menu, veg options, prices, stock, delivery. (Query: "${query}")`;
  }
  
  async function callLLM(router, request, tool, privateContext) {
    if (!router.apiKey) {
      throw new Error('No API key configured');
    }
    
    // Check consent before external call
    const consentGranted = await consent(router.baseUrl, 'LLM inference');
    if (!consentGranted) {
      throw new Error('Consent denied for LLM call');
    }
    
    trace({ type: 'llm_call', url: router.baseUrl, model: router.model });
    
    const response = await fetch(`${router.baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${router.apiKey}`
      },
      body: JSON.stringify({
        model: router.model,
        messages: [
          {
            role: 'system',
            content: tool.instructions || tool.function.description
          },
          {
            role: 'user',
            content: request
          }
        ],
        temperature: 0.7,
        max_tokens: 500
      })
    });
    
    if (!response.ok) {
      throw new Error(`LLM call failed: ${response.status} ${response.statusText}`);
    }
    
    const data = await response.json();
    return data.choices[0]?.message?.content || 'No response';
  }
  
  return { run };
}
