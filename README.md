# Dirty-Hands

**Dirty-Hands** is a web prototype for Indian auto and truck spare-parts shopkeepers and counter helpers in Tier-2/3 auto markets (greasy hands, noisy counters, heavy metal parts, code-mixed Hinglish, trade slang, mid-sentence self-corrections).

## Quick Start

```bash
# Install dependencies
npm install

# Start local dev server
npm run dev

# Open in browser:
http://localhost:5173/
```

## Core Features

1. **Hands-Free Wispr Flow Push-to-Talk**: Counter foot pedal mapped to Spacebar hold or clicking the bottom glowing orb. Web Speech API fallback with 1.2s silence detection.
2. **Single-Breath Command & Real-time Strikethrough**: "Arre, Suresh returned the 14-inch JAI patta, swap with 16-inch, add 2 Bosch oil filters—nahi wait, 3—he paid 500 cash, put the rest on udhaar."
3. **Strict JSON Extractor (Zero Arithmetic)**: LLM/NLP engine purely extracts entities, quantities, and trade slang.
4. **Deterministic Math & Credit Pushback**: Resolves Suresh Auto vs Suresh Kumar via TTS in 5s. Computes swap delta (+₹400) + 3×₹240 (₹720) - ₹500 cash = +₹620 net udhaar. Speaks overdue warning for Suresh Auto (₹14,200 overdue).
5. **600ms Cascade Commit & 10s Undo**: Atomically updates stock (14" +1=9, 16" -1=5, Bosch -3=3 triggering `<5 ALERT` Red warning), updates udhaar (+₹620), logs cash (+₹500), and provides a 10s rollback banner.
6. **Minimalist 3-Foot Ambient HUD**: Matte obsidian canvas (`#09090B`), elevated cards (`#141417`), 36px–48px monospace tabular digits for 3-foot counter readability, and zero sidebars.
7. **Zero-Interruption Fallback**: 5-second silence parks commands into the Amber "Needs Review" drawer without corrupting live ledger.
