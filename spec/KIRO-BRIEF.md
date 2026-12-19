Build the project in this directory exactly per spec/SPEC.md, spec/DESIGN.md, spec/TASKS.md. Read all three first.

Hard rules:
- Static site, zero dependencies, no build step, no npm install. Plain HTML/CSS/ES modules.
- Write ALL code yourself. Do NOT copy code from any other repository or website. The runtime in runtime/agentic-runtime.js must be your original implementation of the behaviours described in SPEC.md.
- No personal details anywhere (no emails, phone numbers, usernames, real names).
- Synthetic demo data only, labelled as synthetic on the page. Demo mode is deterministic rule-based grounding over the catalog — never claim it is an LLM.
- BYOK: key in localStorage only, sent only to the visitor-chosen router URL as Authorization header; never logged, never in trace, never sent to peer origins. Delete-setup wipes it.
- Files: index.html, styles.css, app.js, runtime/agentic-runtime.js, agent-manifest.json, tiffinsetu.network.json, actions.json, links.json, vercel.json, README.md, LICENSE (MIT), tests/runtime.test.mjs.
- Network JSON shape: {metadata:{description,sample_queries}, llm_config:{model_name}, max_steps, tools:[{name, function:{description, parameters:{type:object,properties,required}}, instructions, tools:[names...]}]}. Front agent tiffinsetu_desk delegates to menu_agent, stock_agent, delivery_agent and website_* tools. website_* entries: {name, toolbox:name}.
- Manifest shape: {brand, networks:[{name:"tiffinsetu", front_man:"tiffinsetu_desk", hocon:"./tiffinsetu.network.json", description, sample_queries}], llm_router:{base_url, byok_router}, peer_policy:{mode,note}, deployment:{mode:"static",...}, actions:{version:1, module:"./app.js", agentTools:[...]}}.
- Runtime exports (ESM, works in browser + Node): validateNetwork(network) -> {ok, errors[]}; createRuntime({network, actions, router, consent, limits, trace}) with run(request, {privateContext}) ; filterPrivateContext(ctx, allowedFields); resolvePeerManifest(manifest, networkName) exact match or throw; estimateDelivery(zone, subtotal) maybe in app data module — keep pure logic in runtime or a data.js so tests import it without DOM.
- Put catalog + pure helpers (cart totals, delivery quote, demo answering) in data.js exported for tests; app.js is DOM only.
- Demo answering: grounded intents — menu today, veg options, price of item, stock, delivery zones/fees/timing, add-to-cart intent returns structured action proposal (UI confirms), unknown -> honest don't-know. Hinglish keywords (kal, aaj, khana, bhej, kitna, veg hai) recognised.
- Execution limits: maxSteps default 12, maxDepth 4, timeout; exceeding -> visible error result, not silent success. Consent callback required before peer fetch; denied -> error result. Private context deny-by-default: only fields in network metadata allowed_private_fields pass to peer.
- Tests: node --test, at least 14 tests covering validation failures, grounding, cart math, delivery quote, consent denial, private-context filtering, budget stop, peer resolution exact-match, BYOK header only to router (mock fetch). Run them; all must pass.
- UI per DESIGN.md: warm cream/turmeric/green/tomato, mobile-first, catalog cards with veg dots and ₹ prices, cart, chat desk, trace panel, peer loader, BYOK panel, conformance checklist with run-checks button, honest-scope footer, artifact links strip. Accessible labels, focus rings.
- vercel.json: CORS Access-Control-Allow-Origin * for agent-manifest.json, *.network.json, actions.json, links.json.
- Do not deploy, do not git commit, do not touch files outside this directory.
Finish by running: node --test tests/ and report the exact pass count.
