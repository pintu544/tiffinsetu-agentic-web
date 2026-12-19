# TiffinSetu — DESIGN

## Audience-first visual language
Researched reference class: Indian food/kirana consumer apps (Zomato/Swiggy
Instamart, Licious) + neighbourhood tiffin services — warm appetite colours,
big price numerals, veg/non-veg dots, Hinglish microcopy, thumb-first cards.
Judges must see conformance artifacts without hunting: a visible
"For agents" strip linking manifest / network / actions / links JSON.

Palette: cream paper #FFF8EC, turmeric #E8A020, deep leaf green #1E5B3A,
tomato #C8432B, ink #221A12. No purple/blue AI gradient, no glassmorphism.
Type: system stack with heavy display weight (zero webfont = fast on phones).
Radius 14px cards, 1px warm borders, veg dot markers, ₹ prices tabular.

## Layout (mobile-first, desktop two-column)
1. Header: TiffinSetu wordmark, "Synthetic demo" pill, agent-artifact links.
2. Hero: one sentence — "A tiffin shop any agent can call." + sample Hinglish chips.
3. Left/main: today's thali + kirana catalog cards (add to cart), cart panel
   with delivery quote by zone, demo-order button (confirmation modal).
4. Right/sticky: Agent desk chat (demo mode default, BYOK settings panel),
   execution trace (origin, agent, tool, consent, ms), peer loader.
5. Conformance panel: §6 checklist with live "run checks" button results.
6. Footer: honest-scope wording, spec link, MIT licence note.

## Interaction rules
- Write actions (place demo order) always confirm in a modal showing exact
  items/total; declining changes nothing and says so.
- Peer contact always consents first, naming origin + purpose; deny = visible stop.
- BYOK key field is password-type, never echoed in trace; delete wipes storage.
- Every answer in demo mode cites catalog values only; unknown → "I don't know"
  + what the desk can do. Hinglish chips prefill, answers in simple English/Hinglish mix.
- Accessibility: labels on all inputs, focus-visible rings, 44px targets,
  colour never the only signal (veg dot + text).
