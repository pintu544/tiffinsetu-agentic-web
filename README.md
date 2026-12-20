# TiffinSetu — Open Agentic Tiffin Shop

**Live demo:** https://tiffinsetu-agentic-web.vercel.app · **Demo video:** https://youtu.be/cAE5dCbLChI

A synthetic demo tiffin and kirana cooperative website that conforms to the **Open Agentic Web MVP Profile 0.3** specification. Built for the [Cognizant Open Agentic Web Challenge](https://cognizant-open-agentic-web.devpost.com/).

## What is this?

TiffinSetu is a static website that any agent can call. It publishes its agent network as data (`agent-manifest.json`, `tiffinsetu.network.json`) so visitors — or peer agents, with explicit consent — can run it locally in their own browser with their own model key.

**Two modes:**
1. **Demo mode** (default): Deterministic, grounded answers over the published catalog. Rule-based, not an LLM. Clearly labelled as demo.
2. **BYOK mode** (Bring Your Own Key): Visitor enters an OpenAI-compatible router URL + model + API key. The key stays in browser localStorage, is sent only to that router (never to peers, never in URLs/manifests/traces), and can be deleted with one button.

## Features

- 📋 **agent-manifest.json** — Networks, front agent, router metadata, peer policy
- 🕸️ **tiffinsetu.network.json** — Resolved Neuro SAN-style network with front desk → specialist agents + site tools
- ⚙️ **actions.json** — Site actions with JSON Schema inputs + effect class (read/write; write requires confirmation)
- 🔗 **links.json** — Peer network link map (empty by default)
- 🧠 **Original runtime** (`runtime/agentic-runtime.js`) — Validates networks, bounded execution (max steps/depth/timeout), consent before peer contact, private-context deny-by-default, execution trace
- 🛒 **Cart + Catalog** — Warm Indian food palette (cream/turmeric/green/tomato), mobile-first, veg dots, ₹ prices, grounded demo answers
- 🔐 **BYOK** — Key in localStorage only, sent only to visitor-chosen router as `Authorization` header; never logged, never in trace, never sent to peer origins
- ✅ **Conformance checks** — UI panel + tests verify §6 interoperability gates
- 🌐 **CORS** — Public artifacts (`*.json`) have `Access-Control-Allow-Origin: *` via `vercel.json`

## Honest Scope

**This is a synthetic demo.**
- Invented shop, menu, prices, stock (all data is fake).
- No real orders, payments, delivery, or shop integration.
- Demo mode is rule-based grounding over the catalog — not an LLM.
- BYOK calls go browser → visitor's router only. No analytics. No server.

## Conformance (MVP Profile 0.3)

- ✅ `agent-manifest.json` with networks, router metadata, peer policy
- ✅ `*.network.json` validated (no duplicates, no missing refs, front agent exists)
- ✅ Bounded execution (max steps 12, max depth 4, 30s timeout)
- ✅ Consent before peer fetch (modal names origin + purpose; deny → visible error)
- ✅ Private context deny-by-default (only fields in `allowed_private_fields` pass to peers)
- ✅ BYOK key isolation (never in peer requests, never in traces; tests verify filter)
- ✅ Execution trace (origin, agent, tool, consent, duration)
- ✅ CORS on public artifacts
- ✅ Static site, zero runtime dependencies, no build step

Run the conformance checks in the UI or via tests:

```bash
node --test tests/
```

## Run Locally

```bash
# Serve with any static server
python3 -m http.server 8000
# or
npx serve .

# Open http://localhost:8000 in browser
```

**No npm install. No build step. No dependencies.**

## Test Suite

```bash
node --test tests/
```

Tests cover:
- Network validation (duplicates, missing refs, invalid schemas)
- Grounded answering (menu, veg, prices, delivery, Hinglish keywords, honest don't-know)
- Cart math and delivery quote
- Private-context filtering (BYOK key never passes to peer)
- Peer manifest resolution (exact match or fail)
- Budget enforcement (max steps, depth, timeout)

## Project Structure

```
.
├── index.html              # Main UI
├── styles.css              # Warm Indian food palette, mobile-first
├── app.js                  # DOM logic (cart, chat, trace, peer loader, BYOK, conformance)
├── data.js                 # Pure data + logic (catalog, cart totals, delivery, grounded answering)
├── runtime/
│   └── agentic-runtime.js  # Original runtime (validation, execution, consent, filtering)
├── agent-manifest.json     # Network registry, router metadata, peer policy
├── tiffinsetu.network.json # Resolved agent network (front desk → specialist agents + tools)
├── actions.json            # Site actions with schemas + effect class
├── links.json              # Peer network bindings (empty by default)
├── vercel.json             # CORS headers for public artifacts
├── tests/
│   └── runtime.test.mjs    # Test suite (node --test)
├── README.md               # This file
└── LICENSE                 # MIT
```

## Artifact Links (for agents)

All public artifacts are CORS-enabled and fetchable:

- [agent-manifest.json](./agent-manifest.json)
- [tiffinsetu.network.json](./tiffinsetu.network.json)
- [actions.json](./actions.json)
- [links.json](./links.json)

## License

MIT — see [LICENSE](./LICENSE)

## Built for

[Cognizant Open Agentic Web Challenge](https://cognizant-open-agentic-web.devpost.com/) — Submission period 11 Nov 2026 – 11 Jan 2027 21:30 IST.

---

**Catalog data, menu, prices, stock, and delivery zones are all synthetic for demo purposes.**
