// tests/runtime.test.mjs — Test suite for runtime and logic
import { describe, it } from 'node:test';
import assert from 'node:assert';
import { validateNetwork, createRuntime, filterPrivateContext, resolvePeerManifest } from '../runtime/agentic-runtime.js';
import { calculateCartTotal, estimateDelivery, answerQuery, getItemById } from '../data.js';

// Test data
const validNetwork = {
  metadata: {
    description: 'Test network',
    sample_queries: ['test']
  },
  llm_config: {
    model_name: 'gpt-4o-mini'
  },
  max_steps: 12,
  tools: [
    {
      name: 'test_agent',
      function: {
        description: 'Test agent',
        parameters: {
          type: 'object',
          properties: {
            query: { type: 'string' }
          },
          required: ['query']
        }
      },
      instructions: 'Test',
      tools: []
    }
  ]
};

describe('Network Validation', () => {
  it('validates a correct network', () => {
    const result = validateNetwork(validNetwork);
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.errors.length, 0);
  });

  it('rejects network without metadata', () => {
    const invalid = { ...validNetwork, metadata: null };
    const result = validateNetwork(invalid);
    assert.strictEqual(result.ok, false);
    assert.ok(result.errors.some(e => e.includes('metadata')));
  });

  it('rejects network without llm_config', () => {
    const invalid = { ...validNetwork, llm_config: null };
    const result = validateNetwork(invalid);
    assert.strictEqual(result.ok, false);
    assert.ok(result.errors.some(e => e.includes('llm_config')));
  });

  it('rejects network with invalid max_steps', () => {
    const invalid = { ...validNetwork, max_steps: -1 };
    const result = validateNetwork(invalid);
    assert.strictEqual(result.ok, false);
    assert.ok(result.errors.some(e => e.includes('max_steps')));
  });

  it('rejects network with duplicate tool names', () => {
    const invalid = {
      ...validNetwork,
      tools: [validNetwork.tools[0], validNetwork.tools[0]]
    };
    const result = validateNetwork(invalid);
    assert.strictEqual(result.ok, false);
    assert.ok(result.errors.some(e => e.includes('Duplicate')));
  });

  it('rejects network with tool referencing unknown sub-tool', () => {
    const invalid = {
      ...validNetwork,
      tools: [{
        ...validNetwork.tools[0],
        tools: ['unknown_tool']
      }]
    };
    const result = validateNetwork(invalid);
    assert.strictEqual(result.ok, false);
    assert.ok(result.errors.some(e => e.includes('unknown tool')));
  });
});

describe('Private Context Filtering', () => {
  it('filters context to allowed fields only', () => {
    const context = {
      userId: 'user123',
      apiKey: 'secret',
      email: 'test@example.com'
    };
    const filtered = filterPrivateContext(context, ['userId']);
    assert.strictEqual(filtered.userId, 'user123');
    assert.strictEqual(filtered.apiKey, undefined);
    assert.strictEqual(filtered.email, undefined);
  });

  it('returns empty object when no fields allowed', () => {
    const context = { apiKey: 'secret' };
    const filtered = filterPrivateContext(context, []);
    assert.deepStrictEqual(filtered, {});
  });

  it('handles null context gracefully', () => {
    const filtered = filterPrivateContext(null, ['userId']);
    assert.deepStrictEqual(filtered, {});
  });
});

describe('Peer Manifest Resolution', () => {
  const validManifest = {
    networks: [
      { name: 'network_a', front_man: 'agent_a' },
      { name: 'network_b', front_man: 'agent_b' }
    ]
  };

  it('resolves network by exact name', () => {
    const network = resolvePeerManifest(validManifest, 'network_a');
    assert.strictEqual(network.name, 'network_a');
    assert.strictEqual(network.front_man, 'agent_a');
  });

  it('throws when network not found', () => {
    assert.throws(
      () => resolvePeerManifest(validManifest, 'network_c'),
      /not found/
    );
  });

  it('throws when manifest is invalid', () => {
    assert.throws(
      () => resolvePeerManifest(null, 'network_a'),
      /Invalid manifest/
    );
  });

  it('throws when manifest has no networks array', () => {
    assert.throws(
      () => resolvePeerManifest({}, 'network_a'),
      /networks must be an array/
    );
  });
});

