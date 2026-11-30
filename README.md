# Dirty-Hands — Voice-First Counter OS for Auto Parts Retailers

> **Ambient, hands-free counter operating system for greasy-handed shopkeepers in noisy Tier-2/3 Indian auto & truck spare-parts markets.**

[![Vite](https://img.shields.io/badge/Vite-5.4-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![React](https://img.shields.io/badge/React-18.3-61DAFB?style=flat-square&logo=react&logoColor=black)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Dexie.js](https://img.shields.io/badge/IndexedDB-Dexie.js-2A7BFF?style=flat-square)](https://dexie.org/)
[![Groq](https://img.shields.io/badge/STT-Groq_Whisper_Large_v3_Turbo-F55036?style=flat-square)](https://groq.com/)
[![Tailwind CSS](https://img.shields.io/badge/TailwindCSS-3.4-38B2AC?style=flat-square&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)

---

## 🎯 The Real-World Problem

In Indian auto and truck spare-parts bazaars (like Kashmiri Gate in Delhi or Opera House in Mumbai):
* **Greasy, Dirty Hands**: Shopkeepers handle grease-covered leaf springs, oil filters, and clutch plates. Touching keyboards, mice, or phone screens ruins hardware.
* **Noisy Environment & Trade Slang**: High ambient engine noise, code-mixed Hinglish (*"2 patte leke gaya, 500 diya baki udhaar"*), and rapid colloquial numbers (*"ek"*, *"do"*, *"teen"*).
* **Mid-Sentence Self-Corrections**: Counter buyers change their minds mid-breath: *"do Bosch filter le gaya—arre nahi wait, teen"*.
* **Silent Ledger Errors**: Conventional accounting apps allow selling zero-stock items and ignore customer disambiguation, leading to ghost sales and lost money.

---

## ⚡ The Solution: Dirty-Hands

**Dirty-Hands** transforms the retail counter into an ambient, voice-driven workspace where transactions are spoken in a single breath, verified deterministically, and committed atomically without ever touching a keyboard.

### 🌟 Core Capabilities

1. **YouTube-Style Direct Microphone Experience**
   * Instant audio capture with zero configuration. Press the **Spacebar** (foot-pedal mode) or click the fluid glowing orb.
   * Powered by **Groq Whisper Large v3 Turbo** with native Hindi/Hinglish speech recognition, backed by an offline Web Speech API fallback.
   * Adaptive silence detection automatically finalizes commands after speech pauses.

2. **Strict Zero-Arithmetic LLM Parsing**
   * Eliminates hallucinated accounting totals. The NLP engine strictly extracts entities, trade aliases, quantities, and intent.
   * A **Deterministic Ledger Engine** executes exact rupee arithmetic:
     $$\text{Swap Delta} = \text{Replacement Charge} - \text{Return Credit}$$
     $$\text{Net Udhaar} = (\text{Swap Delta} + \text{Sales Total}) - \text{Cash Paid}$$

3. **Conversational Disambiguation & Adaptive Bilingual Voice**
   * **Missing Customer**: Spoke *"2 patte leke gaya"* without a name? The assistant asks: *"Customer kaun hai?"* and presents quick party chips.
   * **Product Variant Resolution**: Spoke *"jay pata leke gaya"*? Halts and asks: *"14-inch ya 16-inch patta?"* with candidate cards.
   * **Adaptive Bilingual Voice**: Replies automatically in native Hindi TTS (`hi-IN`) when spoken to in Hindi, and Indian English (`en-IN`) when spoken to in English.

4. **Strict Inventory & Credit Guardrails**
   * **Zero-Stock Guardrail**: If an item has `0` stock (e.g. `Tata 2518 Clutch Plate`), the AI halts and alerts: *"⚠️ Tata 2518 Clutch Plate out of stock hai, dukan me 0 bacha hai. Phir bhi bechein ya restock karein?"* with actions: `[📦 Restock +5 & Sell]`, `[⚠️ Sell Anyway (Backorder)]`, and `[❌ Cancel]`.
   * **Partial-Stock Recalculation**: If 5 units are requested but only 3 are in stock, presents `[Sell 3 Available (₹2,670)]`, dynamically recalculating all arithmetic.
   * **Credit Risk Pushback**: Detects overdue balances (>15 days) and prompts for operator confirmation before extending credit.

5. **Atomic Multi-Table Commit & 10-Second Voice Undo**
   * Atomically cascades updates across Inventory, Customer Ledger, Cash Drawer, and Activity Stream in **IndexedDB (Dexie.js)**.
   * A 10-second rollback banner auto-listens for voice commands: simply say *"Undo"* or *"Wapas"* to restore the entire ledger.

6. **3-Foot High-Contrast Ambient Counter UI**
   * Matte Obsidian theme (`#09090B`) with high-contrast emerald and amber indicators, legible from 3 feet across a busy counter.
   * Features a WebGL-based fluid living orb that dynamically ripples to voice frequency.

---

## 🏗️ Architecture

```
[Voice / Foot-Pedal Audio Input]
                │
                ▼
   [Groq Whisper Large v3 Turbo] ──(Fallback)──> [Web Speech API]
                │
                ▼
   [Hinglish Entity & Intent Parser]
   (Self-Correction: "nahi wait, 3" -> resolvedQty: 3)
                │
                ▼
   [Conversational Disambiguation Engine]
   ├─ Missing Party? ──────> "Customer kaun hai?" (Party Chips)
   ├─ Ambiguous Variant? ──> "14-inch ya 16-inch?" (SKU Chips)
   ├─ Zero Stock? ─────────> "Out of stock! Restock +5 & Sell?"
   └─ Overdue Credit? ─────> "Purana udhaar baki hai. Approve karein?"
                │
                ▼
   [Deterministic Ledger Math Engine]
   (Exact integer rupee calculations: Swap Delta + Sales - Cash = Net Udhaar)
                │
                ▼
   [Dexie.js / IndexedDB Atomic Transaction]
   ├─ Deduct/Restock Inventory
   ├─ Update Party Khata Balance
   ├─ Record Cash & Udhaar KPIs
   └─ Push to Realtime Activity Stream (with 10s Voice Undo)
```

---

## 🚀 Quick Start

### Prerequisites
* **Node.js** (v18 or higher)
* **npm** or **pnpm**

### 1. Clone & Install
```bash
git clone https://github.com/your-username/dirty-hands-mvp.git
cd dirty-hands-mvp
npm install
```

### 2. Configure Environment (Optional but Recommended)
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Add your free Groq API key:
```env
VITE_GROQ_API_KEY=gsk_your_groq_api_key_here
```
*(Note: You can also enter the API key directly in the app's Settings modal or run with deterministic local fallback without a key!)*

### 3. Run Locally
```bash
npm run dev
```
Open **[http://localhost:5173/](http://localhost:5173/)** in Google Chrome or any modern browser.

---

## 🌐 Deploy to Vercel

Deploy Dirty-Hands to Vercel in 60 seconds:

1. Push your repository to **GitHub**.
2. Go to **[vercel.com/new](https://vercel.com/new)** and import your repository.
3. In **Environment Variables**, add:
   * **Key**: `VITE_GROQ_API_KEY`
   * **Value**: Your Groq API key (from [console.groq.com/keys](https://console.groq.com/keys))
4. Click **Deploy**.

The bundled `vercel.json` ensures all single-page client routes and assets are served properly.

---

## 🧪 Testing Scenarios for Judges

Click the **Spacebar** or tap the bottom fluid orb to open the live voice overlay. You can speak into your microphone or tap the built-in **Quick Test Chips**:

| Chip / Spoken Command | What It Tests | Expected Result |
| :--- | :--- | :--- |
| **`Chintu: 2 Bosch Filters Udhaar`** | Mid-sentence self-correction & Just-In-Time party creation | Parses *"Chintu ne 2 Bosch oil filter le gaya"*, creates Chintu party, logs ₹480 udhaar. |
| **`2 Patte (Ask Customer)`** | Missing Customer Clarification | Speaks *"Customer kaun hai?"* in Hindi; displays party chips (Ramesh, Manoj, Suresh, Chintu, etc.). |
| **`Jay Pata (Variant Clarify)`** | Variant Disambiguation | Stops arbitrary guessing; asks *"14-inch ya 16-inch patta?"* with candidate rate chips. |
| **`Tata Clutch (0 Stock Guard)`** | Zero Stock Guardrail | Catches `stock === 0`; warns *"Tata 2518 Clutch Plate out of stock hai"* and offers `[📦 Restock +5 & Sell]`. |
| **`5 SKF (Partial Stock Guard)`** | Partial Stock & Dynamic Recalculation | Catches `stock: 3` vs requested `5`; offers `[Sell 3 Available (₹2,670)]` and recalculates math. |
| **`Suresh: Swap + Udhaar`** | Multi-Item Return Swap + Credit Warning | Return 14" Patta + Take 16" Patta + 3 Bosch Filters - ₹500 Cash = +₹620 Udhaar. Warns of ₹14,200 overdue debt. |
| **`Say "Undo" / "Wapas"`** | Hands-Free 10s Voice Rollback | Reverts entire multi-table transaction atomically. |

---

## 🛠️ Tech Stack

* **Frontend**: React 18, TypeScript, Tailwind CSS, Lucide Icons
* **Local Storage / Offline DB**: Dexie.js (IndexedDB wrapper)
* **Speech-to-Text (STT)**: Groq Cloud Whisper Large v3 Turbo + Web Speech API Fallback
* **Audio Synthesis (TTS)**: Web Speech API (`hi-IN` / `en-IN` bilingual voice synthesis)
* **Visuals & Orbs**: HTML5 Canvas WebGL fluid simulation
* **Bundler & Tooling**: Vite 5, PostCSS, Autoprefixer, Puppeteer Core

---

## 📄 License

MIT License — built for the Next-Gen Retail AI Hackathon.
