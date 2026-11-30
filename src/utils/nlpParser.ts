import {
  StrictParsedCommand,
  ExtractedReturnItem,
  ExtractedSaleItem,
  ExtractedPayment,
  ExtractedCredit,
  IntentType,
  Party,
  StockItem,
  AmbiguousItemDisambiguation,
  LiveEntitiesPreview,
} from '../types';

export interface VisualToken {
  text: string;
  type: 'text' | 'party' | 'item' | 'correction' | 'cash' | 'udhaar';
  strikethrough?: boolean;
  highlightText?: string;
  badgeLabel?: string;
}

// Hindi number words mapping (Roman Hinglish + Devanagari Hindi)
export const HINDI_NUMBERS: Record<string, number> = {
  // Roman English
  'aadha': 0.5,
  'adha': 0.5,
  'half': 0.5,
  'ek': 1,
  'ik': 1,
  'one': 1,
  'do': 2,
  'two': 2,
  'teen': 3,
  'tin': 3,
  'three': 3,
  'chaar': 4,
  'char': 4,
  'four': 4,
  'paanch': 5,
  'panch': 5,
  'five': 5,
  'chhe': 6,
  'che': 6,
  'chhah': 6,
  'six': 6,
  'saat': 7,
  'seven': 7,
  'aath': 8,
  'eight': 8,
  'nau': 9,
  'nine': 9,
  'das': 10,
  'ten': 10,
  // Devanagari numerals
  '०': 0, '१': 1, '२': 2, '३': 3, '४': 4, '५': 5, '६': 6, '७': 7, '८': 8, '९': 9, '१०': 10,
  // Devanagari words
  'आधा': 0.5,
  'एक': 1,
  'इक': 1,
  'दो': 2,
  'तीन': 3,
  'चार': 4,
  'पांच': 5,
  'पाँच': 5,
  'छह': 6,
  'छः': 6,
  'सात': 7,
  'आठ': 8,
  'नौ': 9,
  'दस': 10,
};

// Helper to get active Groq API Key
export function getGroqApiKey(): string {
  if (typeof window !== 'undefined') {
    const local = localStorage.getItem('GROQ_API_KEY');
    if (local && local.trim()) return local.trim();
  }
  return (import.meta as any).env?.VITE_GROQ_API_KEY || '';
}

export function setGroqApiKey(key: string): void {
  if (typeof window !== 'undefined') {
    if (!key.trim()) {
      localStorage.removeItem('GROQ_API_KEY');
    } else {
      localStorage.setItem('GROQ_API_KEY', key.trim());
    }
  }
}

// Strip conversational openers before extracting party or items
export function stripConversationalOpeners(text: string): string {
  let cleaned = text.trim();
  // Strip Roman & Devanagari openers
  cleaned = cleaned.replace(
    /^(?:suna\s+bhai\s+aapane|suna\s+bhai\s+aapne|suno\s+bhai\s+aapane|suna\s+bhai|suno\s+bhai|suna\s+ji|arre\s+bhai|arre\s+bhaiya|arre\s+suno|ek\s+baat\s+suno|dekho\s+bhai|suno|suna|arre|aapane|aapne|apne|bhaiya|bhai|सुना\s+भाई|अरे|सुनो|भाई|आपने|अपने|भैया|सुनिए)\s*,?\s*/i,
    ''
  );
  return cleaned;
}

// Helper to parse a number token (digit or Hindi word)
export function parseHindiOrDigit(token: string): number | null {
  if (!token) return null;
  const low = token.toLowerCase().trim();
  if (HINDI_NUMBERS[low] !== undefined) {
    return HINDI_NUMBERS[low];
  }
  const n = parseFloat(low);
  return isNaN(n) ? null : n;
}