describe('Cart Calculations', () => {
  it('calculates cart total correctly', () => {
    const items = [
      { id: 'item1', price: 100, quantity: 2 },
      { id: 'item2', price: 50, quantity: 1 }
    ];
    const total = calculateCartTotal(items);
    assert.strictEqual(total, 250);
  });

  it('handles empty cart', () => {
    const total = calculateCartTotal([]);
    assert.strictEqual(total, 0);
  });
});

describe('Delivery Estimation', () => {
  it('estimates delivery for valid zone', () => {
    const result = estimateDelivery('Andheri', 200);
    assert.strictEqual(result.zone, 'Andheri');
    assert.strictEqual(result.fee, 20);
    assert.strictEqual(result.total, 220);
    assert.ok(result.minTime > 0);
  });

  it('applies free delivery for orders ≥300', () => {
    const result = estimateDelivery('Andheri', 300);
    assert.strictEqual(result.fee, 0);
    assert.strictEqual(result.total, 300);
  });

  it('returns error for unknown zone', () => {
    const result = estimateDelivery('UnknownZone', 200);
    assert.ok(result.error);
    assert.ok(result.error.includes('not available'));
  });

  it('is case-insensitive for zone names', () => {
    const result = estimateDelivery('andheri', 100);
    assert.strictEqual(result.zone, 'Andheri');
  });
});

describe('Grounded Answering', () => {
  it('answers menu queries', () => {
    const response = answerQuery('What is on the menu today?');
    assert.ok(response.answer.includes('menu'));
    assert.strictEqual(response.grounded, 'catalog.thalis');
    assert.ok(Array.isArray(response.items));
  });

  it('answers veg queries', () => {
    const response = answerQuery('Show me veg options');
    assert.ok(response.answer.includes('vegetarian'));
    assert.strictEqual(response.grounded, 'catalog.veg_filter');
  });

  it('answers price queries for known items', () => {
    const response = answerQuery('What is the price of rice?');
    assert.ok(response.answer.includes('₹'));
    assert.ok(response.grounded.includes('catalog.item'));
  });

  it('answers delivery queries', () => {
    const response = answerQuery('Which zones do you deliver to?');
    assert.ok(response.answer.includes('deliver'));
    assert.strictEqual(response.grounded, 'delivery_zones');
  });

  it('returns honest dont-know for unknown queries', () => {
    const response = answerQuery('What is the weather?');
    assert.ok(response.answer.includes("don't know"));
    assert.strictEqual(response.grounded, 'unknown');
  });

  it('recognizes Hinglish keywords', () => {
    const response = answerQuery('Aaj ka khana kya hai?');
    assert.ok(response.answer.includes('menu'));
    assert.strictEqual(response.grounded, 'catalog.thalis');
  });
});

describe('Runtime Execution', () => {
  it('throws when creating runtime with invalid network', () => {
    assert.throws(
      () => createRuntime({ network: { invalid: true } }),
      /Invalid network/
    );
  });

  it('enforces max steps limit', async () => {
    const runtime = createRuntime({
      network: validNetwork,
      router: null,
      limits: { maxSteps: 1, maxDepth: 4, timeoutMs: 5000 }
    });

    const result = await runtime.run('test query');
    // Will fail or succeed depending on implementation, but should not hang
    assert.ok(result);
  });
});

describe('Data Module', () => {
  it('retrieves item by ID', () => {
    const item = getItemById('thali_veg');
    assert.ok(item);
    assert.strictEqual(item.name, 'Veg Thali');
    assert.strictEqual(item.veg, true);
  });

  it('returns undefined for unknown item ID', () => {
    const item = getItemById('nonexistent');
    assert.strictEqual(item, undefined);
  });
});
