# TiffinSetu — SPEC

## Lane
Cognizant Open Agentic Web Challenge (Devpost). Free, solo, India-eligible (age of
majority; excluded only Brazil/Quebec/Russia/Crimea/Cuba/Iran/North Korea/sanctioned).
Cash prizes $5,000 / $3,000 / $2,000 + Mozilla Otari credits. Submission period
11 Nov 2026 – 11 Jan 2027 08:00 PT = **11 Jan 2027 21:30 IST**. Built 20 Dec 2026,
inside the window — no pre-built disclosure needed. Demo video <2 min, public
YouTube, narrated by the entrant in person — **AI narration is banned**, so the
pack ships a captioned silent cut + exact own-voice script for owner.

## Problem / audience
Judges (Cognizant AI Lab, MIT NANDA, Mozilla) score spec conformance first
(pass/fail), then implementation, design, impact, idea. End users: Mumbai
tiffin/kirana customers on phones who ask in Hinglish ("kal lunch me kya hai?",
"2 thali Andheri bhej sakte ho?") and small shop owners who cannot staff a
chat desk. A normal website cannot be *called* by another site's agent; an open
agentic website publishes its agent network as data so any visitor — or peer
agent, with consent — can run it in their own browser, with their own model key.

## Product
TiffinSetu: a synthetic, clearly-labelled demo tiffin + kirana cooperative site
that is also a conforming open agentic website (MVP Profile 0.3):
- `agent-manifest.json` — networks, front agent, router metadata, peer policy.
- `tiffinsetu.network.json` — resolved, data-only Neuro SAN-style network:
  front agent `tiffinsetu_desk` delegating to `menu_agent`, `stock_agent`,
  `delivery_agent`, plus `website_*` site-action tools.
- `actions.json` — site actions with JSON Schema inputs + effect class
  (read/write; write requires visitor confirmation).
- `links.json` — peer-network link map (empty bindings by default).
- Original browser runtime (`runtime/agentic-runtime.js`, written for this
  project from the public spec; no vendored upstream code): validates networks
  (duplicate/missing refs, invalid front agent rejected before any model call),
  bounded execution (max steps/depth/time), consent before third-party contact,
  private-context deny-by-default, trace of origins/calls/consent.
- Two inference paths: (1) **Demo mode** — deterministic, grounded, no key,
  answers only from the published catalog; labelled as demo, never as an LLM.
  (2) **BYOK** — visitor enters OpenAI-compatible router URL + model + key;
  key stays in browser localStorage, sent only to that router, never to peers,
  never in URLs/manifest/prompts/traces; delete-setup button wipes it.
- Peer loader: paste a peer network URL → consent modal names the origin →
  fetch its `agent-manifest.json` (CORS), exact-name match or fail, validate,
  run locally under caller's router/limits. Denied/invalid/over-budget stops
  with visible errors (§6 interoperability checks, demonstrable in UI + tests).
- CORS headers on public artifacts via `vercel.json`.

## Honest scope (must appear on page + README)
Synthetic demo catalog (invented shop, menu, prices, stock). No real orders,
payments, delivery, or shop integration. Demo mode is rule-based, not AI.
BYOK calls go browser→visitor's router only. No analytics, no server.

## Acceptance
Static site, zero runtime dependencies, no build step. `node --test` suite
covers validation, grounding, cart math, delivery quote, consent gating,
private-context filtering, budget stop, peer manifest resolution, BYOK key
never in peer request. Live on personal Vercel, HTTP 200, artifacts fetchable.