// Detect whether the user spoke in Hindi/Hinglish or English
export function detectSpokenLanguage(text: string): 'hi' | 'en' {
  if (!text) return 'hi';
  const lower = text.toLowerCase();

  // 1. Devanagari script characters -> Hindi
  if (/[\u0900-\u097F]/.test(text)) {
    return 'hi';
  }

  // 2. Hindi / Hinglish vocabulary and grammatical postpositions
  const hindiTokens = new Set([
    'ne', 'ko', 'se', 'ka', 'ki', 'ke', 'aur', 'ya', 'leke', 'lekar', 'gaya', 'gaye',
    'gayi', 'diya', 'diye', 'liya', 'liye', 'wapas', 'patta', 'patte', 'pata', 'kamani',
    'udhaar', 'udhar', 'khata', 'baki', 'baaki', 'jama', 'rokad', 'rupaye', 'bhai',
    'karo', 'kar', 'do', 'de', 'ek', 'teen', 'chaar', 'paanch', 'nahi', 'kisko',
    'kaun', 'kiska', 'likh', 'likho', 'aaya', 'apne', 'arre', 'kasto', 'hai', 'kya'
  ]);

  const words = lower.split(/\s+/).map((w) => w.replace(/[.,?!;:'"“”]/g, ''));
  const hasHindiWord = words.some((w) => hindiTokens.has(w));
  if (hasHindiWord) {
    return 'hi';
  }

  // 3. Check for English counter keywords
  const englishKeywords = new Set([
    'who', 'what', 'take', 'took', 'given', 'gave', 'paid', 'cash', 'credit',
    'customer', 'return', 'returned', 'filter', 'spring', 'belt', 'engine', 'oil',
    'sold', 'buy', 'bought', 'swap', 'replace', 'for', 'with', 'and', 'or', 'yes', 'no'
  ]);
  const englishMatches = words.filter((w) => englishKeywords.has(w)).length;
  if (englishMatches >= 2) {
    return 'en';
  }

  return 'hi';
}

// Helper to check if a word is an auto-parts item, brand, or number (not a human name)
export function isItemOrNumberWord(str: string): boolean {
  if (!str) return false;
  const words = str.toLowerCase().trim().split(/\s+/);
  const itemKeywords = [
    'patta', 'patte', 'pata', 'kamani', 'filter', 'filters', 'belt', 'oil',
    'dibbi', 'clutch', 'plate', 'bearing', 'brake', 'liner', 'pad', 'spring',
    'leaf', 'mobil', 'engine', 'jai', 'jay', 'bosch', 'boss', 'bosh', 'dayco',
    'daiko', 'castrol', 'kasto', 'tata', 'skf', 'crb', 'valvoline', 'purolator',
    'पत्ता', 'पत्ते', 'कमानी', 'फ़िल्टर', 'फिल्टर', 'बेल्ट', 'ऑयल', 'डिब्बी'
  ];
  const numberTokens = [
    'ek', 'do', 'teen', 'chaar', 'paanch', 'chhe', 'saat', 'aath', 'nau', 'das',
    '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '14', '16', '14-inch', '16-inch',
    'aadha', 'half', 'एक', 'दो', 'तीन', 'चार', 'पाँच', 'पांच', '१', '२', '३', '४', '५'
  ];
  return words.some((w) => itemKeywords.includes(w) || numberTokens.includes(w) || /\d/.test(w));
}

// Master parsing function: Attempts Groq API (llama-3.3-70b-versatile) first, falls back to smart local Hinglish engine
export async function extractStructuredCommand(
  rawTranscript: string,
  stockInventory: StockItem[],
  existingParties: Party[]
): Promise<StrictParsedCommand> {
  const clean = rawTranscript.trim();
  const apiKey = getGroqApiKey();

  let parsed: StrictParsedCommand | null = null;
  // If Groq API key is present, use LLaMA 3.3 70B as the default primary brain
  if (apiKey) {
    try {
      parsed = await callGroqLlama(clean, apiKey, stockInventory, existingParties);
    } catch (err) {
      console.warn('Groq API call error or timeout, running upgraded Local Hinglish Fallback:', err);
    }
  }

  if (!parsed) {
    parsed = parseSmartLocalHinglish(clean, stockInventory, existingParties);
  }

  const lower = clean.toLowerCase();

  // 1. Customer Verification:
  // If user did not explicitly state "counter customer" or "walk in", and customer is missing or an item word:
  const explicitlySaidCounter =
    lower.includes('counter customer') ||
    lower.includes('walk-in') ||
    lower.includes('walk in') ||
    lower.includes('cash counter') ||
    clean.includes('काउंटर');

  if (!explicitlySaidCounter) {
    const cq = (parsed.customerQuery || '').trim().toLowerCase();
    if (
      !cq ||
      cq === 'counter customer' ||
      cq === 'walk-in' ||
      cq === 'none' ||
      cq === 'unknown' ||
      isItemOrNumberWord(cq)
    ) {
      parsed.customerQuery = '';
    }
  }

  // 2. Generic Patta / Leaf Spring Disambiguation:
  // If the user said "patta" / "pata" / "patte" / "kamani" WITHOUT specifying 14 or 16,
  // DO NOT arbitrarily pick 14" or 16"! Trigger product disambiguation!
  const hasPattaWord =
    lower.includes('patta') ||
    lower.includes('patte') ||
    lower.includes('pata') ||
    lower.includes('kamani') ||
    clean.includes('पत्ता') ||
    clean.includes('पत्ते') ||
    clean.includes('कमानी');

  const hasExplicit14 =
    lower.includes('14-inch') ||
    lower.includes('14 inch') ||
    lower.includes('14"') ||
    clean.includes('14 इंच') ||
    clean.includes('१४ इंच') ||
    /\b14\b/.test(lower) ||
    lower.includes('chaudah') ||
    clean.includes('चौदह');

  const hasExplicit16 =
    lower.includes('16-inch') ||
    lower.includes('16 inch') ||
    lower.includes('16"') ||
    clean.includes('16 इंच') ||
    clean.includes('१६ इंच') ||
    /\b16\b/.test(lower) ||
    lower.includes('solah') ||
    clean.includes('सोलह');

  if (hasPattaWord && !hasExplicit14 && !hasExplicit16) {
    let qty = 1;
    // Check if sales already had a patta item (from Groq or local parser)
    const pattaIdx = parsed.sales.findIndex(
      (s) =>
        s.resolvedSku === 'jai-14' ||
        s.resolvedSku === 'jai-16' ||
        s.rawAlias.toLowerCase().includes('patta') ||
        s.rawAlias.toLowerCase().includes('pata') ||
        s.rawAlias.toLowerCase().includes('kamani')
    );
    if (pattaIdx !== -1) {
      qty = parsed.sales[pattaIdx].resolvedQuantity || 1;
      parsed.sales.splice(pattaIdx, 1); // Remove the arbitrarily resolved item
    } else {
      const match = clean.match(
        /(?:(?:(\d+|[0-9\u0966-\u096F]+|ek|do|teen|chaar|paanch|one|two|three|four|five|एक|दो|तीन|चार|पाँच|पांच)\s+)?(?:jai|jay|जेएआई)?\s*(?:patta|patte|pata|kamani|पत्ता|पत्ते|कमानी)(?:\s+(\d+|[0-9\u0966-\u096F]+|ek|do|teen|chaar|paanch|one|two|three|four|five|एक|दो|तीन|चार|पाँच|पांच))?)/iu
      );
      if (match) {
        const qBefore = match[1] ? parseHindiOrDigit(match[1]) : null;
        const qAfter = match[2] ? parseHindiOrDigit(match[2]) : null;
        qty = qAfter || qBefore || 1;
      }
    }

    const cand = stockInventory.filter((i) => i.id === 'jai-14' || i.id === 'jai-16');
    parsed.ambiguousItem = {
      rawAlias: 'JAI Patta',
      quantity: qty,
      candidates:
        cand.length === 2
          ? cand
          : [
              { id: 'jai-14', code: 'JAI-LS-14', name: '14-inch JAI Patta', hi: '१४ इंच कमानी', rate: 1800, stock: 8, max: 15, category: 'Leaf Springs' },
              { id: 'jai-16', code: 'JAI-LS-16', name: '16-inch JAI Patta', hi: '१६ इंच कमानी', rate: 2200, stock: 6, max: 12, category: 'Leaf Springs' },
            ],
    };
  }

  return parsed;
}

// Call Groq LLaMA-3.3-70b-versatile with strict structured JSON output
async function callGroqLlama(
  transcript: string,
  apiKey: string,
  stockInventory: StockItem[],
  existingParties: Party[]
): Promise<StrictParsedCommand | null> {
  const systemPrompt = `You are an expert strict JSON extractor for Indian auto and truck spare-parts shop counters in Tier-2/3 markets.
The shopkeeper speaks fast, code-mixed Hinglish and regional trade slang.
Known inventory SKUs: ${stockInventory.map(s => `"${s.name}" (SKU: ${s.sku || s.code}, ₹${s.price || s.rate})`).join(', ')}.
Known parties: ${existingParties.map(p => `"${p.name}" (Overdue: ₹${p.overdue ?? p.balance})`).join(', ')}.

Rules:
1. Strip conversational openers ("suna bhai", "arre", "aapane", "apne", "wala", "bhai") BEFORE extracting the customer name. E.g. "Suna Bhai aapane Manoj Ne..." -> customerQuery MUST be "Manoj".
2. Parse Hindi numbers anywhere before or after an item: ek=1, do=2, teen=3, chaar=4, paanch=5, aadha=0.5. E.g. "16 inch Jay Patta Ek Aur Do boss oil filter" -> 16" Patta qty 1, Bosch Oil Filter qty 2.
3. Normalize phonetic aliases:
   - "boss oil filter" / "bosh filter" / "bos filter" -> Bosch Oil Filter
   - "jay patta" / "jai patta" -> JAI Patta
   - "dico belt" / "daiko belt" -> Dayco Belt
   - "kasto" / "kestrol" -> Castrol CRB
4. Parse cash/payment: "[amount] diya", "[amount] de diya", "[amount] jama", "[amount] cash", "paid [amount]".
5. Parse udhaar/credit: "baki udhar hai", "rest on udhaar", "baki khata".
6. Strictly NO arithmetic. Output valid JSON matching this schema:
{
  "customerQuery": string,
  "intents": ["RETURN" | "SWAP" | "SALE" | "PAYMENT" | "CREDIT"],
  "returns": [
    { "itemAlias": string, "quantity": number, "resolvedSku": string | null, "unitPrice": number | null }
  ],
  "sales": [
    { "itemAlias": string, "initialQuantity": number | null, "resolvedQuantity": number, "hasCorrection": boolean, "resolvedSku": string | null, "unitPrice": number | null, "isJustInTime": boolean }
  ],
  "payment": { "type": "CASH", "amount": number, "slangUsed": string } | null,
  "credit": { "type": "UDHAAR", "slangUsed": string, "isRemainder": boolean } | null,
  "justInTimeParty": { "name": string, "isNew": boolean } | null,
  "justInTimeItem": { "name": string, "price": number, "qty": number, "isNew": boolean } | null
}`;

  const candidateModels = [
    'openai/gpt-oss-120b',
    'qwen/qwen3.8-27b',
    'llama-3.3-70b-versatile',
    'llama-3.1-70b-versatile',
    'openai/gpt-oss-20b',
  ];

  let rawData: any = null;
  let activeModelUsed = 'qwen/qwen3.8-27b';

  for (const model of candidateModels) {
    try {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: transcript },
          ],
          response_format: { type: 'json_object' },
          temperature: 0.1,
        }),
      });

      if (response.ok) {
        rawData = await response.json();
        activeModelUsed = model;
        break;
      }
    } catch (_) {}
  }

  if (!rawData || !rawData.choices?.[0]?.message?.content) {
    throw new Error('Groq candidate models unavailable or returned non-200');
  }

  const parsed = JSON.parse(rawData.choices[0].message.content);

  const returns: ExtractedReturnItem[] = (parsed.returns || []).map((r: any) => {
    let skuId = r.resolvedSku || undefined;
    let unitPrice = r.unitPrice || undefined;
    let resolvedName = r.itemAlias || 'Unknown Return';

    if (stockInventory && stockInventory.length > 0) {
      const matched = stockInventory.find(
        (inv) =>
          (skuId && (inv.id === skuId || inv.code === skuId || inv.sku === skuId)) ||
          inv.name.toLowerCase().includes((r.itemAlias || '').toLowerCase()) ||
          (r.itemAlias || '').toLowerCase().includes(inv.name.toLowerCase())
      );
      if (matched) {
        if (!skuId) skuId = matched.code || matched.id;
        if (!unitPrice) unitPrice = matched.rate || matched.price;
        resolvedName = matched.name;
      }
    }

    const qty = r.quantity || 1;
    return {
      rawAlias: r.itemAlias || 'Unknown Return',
      quantity: qty,
      resolvedSku: skuId,
      resolvedName,
      unitPrice,
      total: unitPrice ? unitPrice * qty : undefined,
    };
  });

  const sales: ExtractedSaleItem[] = (parsed.sales || []).map((s: any) => {
    let skuId = s.resolvedSku || undefined;
    let unitPrice = s.unitPrice || undefined;
    let resolvedName = s.itemAlias || 'Unknown Item';

    if (stockInventory && stockInventory.length > 0) {
      const matched = stockInventory.find(
        (inv) =>
          (skuId && (inv.id === skuId || inv.code === skuId || inv.sku === skuId)) ||
          inv.name.toLowerCase().includes((s.itemAlias || '').toLowerCase()) ||
          (s.itemAlias || '').toLowerCase().includes(inv.name.toLowerCase())
      );
      if (matched) {
        if (!skuId) skuId = matched.code || matched.id;
        if (!unitPrice) unitPrice = matched.rate || matched.price;
        resolvedName = matched.name;
      }
    }

    const qty = s.resolvedQuantity || 1;
    return {
      rawAlias: s.itemAlias || 'Unknown Item',
      initialQuantity: s.initialQuantity || undefined,
      resolvedQuantity: qty,
      hasCorrection: Boolean(s.hasCorrection),
      resolvedSku: skuId,
      resolvedName,
      unitPrice,
      total: unitPrice ? unitPrice * qty : undefined,
      isJustInTime: Boolean(s.isJustInTime),
    };
  });

  // Clean customerQuery if any stray openers remain
  let cleanCust = parsed.customerQuery ? stripConversationalOpeners(parsed.customerQuery) : 'Counter Customer';
  cleanCust = cleanCust.replace(/\s+(?:ne|ko|lekar|aaya|diya)$/i, '').trim();

  const isZeroValue = 
    returns.length === 0 && 
    sales.length === 0 && 
    (!parsed.payment || parsed.payment.amount === 0);

  return {
    rawTranscript: transcript,
    cleanedTranscript: transcript,
    customerQuery: cleanCust || 'Counter Customer',
    intents: parsed.intents || [],
    returns,
    sales,
    payment: parsed.payment ? {
      type: 'CASH',
      amount: Number(parsed.payment.amount) || 0,
      slangUsed: parsed.payment.slangUsed || 'cash',
    } : undefined,
    credit: parsed.credit ? {
      type: 'UDHAAR',
      slangUsed: parsed.credit.slangUsed || 'udhaar',
      isRemainder: Boolean(parsed.credit.isRemainder),
    } : undefined,
    confidence: 0.99,
    modelUsed: 'GROQ_LLAMA_3.3_70B',
    isZeroValue,
    justInTimeParty: parsed.justInTimeParty,
    justInTimeItem: parsed.justInTimeItem,
  };
}

// Upgraded Smart Local Hinglish Fallback Engine
export function parseSmartLocalHinglish(
  rawTranscript: string,
  stockInventory: StockItem[],
  existingParties: Party[]
): StrictParsedCommand {
  const clean = rawTranscript.trim();
  // a) Strip conversational openers FIRST
  const stripped = stripConversationalOpeners(clean);
  const lower = stripped.toLowerCase();

  const intents: IntentType[] = [];
  const returns: ExtractedReturnItem[] = [];
  const sales: ExtractedSaleItem[] = [];
  let payment: ExtractedPayment | undefined;
  let credit: ExtractedCredit | undefined;
  let customerQuery = '';
  let justInTimeParty: { name: string; isNew: boolean } | undefined;
  let justInTimeItem: { name: string; price: number; qty: number; isNew: boolean } | undefined;

  // 1. Customer Name Extraction
  // Match known existing parties
  for (const p of existingParties) {
    if (lower.includes(p.name.toLowerCase())) {
      customerQuery = p.name;
      break;
    }
  }

  // Ambiguous Suresh check
  if (!customerQuery && lower.includes('suresh')) {
    customerQuery = 'Suresh';
  }

  // Chintu phonetic tolerance (chinto, chin to)
  if (!customerQuery && (lower.includes('chintu') || lower.includes('chinto') || lower.includes('chin to'))) {
    customerQuery = 'Chintu';
  }

  // Ramu phonetic tolerance (ramu, ramoo, ramú, ramu ka)
  if (!customerQuery && (lower.includes('ramu') || lower.includes('ramoo') || lower.includes('ramú') || clean.includes('रामू'))) {
    customerQuery = 'Ramu';
  }

  // Extract from Hinglish/Hindi construct: "[CleanName] ne" / "[CleanName] ko" / "[CleanName] ka" / "[CleanName] ने"
  // E.g. "Chintu ने Bosch oil ke do filter liye" -> "Chintu"
  // NEVER treat verbs on items ("leke", "lekar", "gaya", "diya") as party postpositions!
  if (!customerQuery) {
    const partyPattern = /^([A-Za-z\u0900-\u097F\s]+?)\s+(?:ne|ko|ka|ki|ke|bhaiya|ji|saab|sahab|ने|को|का|की|के|जी|भैया|साहब)\b/iu;
    const pMatch = stripped.match(partyPattern);
    if (pMatch && pMatch[1]) {
      const candidate = stripConversationalOpeners(pMatch[1].trim());
      const cLow = candidate.toLowerCase();
      const stopWords = ['arre', 'bhai', 'he', 'unhone', 'customer', 'ek', 'do', 'add', 'swap', 'return'];
      if (candidate && !stopWords.includes(cLow) && !isItemOrNumberWord(candidate) && candidate.length >= 2) {
        customerQuery = candidate.charAt(0).toUpperCase() + candidate.slice(1);
        justInTimeParty = { name: customerQuery, isNew: true };
      }
    }
  }

  // If still not matched, check if first word is a customer name (e.g. "Chintu 2 Bosch filter le gaya")
  if (!customerQuery) {
    const firstWordMatch = stripped.match(/^([A-Za-z\u0900-\u097F]+)\b/u);
    if (firstWordMatch && firstWordMatch[1]) {
      const w = firstWordMatch[1].trim();
      const wLow = w.toLowerCase();
      const stopWords = [
        'arre', 'bhai', 'suno', 'ek', 'do', 'teen', 'chaar', 'paanch', 'one', 'two',
        'swap', 'return', 'add', 'aur', 'wapas', 'bosch', 'boss', 'bosh', 'jai', 'jay', 'dayco',
        'castrol', 'tata', 'skf', 'patta', 'patte', 'pata', 'kamani', 'filter', 'dibbi',
        'एक', 'दो', 'तीन', 'चार', 'पाँच'
      ];
      if (!stopWords.includes(wLow) && !isItemOrNumberWord(w) && w.length >= 2) {
        customerQuery = w.charAt(0).toUpperCase() + w.slice(1);
        justInTimeParty = { name: customerQuery, isNew: true };
      }
    }
  }

  // 2. Returns & Swaps Detection
  const hasReturn = 
    lower.includes('return') || 
    lower.includes('wapas') || 
    lower.includes('fit nahi hua') || 
    lower.includes('badal') ||
    stripped.includes('वापस') ||
    stripped.includes('रिटर्न');

  const hasSwap = 
    lower.includes('swap') || 
    lower.includes('badal ke') || 
    lower.includes('badal do') ||
    stripped.includes('बदल के') ||
    stripped.includes('बदल दो');

  if (hasReturn) intents.push('RETURN');
  if (hasSwap) intents.push('SWAP');

  // Check 14-inch patta return
  if (
    (lower.includes('14-inch') || lower.includes('14 inch') || lower.includes('14"') || stripped.includes('14 इंच')) &&
    (lower.includes('patta') || lower.includes('kamani') || lower.includes('jai') || lower.includes('jay') || stripped.includes('पत्ता') || stripped.includes('कमानी'))
  ) {
    if (hasReturn || lower.includes('returned') || stripped.includes('वापस')) {
      returns.push({
        rawAlias: '14-inch JAI patta',
        quantity: 1,
        resolvedSku: 'jai-14',
        resolvedName: '14-inch JAI Patta',
        unitPrice: 1800,
        total: 1800,
      });
    }
  }

  // Check Tata 2518 Clutch Plate return
  if ((lower.includes('clutch plate') || lower.includes('2518') || stripped.includes('क्लच प्लेट')) && hasReturn) {
    returns.push({
      rawAlias: 'Tata 2518 clutch plate',
      quantity: 1,
      resolvedSku: 'TT-CP-2518',
      resolvedName: 'Tata 2518 Clutch Plate',
      unitPrice: 3800,
      total: 3800,
    });
  }

  // 3. Sales & Items with Hindi Numbers (before OR after item)
  // Check 16-inch JAI/Jay patta: e.g. "16 inch Jay Patta ek" or "ek 16 inch Jay Patta" or "16-inch"
  const patta16Pattern = /(?:(?:(\d+|[0-9\u0966-\u096F]+|ek|do|teen|chaar|paanch|एक|दो|तीन|चार|पाँच)\s+)?(?:16-inch|16\s+inch|16"|16\s*इंच)\s*(?:jai|jay|जेएआई)?\s*(?:patta|kamani|पत्ता|कमानी)?(?:\s+(\d+|[0-9\u0966-\u096F]+|ek|do|teen|chaar|paanch|एक|दो|तीन|चार|पाँच))?)/iu;
  const patta16Match = stripped.match(patta16Pattern);

  if (patta16Match && (lower.includes('16-inch') || lower.includes('16 inch') || lower.includes('16"') || stripped.includes('16 इंच'))) {
    const qtyBefore = patta16Match[1] ? parseHindiOrDigit(patta16Match[1]) : null;
    const qtyAfter = patta16Match[2] ? parseHindiOrDigit(patta16Match[2]) : null;
    const resolvedQty = qtyAfter || qtyBefore || 1;

    sales.push({
      rawAlias: '16-inch JAI patta',
      resolvedQuantity: resolvedQty,
      resolvedSku: 'jai-16',
      resolvedName: '16-inch JAI Patta',
      unitPrice: 2200,
      total: resolvedQty * 2200,
    });
    if (!intents.includes('SALE')) intents.push('SALE');
  }

  // Flexible Bosch Filter Pattern (Roman Hinglish + Devanagari Hindi)
  // Handles:
  // - "Chintu ने Bosch oil के दो filter लेके गया"
  // - "do Bosch oil filter" / "2 bosch filters"
  // - "Bosch oil ke do filter" / "Bosch ke 2 filter"
  // - "add 2 Bosch oil filters—nahi wait, 3"
  const isBoschPresent =
    lower.includes('bosch') ||
    lower.includes('boss') ||
    lower.includes('bosh') ||
    lower.includes('bos') ||
    lower.includes('wash') ||
    lower.includes('vash') ||
    lower.includes('bush') ||
    stripped.includes('बॉश') ||
    stripped.includes('बॉस');

  const isFilterPresent =
    lower.includes('filter') ||
    lower.includes('filters') ||
    stripped.includes('फ़िल्टर') ||
    stripped.includes('फिल्टर');

  // Self-Correction check for Bosch Filters: e.g. "add 2 Bosch oil filters—nahi wait, 3"
  const correctionRegex = /(\d+|[0-9\u0966-\u096F]+|ek|do|teen|chaar|paanch|एक|दो|तीन|चार|पाँच)\s*(?:—|-)?\s*(?:nahi wait|nahi nahi|arre nahi|wait|sorry|नहीं)\s*[,]?\s*(\d+|[0-9\u0966-\u096F]+|ek|do|teen|chaar|paanch|एक|दो|तीन|चार|पाँच)\s*(?:bosch|boss|bosh|bos|बॉश)?\s*(?:oil|ऑइल)?\s*(?:filters?|फ़िल्टर)?/i;
  const correctionMatch = stripped.match(correctionRegex);

  if (correctionMatch && (isBoschPresent || isFilterPresent)) {
    const initialQty = parseHindiOrDigit(correctionMatch[1]) || 2;
    const resolvedQty = parseHindiOrDigit(correctionMatch[2]) || 3;

    sales.push({
      rawAlias: 'Bosch oil filters',
      initialQuantity: initialQty,
      resolvedQuantity: resolvedQty,
      hasCorrection: true,
      correctionMarker: 'nahi wait',
      resolvedSku: 'bosch-std',
      resolvedName: 'Bosch Oil Filter (Std)',
      unitPrice: 240,
      total: resolvedQty * 240,
    });
    if (!intents.includes('SALE')) intents.push('SALE');
  } else if (isBoschPresent || isFilterPresent) {
    const isHeavyDuty = lower.includes('heavy') || lower.includes('hd') || stripped.includes('हेवी');
    const skuCode = isHeavyDuty ? 'bosch-hd' : 'bosch-std';
    const skuName = isHeavyDuty ? 'Bosch Oil Filter (HD)' : 'Bosch Oil Filter (Std)';
    const rate = isHeavyDuty ? 420 : 240;

    let qty = 1;

    // Pattern A: Qty between Bosch and Filter: "Bosch oil ke do filter", "Bosch ke 2 filter", "बॉश ऑइल के दो फ़िल्टर"
    const betweenMatch = stripped.match(
      /(?:bosch|boss|bosh|bos|बॉश|बॉस)\s*(?:oil|ऑइल|ऑयल)?\s*(?:ke|ka|ki|के|का|की)?\s*([0-9\u0966-\u096F]+|ek|do|teen|chaar|paanch|one|two|three|four|five|एक|दो|तीन|चार|पाँच|पांच)\s*(?:oil|ऑइल|ऑयल)?\s*(?:filters?|फ़िल्टर|फिल्टर)/i
    );

    // Pattern B: Qty before Bosch: "do Bosch oil filter", "2 bosch filter"
    const beforeMatch = stripped.match(
      /([0-9\u0966-\u096F]+|ek|do|teen|chaar|paanch|one|two|three|four|five|एक|दो|तीन|चार|पाँच|पांच)\s*(?:bosch|boss|bosh|bos|बॉश|बॉस)/i
    );

    // Pattern C: Qty after Filter: "Bosch filter 2", "filter do"
    const afterMatch = stripped.match(
      /(?:filters?|फ़िल्टर|फिल्टर)\s*([0-9\u0966-\u096F]+|ek|do|teen|chaar|paanch|one|two|three|four|five|एक|दो|तीन|चार|पाँच|पांच)/i
    );

    // Pattern D: Qty right before filter: "do filter", "2 filter"
    const beforeFilterMatch = stripped.match(
      /([0-9\u0966-\u096F]+|ek|do|teen|chaar|paanch|one|two|three|four|five|एक|दो|तीन|चार|पाँच|पांच)\s*(?:filters?|फ़िल्टर|फिल्टर)/i
    );

    if (betweenMatch && betweenMatch[1]) {
      qty = parseHindiOrDigit(betweenMatch[1]) || 1;
    } else if (beforeMatch && beforeMatch[1]) {
      qty = parseHindiOrDigit(beforeMatch[1]) || 1;
    } else if (afterMatch && afterMatch[1]) {
      qty = parseHindiOrDigit(afterMatch[1]) || 1;
    } else if (beforeFilterMatch && beforeFilterMatch[1]) {
      qty = parseHindiOrDigit(beforeFilterMatch[1]) || 1;
    }

    if (isBoschPresent) {
      sales.push({
        rawAlias: isHeavyDuty ? 'Bosch oil filter (HD)' : 'Bosch oil filter (Std)',
        resolvedQuantity: qty,
        resolvedSku: skuCode,
        resolvedName: skuName,
        unitPrice: rate,
        total: qty * rate,
      });
      if (!intents.includes('SALE')) intents.push('SALE');
    } else if (isFilterPresent && !hasReturn) {
      sales.push({
        rawAlias: 'filters (unspecified brand)',
        resolvedQuantity: qty,
        resolvedSku: undefined,
      });
      if (!intents.includes('SALE')) intents.push('SALE');
    }
  }

  // Dayco / Daiko / Dico belts
  const beltMatch = stripped.match(/(?:(?:(\d+|[0-9\u0966-\u096F]+|ek|do|teen|chaar|paanch|एक|दो|तीन|चार|पाँच)\s+)?(?:dayco|daiko|dico|डेको|डाइको)\s*(?:belts?|fan\s+belts?|alternator\s+belts?|बेल्ट)?(?:\s+(\d+|[0-9\u0966-\u096F]+|ek|do|teen|chaar|paanch|एक|दो|तीन|चार|पाँच))?)/iu);
  if (beltMatch) {
    const qBefore = beltMatch[1] ? parseHindiOrDigit(beltMatch[1]) : null;
    const qAfter = beltMatch[2] ? parseHindiOrDigit(beltMatch[2]) : null;
    const q = qBefore || qAfter || 2;
    sales.push({
      rawAlias: 'Dayco belt',
      resolvedQuantity: q,
      resolvedSku: 'dayco-belt',
      resolvedName: 'Dayco Fan Belt',
      unitPrice: 450,
      total: q * 450,
    });
    if (!intents.includes('SALE')) intents.push('SALE');
  }

  // Castrol / Kestrol
  const castrolMatch = stripped.match(/(?:(?:(\d+|[0-9\u0966-\u096F]+|ek|do|teen|एक|दो|तीन)\s+)?(?:castrol|kestrol|kasto|कैस्ट्रोल)\s*(?:crb|5l|turbomax|engine\s+oil)?(?:\s+(\d+|[0-9\u0966-\u096F]+|ek|do|teen|एक|दो|तीन))?)/iu);
  if (castrolMatch && (lower.includes('castrol') || lower.includes('kestrol') || lower.includes('kasto') || stripped.includes('कैस्ट्रोल'))) {
    const qBefore = castrolMatch[1] ? parseHindiOrDigit(castrolMatch[1]) : null;
    const qAfter = castrolMatch[2] ? parseHindiOrDigit(castrolMatch[2]) : null;
    const q = qBefore || qAfter || 1;
    sales.push({
      rawAlias: 'Castrol CRB 5L',
      resolvedQuantity: q,
      resolvedSku: 'CAS-CRB-5L',
      resolvedName: 'Castrol CRB Turbomax 15W40 (5L)',
      unitPrice: 1650,
      total: q * 1650,
    });
    if (!intents.includes('SALE')) intents.push('SALE');
  }

  // Tata 2518 Clutch Plate (Sale)
  const isClutchSale = (lower.includes('clutch') || lower.includes('2518') || stripped.includes('क्लच')) && !hasReturn;
  if (isClutchSale) {
    const clutchMatch = stripped.match(
      /(?:(?:(\d+|[0-9\u0966-\u096F]+|ek|do|teen|chaar|paanch|one|two|three|four|five|एक|दो|तीन|चार|पाँच|पांच)\s+)?(?:tata|टाटा)?\s*(?:2518)?\s*(?:clutch|clutch\s+plate|क्लच|क्लच\s+प्लेट)(?:\s+(\d+|[0-9\u0966-\u096F]+|ek|do|teen|chaar|paanch|one|two|three|four|five|एक|दो|तीन|चार|पाँच|पांच))?)/iu
    );
    const qBefore = clutchMatch && clutchMatch[1] ? parseHindiOrDigit(clutchMatch[1]) : null;
    const qAfter = clutchMatch && clutchMatch[2] ? parseHindiOrDigit(clutchMatch[2]) : null;
    const qty = qAfter || qBefore || 1;
    sales.push({
      rawAlias: 'Tata 2518 clutch plate',
      resolvedQuantity: qty,
      resolvedSku: 'tata-clutch',
      resolvedName: 'Tata 2518 Clutch Plate',
      unitPrice: 3800,
      total: qty * 3800,
    });
    if (!intents.includes('SALE')) intents.push('SALE');
  }

  // SKF Wheel Bearing 32216 (Sale)
  const isBearingSale = (lower.includes('bearing') || lower.includes('32216') || lower.includes('skf') || stripped.includes('बेयरिंग')) && !hasReturn;
  if (isBearingSale) {
    const bearingMatch = stripped.match(
      /(?:(?:(\d+|[0-9\u0966-\u096F]+|ek|do|teen|chaar|paanch|one|two|three|four|five|एक|दो|तीन|चार|पाँच|पांच)\s+)?(?:skf|wheel)?\s*(?:bearing|32216|बेयरिंग)(?:\s+(\d+|[0-9\u0966-\u096F]+|ek|do|teen|chaar|paanch|one|two|three|four|five|एक|दो|तीन|चार|पाँच|पांच))?)/iu
    );
    const qBefore = bearingMatch && bearingMatch[1] ? parseHindiOrDigit(bearingMatch[1]) : null;
    const qAfter = bearingMatch && bearingMatch[2] ? parseHindiOrDigit(bearingMatch[2]) : null;
    const qty = qAfter || qBefore || 1;
    sales.push({
      rawAlias: 'SKF Wheel Bearing 32216',
      resolvedQuantity: qty,
      resolvedSku: 'skf-bearing',
      resolvedName: 'SKF Wheel Bearing 32216',
      unitPrice: 890,
      total: qty * 890,
    });
    if (!intents.includes('SALE')) intents.push('SALE');
  }

  // 3b. Ambiguous Product Crosscheck Detection (e.g. "Ramesh ne do patta lekar gaya")
  let ambiguousItem: AmbiguousItemDisambiguation | undefined = undefined;

  const isGenericPatta =
    (lower.includes('patta') || lower.includes('kamani') || stripped.includes('पत्ता') || stripped.includes('कमानी')) &&
    !lower.includes('14') &&
    !lower.includes('16') &&
    !stripped.includes('14') &&
    !stripped.includes('16');

  if (isGenericPatta && returns.length === 0 && sales.length === 0) {
    const pattaMatch = stripped.match(
      /(?:(?:(\d+|[0-9\u0966-\u096F]+|ek|do|teen|chaar|paanch|one|two|three|four|five|एक|दो|तीन|चार|पाँच|पांच)\s+)?(?:jai|jay|जेएआई)?\s*(?:patta|kamani|पत्ता|कमानी)(?:\s+(\d+|[0-9\u0966-\u096F]+|ek|do|teen|chaar|paanch|one|two|three|four|five|एक|दो|तीन|चार|पाँच|पांच))?)/iu
    );
    let qty = 1;
    if (pattaMatch) {
      const qBefore = pattaMatch[1] ? parseHindiOrDigit(pattaMatch[1]) : null;
      const qAfter = pattaMatch[2] ? parseHindiOrDigit(pattaMatch[2]) : null;
      qty = qAfter || qBefore || 1;
    }
    const cand = stockInventory.filter((i) => i.id === 'jai-14' || i.id === 'jai-16');
    ambiguousItem = {
      rawAlias: 'JAI Patta',
      quantity: qty,
      candidates:
        cand.length === 2
          ? cand
          : [
              { id: 'jai-14', code: 'JAI-LS-14', name: '14-inch JAI Patta', hi: '१४ इंच कमानी', rate: 1800, stock: 8, max: 15, category: 'Leaf Springs' },
              { id: 'jai-16', code: 'JAI-LS-16', name: '16-inch JAI Patta', hi: '१६ इंच कमानी', rate: 2200, stock: 6, max: 12, category: 'Leaf Springs' },
            ],
    };
  }

  // Check generic Filter (when 240 vs 420 is not specified)
  const isGenericFilter =
    (lower.includes('filter') || stripped.includes('फ़िल्टर') || stripped.includes('फिल्टर')) &&
    !lower.includes('240') &&
    !lower.includes('420') &&
    !lower.includes('heavy') &&
    !lower.includes('hd') &&
    !lower.includes('std') &&
    !lower.includes('standard') &&
    !stripped.includes('हेवी') &&
    !isBoschPresent;

  if (isGenericFilter && !ambiguousItem && returns.length === 0 && sales.length === 0) {
    const fMatch = stripped.match(
      /(?:(?:(\d+|[0-9\u0966-\u096F]+|ek|do|teen|chaar|paanch|one|two|three|four|five|एक|दो|तीन|चार|पाँच|पांच)\s+)?(?:bosch|boss|bosh|बॉश)?\s*(?:oil|ऑयल|ऑइल)?\s*(?:filters?|फ़िल्टर|फिल्टर)(?:\s+(\d+|[0-9\u0966-\u096F]+|ek|do|teen|chaar|paanch|one|two|three|four|five|एक|दो|तीन|चार|पाँच|पांच))?)/iu
    );
    let qty = 1;
    if (fMatch) {
      const qBefore = fMatch[1] ? parseHindiOrDigit(fMatch[1]) : null;
      const qAfter = fMatch[2] ? parseHindiOrDigit(fMatch[2]) : null;
      qty = qAfter || qBefore || 1;
    }
    const cand = stockInventory.filter((i) => i.id === 'bosch-std' || i.id === 'bosch-hd');
    ambiguousItem = {
      rawAlias: 'Bosch Oil Filter',
      quantity: qty,
      candidates:
        cand.length === 2
          ? cand
          : [
              { id: 'bosch-std', code: 'BSH-OF-240', name: 'Bosch Oil Filter (Std)', hi: 'बॉश ऑयल फिल्टर (स्टैंडर्ड)', rate: 240, stock: 6, max: 20, category: 'Filters & Belts' },
              { id: 'bosch-hd', code: 'BSH-OF-420', name: 'Bosch Oil Filter (HD)', hi: 'बॉश ऑयल फिल्टर (हेवी)', rate: 420, stock: 9, max: 25, category: 'Filters & Belts' },
            ],
    };
  }

  // 4. Handle Arbitrary Unseen Item: e.g. "₹40 ki dibbi" or "40 ki dibbi lekar gaya"
  if (sales.length === 0 && returns.length === 0 && !ambiguousItem) {
    const arbitraryItemPattern = /(?:₹|rs\.?|rupaye\s*|रुपये\s*)?(\d+)\s*(?:ki|ka|wale|rupaye\s*ki|की|का)?\s+([A-Za-z0-9\u0900-\u097F\s-]+?)(?:\s+lekar|\s+leke|\s+de|\s+do|\s+diya|\s+gaya|\s+baki|\s+udhar|\s+rokad|\s+cash|\s+लेकर|\s+लेके|\s+दिया|\s+गया|\s+उधार|\s+बाकी|$)/iu;
    const aMatch = stripped.match(arbitraryItemPattern);
    if (aMatch && aMatch[2]) {
      const price = parseInt(aMatch[1], 10);
      const itemName = aMatch[2].trim();
      if (price > 0 && itemName) {
        sales.push({
          rawAlias: itemName,
          resolvedQuantity: 1,
          resolvedName: itemName.charAt(0).toUpperCase() + itemName.slice(1),
          unitPrice: price,
          total: price,
          isJustInTime: true,
        });
        justInTimeItem = {
          name: itemName.charAt(0).toUpperCase() + itemName.slice(1),
          price: price,
          qty: 1,
          isNew: true,
        };
        if (!intents.includes('SALE')) intents.push('SALE');
      }
    }
  }

  // 5. Hinglish Cash / Payment Extraction
  // Patterns: "[amount] diya", "[amount] de diya", "[amount] jama", "[amount] cash", "paid [amount]", "[amount] rokad", "[amount] दिया"
  const cashPattern = /(?:(?:₹|rs\.?|रुपये)?\s*(\d+)\s*(?:rupaye\s*|रुपये\s*)?(?:diya|de\s+diya|jama|cash|rokad|paid|दिया|दे\s+दिया|जमा|कैश|रोकड़)|(?:paid|jama|rokad|cash|दिया|जमा)\s*(?:₹|rs\.?)?\s*(\d+))/iu;
  const cashMatch = stripped.match(cashPattern);

  if (cashMatch) {
    const amt = parseInt(cashMatch[1] || cashMatch[2], 10);
    if (amt > 0) {
      payment = {
        type: 'CASH',
        amount: amt,
        slangUsed: lower.includes('diya') || stripped.includes('दिया') ? 'diya' : 'cash',
      };
      intents.push('PAYMENT');
    }
  }

  // 6. Credit / Udhaar Extraction
  // Patterns: "baki udhar hai", "baki udhar", "put the rest on udhaar", "khata", "baki", "lekar gaya", "leke gaya", "उधार", "बाकी", "लेके गया"
  if (
    lower.includes('udhar') || 
    lower.includes('udhaar') || 
    lower.includes('baki') || 
    lower.includes('khata') || 
    lower.includes('credit') ||
    lower.includes('lekar gaya') ||
    lower.includes('leke gaya') ||
    stripped.includes('उधार') ||
    stripped.includes('बाकी') ||
    stripped.includes('खाता') ||
    stripped.includes('लेके गया') ||
    stripped.includes('लेकर गया')
  ) {
    credit = {
      type: 'UDHAAR',
      slangUsed: lower.includes('udhar') || stripped.includes('उधार') ? 'udhar' : 'leke gaya',
      isRemainder: lower.includes('rest') || lower.includes('baki') || stripped.includes('बाकी') || Boolean(payment),
    };
    intents.push('CREDIT');
  }

  // Zero-value guard check
  const isZeroValue = 
    !ambiguousItem &&
    returns.length === 0 && 
    sales.length === 0 && 
    (!payment || payment.amount === 0);

  return {
    rawTranscript: clean,
    cleanedTranscript: stripped,
    customerQuery: customerQuery || '',
    intents,
    returns,
    sales,
    payment,
    credit,
    confidence: isZeroValue ? 0.2 : 0.98,
    modelUsed: 'SMART_LOCAL_HINGLISH',
    isZeroValue,
    ambiguousItem,
    justInTimeParty,
    justInTimeItem,
  };
}

// Live entity extraction for real-time pills while speaking
export function extractLiveEntities(text: string): LiveEntitiesPreview {
  const preview: LiveEntitiesPreview = {
    items: [],
  };

  if (!text || !text.trim()) return preview;
  const clean = text.trim();
  const lower = clean.toLowerCase();

  // 1. Party
  if (lower.includes('suresh auto')) preview.party = 'Suresh Auto';
  else if (lower.includes('suresh kumar')) preview.party = 'Suresh Kumar';
  else if (lower.includes('suresh') || clean.includes('सुरेश')) preview.party = 'Suresh';
  else if (lower.includes('ramesh motors')) preview.party = 'Ramesh Motors';
  else if (lower.includes('ramesh') || clean.includes('रमेश')) preview.party = 'Ramesh Motors';
  else if (lower.includes('ramu') || lower.includes('ramoo') || clean.includes('रामू')) preview.party = 'Ramu';
  else if (lower.includes('chintu') || clean.includes('चिंटू')) preview.party = 'Chintu';
  else if (lower.includes('manoj') || clean.includes('मनोज')) preview.party = 'Manoj';
  else if (lower.includes('shri hari')) preview.party = 'Shri Hari';
  else if (lower.includes('balaji')) preview.party = 'Balaji Transport';
  else if (lower.includes('kisan')) preview.party = 'Kisan Tractor';
  else {
    const partyMatch = clean.match(/^([A-Za-z\u0900-\u097F]+)\s+(?:ne|ko|ka|ki|ke|ने|को|का|की|के)/i);
    if (partyMatch && partyMatch[1] && !isItemOrNumberWord(partyMatch[1]) && !['arre', 'bhai', 'ek', 'do'].includes(partyMatch[1].toLowerCase())) {
      preview.party = partyMatch[1].charAt(0).toUpperCase() + partyMatch[1].slice(1);
    }
  }

  // 2. Items
  if (lower.includes('14-inch') || lower.includes('14 inch') || clean.includes('14 इंच')) {
    preview.items.push({ name: '14" JAI Patta', qty: 1, price: 1800 });
  } else if (lower.includes('16-inch') || lower.includes('16 inch') || clean.includes('16 इंच')) {
    preview.items.push({ name: '16" JAI Patta', qty: 1, price: 2200 });
  } else if (
    lower.includes('patta') ||
    lower.includes('patte') ||
    lower.includes('pata') ||
    lower.includes('kamani') ||
    clean.includes('पत्ता') ||
    clean.includes('पत्ते') ||
    clean.includes('कमानी')
  ) {
    const pQty = lower.includes('2') || lower.includes('do') || clean.includes('दो') ? 2 : 1;
    preview.items.push({ name: 'JAI Patta (14" or 16"?)', qty: pQty, price: 1800 });
  }

  if (lower.includes('bosch') || lower.includes('boss') || lower.includes('bosh') || lower.includes('filter') || clean.includes('फ़िल्टर')) {
    const qty = lower.includes('3') || lower.includes('teen') || clean.includes('तीन') ? 3 : lower.includes('2') || lower.includes('do') || clean.includes('दो') ? 2 : 1;
    const isHD = lower.includes('heavy') || lower.includes('hd') || clean.includes('हेवी');
    preview.items.push({ name: isHD ? 'Bosch Filter (HD)' : 'Bosch Filter (Std)', qty, price: isHD ? 420 : 240 });
  }

  if (lower.includes('belt') || lower.includes('dayco') || lower.includes('daiko') || clean.includes('बेल्ट')) {
    preview.items.push({ name: 'Dayco Fan Belt', qty: 2, price: 450 });
  }

  if (lower.includes('dibbi') || clean.includes('डिब्बी')) {
    preview.items.push({ name: 'Dibbi', qty: 1, price: 40 });
  }

  // 3. Cash
  const cashM = clean.match(/(?:paid|jama|rokad|cash|diya|दिया|रोकड़|जमा)\s*(?:₹|rs\.?|रुपये)?\s*(\d+)/i) || 
                clean.match(/(\d+)\s*(?:cash|rokad|jama|diya|रुपये|रोकड़|जमा)/i);
  if (cashM) {
    preview.cashPaid = parseInt(cashM[1], 10);
  }

  // 4. Udhaar
  if (
    lower.includes('udhar') ||
    lower.includes('udhaar') ||
    lower.includes('baki') ||
    lower.includes('khata') ||
    lower.includes('lekar gaya') ||
    lower.includes('leke gaya') ||
    clean.includes('उधार') ||
    clean.includes('बाकी') ||
    clean.includes('खाता') ||
    clean.includes('लेके गया') ||
    clean.includes('लेकर गया')
  ) {
    preview.hasUdhaar = true;
  }

  return preview;
}

// Generate real-time visual tokens with exact colors
export function generateVisualTokens(rawText: string): VisualToken[] {
  if (!rawText.trim()) return [];

  const tokens: VisualToken[] = [];
  
  // Check self-correction pattern first ("2—nahi wait, 3")
  const correctionPattern = /(\d+)\s*[-—–]?\s*(?:nahi wait|nahi nahi|arre nahi|wait|sorry)\s*[,]?\s*(\d+)/i;
  const match = rawText.match(correctionPattern);

  if (match) {
    const fullMatch = match[0];
    const initialNum = match[1];
    const finalNum = match[2];
    const matchIndex = rawText.indexOf(fullMatch);

    const prefix = rawText.substring(0, matchIndex);
    const suffix = rawText.substring(matchIndex + fullMatch.length);

    if (prefix) tokens.push(...tokenizeEntities(prefix));
    
    tokens.push({
      text: `${initialNum} `,
      type: 'correction',
      strikethrough: true,
      badgeLabel: 'CORRECTED',
    });
    
    tokens.push({
      text: `${finalNum} `,
      type: 'item',
      highlightText: finalNum,
    });

    if (suffix) tokens.push(...tokenizeEntities(suffix));
  } else {
    tokens.push(...tokenizeEntities(rawText));
  }

  return tokens;
}

// Sub-tokenizer for Party (Cyan), Item (White), Cash (Emerald), Udhaar (Amber)
function tokenizeEntities(text: string): VisualToken[] {
  const tokens: VisualToken[] = [];
  
  const entityRegex = /\b(Manoj|Shri Hari|Suresh Auto|Suresh Kumar|Suresh|Ramesh Motors|Gupta Ji Transport|Sharma Garage|14-inch JAI patta|16-inch JAI patta|16-inch Jay Patta|16-inch|14-inch|Bosch oil filters?|boss oil filter|bosh filter|Dayco belts?|daiko belt|Castrol CRB|Tata 2518 clutch plate|Tata clutch plate|clutch plate|SKF Wheel Bearing 32216|SKF bearing|bearing|Tata 2518|dibbi|\d+\s*cash|\d+\s*rokad|\d+\s*jama|\d+\s*diya|paid\s*\d+|udhaar|udhar|baki|khata)\b/gi;
  
  let lastIndex = 0;
  let m: RegExpExecArray | null;

  while ((m = entityRegex.exec(text)) !== null) {
    if (m.index > lastIndex) {
      tokens.push({ text: text.substring(lastIndex, m.index), type: 'text' });
    }

    const matched = m[0];
    const low = matched.toLowerCase();

    if (
      low.includes('suresh') || 
      low.includes('manoj') ||
      low.includes('ramesh') || 
      low.includes('gupta') || 
      low.includes('sharma') || 
      low.includes('shri hari')
    ) {
      tokens.push({ text: matched, type: 'party' });
    } else if (low.includes('cash') || low.includes('rokad') || low.includes('jama') || low.includes('paid') || low.includes('diya')) {
      tokens.push({ text: matched, type: 'cash' });
    } else if (low.includes('udhaar') || low.includes('udhar') || low.includes('baki') || low.includes('khata')) {
      tokens.push({ text: matched, type: 'udhaar' });
    } else {
      tokens.push({ text: matched, type: 'item' });
    }

    lastIndex = entityRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push({ text: text.substring(lastIndex), type: 'text' });
  }

  return tokens;
}
