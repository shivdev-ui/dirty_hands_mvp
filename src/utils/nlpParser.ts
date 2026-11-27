import {
  StrictParsedCommand,
  ExtractedReturnItem,
  ExtractedSaleItem,
  ExtractedPayment,
  ExtractedCredit,
  IntentType,
  Party,
  StockItem,
} from '../types';

export interface VisualToken {
  text: string;
  type: 'text' | 'party' | 'item' | 'correction' | 'cash' | 'udhaar';
  strikethrough?: boolean;
  highlightText?: string;
  badgeLabel?: string;
}

export interface LiveEntitiesPreview {
  party?: string;
  items: { name: string; qty: number; price?: number }[];
  cashPaid?: number;
  hasUdhaar?: boolean;
}

// Hindi number words mapping
export const HINDI_NUMBERS: Record<string, number> = {
  'aadha': 0.5,
  'adha': 0.5,
  'ek': 1,
  'ik': 1,
  'do': 2,
  'teen': 3,
  'tin': 3,
  'chaar': 4,
  'char': 4,
  'paanch': 5,
  'panch': 5,
  'chhe': 6,
  'che': 6,
  'chhah': 6,
  'saat': 7,
  'aath': 8,
  'nau': 9,
  'das': 10,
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
  // Strip "Suna bhai aapane", "arre suno", "bhai dekho", "aapne", "arre", "wala", "bhai"
  cleaned = cleaned.replace(
    /^(?:suna\s+bhai\s+aapane|suna\s+bhai\s+aapne|suno\s+bhai\s+aapane|suna\s+bhai|suno\s+bhai|suna\s+ji|arre\s+bhai|arre\s+bhaiya|arre\s+suno|ek\s+baat\s+suno|dekho\s+bhai|suno|suna|arre|aapane|aapne|apne|bhaiya|bhai)\s*,?\s*/i,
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

// Master parsing function: Attempts Groq API (llama-3.3-70b-versatile) first, falls back to smart local Hinglish engine
export async function extractStructuredCommand(
  rawTranscript: string,
  stockInventory: StockItem[],
  existingParties: Party[]
): Promise<StrictParsedCommand> {
  const clean = rawTranscript.trim();
  const apiKey = getGroqApiKey();

  // If Groq API key is present, use LLaMA 3.3 70B as the default primary brain
  if (apiKey) {
    try {
      const groqResult = await callGroqLlama(clean, apiKey, stockInventory, existingParties);
      if (groqResult) {
        return groqResult;
      }
    } catch (err) {
      console.warn('Groq API call error or timeout, running upgraded Local Hinglish Fallback:', err);
    }
  }

  // Upgraded Smart Local Hinglish Fallback
  return parseSmartLocalHinglish(clean, stockInventory, existingParties);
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

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: transcript },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.1,
    }),
  });

  if (!response.ok) {
    throw new Error(`Groq HTTP error ${response.status}: ${await response.text()}`);
  }

  const data = await response.json();
  const parsed = JSON.parse(data.choices[0].message.content);

  const returns: ExtractedReturnItem[] = (parsed.returns || []).map((r: any) => ({
    rawAlias: r.itemAlias || 'Unknown Return',
    quantity: r.quantity || 1,
    resolvedSku: r.resolvedSku || undefined,
    unitPrice: r.unitPrice || undefined,
    total: r.unitPrice ? r.unitPrice * (r.quantity || 1) : undefined,
  }));

  const sales: ExtractedSaleItem[] = (parsed.sales || []).map((s: any) => ({
    rawAlias: s.itemAlias || 'Unknown Item',
    initialQuantity: s.initialQuantity || undefined,
    resolvedQuantity: s.resolvedQuantity || 1,
    hasCorrection: Boolean(s.hasCorrection),
    resolvedSku: s.resolvedSku || undefined,
    resolvedName: s.itemAlias,
    unitPrice: s.unitPrice || undefined,
    total: s.unitPrice ? s.unitPrice * (s.resolvedQuantity || 1) : undefined,
    isJustInTime: Boolean(s.isJustInTime),
  }));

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

  // Extract from Hinglish construct: "[CleanName] ne" or "[CleanName] ko"
  // E.g. "Manoj ne 16 inch Jay Patta..." -> "Manoj"
  if (!customerQuery) {
    const partyPattern = /^([A-Za-z\s]+?)\s+(?:ne|ko|aaya|lekar|se|bhaiya|ji)\b/i;
    const pMatch = stripped.match(partyPattern);
    if (pMatch && pMatch[1]) {
      const candidate = stripConversationalOpeners(pMatch[1].trim());
      if (candidate && !['arre', 'bhai', 'he', 'unhone', 'customer'].includes(candidate.toLowerCase())) {
        customerQuery = candidate;
        justInTimeParty = { name: candidate, isNew: true };
      }
    }
  }

  // If still not matched, check general words
  if (!customerQuery) {
    const pMatch2 = stripped.match(/(?:^|\s)([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s+(?:ne|ko|lekar)/);
    if (pMatch2 && pMatch2[1]) {
      customerQuery = pMatch2[1].trim();
      justInTimeParty = { name: customerQuery, isNew: true };
    }
  }

  // 2. Returns & Swaps Detection
  const hasReturn = 
    lower.includes('return') || 
    lower.includes('wapas') || 
    lower.includes('fit nahi hua') || 
    lower.includes('badal');

  const hasSwap = lower.includes('swap') || lower.includes('badal ke') || lower.includes('badal do');

  if (hasReturn) intents.push('RETURN');
  if (hasSwap) intents.push('SWAP');

  // Check 14-inch patta return
  if (
    (lower.includes('14-inch') || lower.includes('14 inch') || lower.includes('14"')) &&
    (lower.includes('patta') || lower.includes('kamani') || lower.includes('jai') || lower.includes('jay'))
  ) {
    if (hasReturn || lower.includes('returned')) {
      returns.push({
        rawAlias: '14-inch JAI patta',
        quantity: 1,
        resolvedSku: 'JAI-LS-14',
        resolvedName: '14-inch JAI Patta',
        unitPrice: 1800,
        total: 1800,
      });
    }
  }

  // Check Tata 2518 Clutch Plate return
  if ((lower.includes('clutch plate') || lower.includes('2518')) && hasReturn) {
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
  const patta16Pattern = /(?:(?:(\d+|ek|do|teen|chaar|paanch)\s+)?(?:16-inch|16\s+inch|16")\s*(?:jai|jay)?\s*(?:patta|kamani)?(?:\s+(\d+|ek|do|teen|chaar|paanch))?)/i;
  const patta16Match = stripped.match(patta16Pattern);

  if (patta16Match && (lower.includes('16-inch') || lower.includes('16 inch') || lower.includes('16"'))) {
    const qtyBefore = patta16Match[1] ? parseHindiOrDigit(patta16Match[1]) : null;
    const qtyAfter = patta16Match[2] ? parseHindiOrDigit(patta16Match[2]) : null;
    const resolvedQty = qtyAfter || qtyBefore || 1;

    sales.push({
      rawAlias: '16-inch JAI patta',
      resolvedQuantity: resolvedQty,
      resolvedSku: 'JAI-LS-16',
      resolvedName: '16-inch JAI Patta',
      unitPrice: 2200,
      total: resolvedQty * 2200,
    });
    if (!intents.includes('SALE')) intents.push('SALE');
  }

  // Self-Correction check for Bosch Filters: e.g. "add 2 Bosch oil filters—nahi wait, 3"
  const correctionRegex = /(\d+|ek|do|teen|chaar|paanch)\s*(?:—|-)?\s*(?:nahi wait|nahi nahi|arre nahi|wait|sorry)\s*[,]?\s*(\d+|ek|do|teen|chaar|paanch)\s*(?:bosch|boss|bosh|bos)?\s*(?:oil\s+filters?|filters?)?/i;
  const correctionMatch = stripped.match(correctionRegex);

  if (correctionMatch) {
    const initialQty = parseHindiOrDigit(correctionMatch[1]) || 2;
    const resolvedQty = parseHindiOrDigit(correctionMatch[2]) || 3;

    sales.push({
      rawAlias: 'Bosch oil filters',
      initialQuantity: initialQty,
      resolvedQuantity: resolvedQty,
      hasCorrection: true,
      correctionMarker: 'nahi wait',
      resolvedSku: 'BSH-OF-09',
      resolvedName: 'Bosch Oil Filter (Standard)',
      unitPrice: 240,
      total: resolvedQty * 240,
    });
    if (!intents.includes('SALE')) intents.push('SALE');
  } else {
    // Check Bosch / Boss / Bosh Oil Filter with Hindi numbers before or after
    // E.g. "aur do boss oil filter" or "boss oil filter do" or "2 bosch filters"
    const bossFilterPattern = /(?:(?:(\d+|ek|do|teen|chaar|paanch)\s+)?(?:bosch|boss|bosh|bos)\s*(?:oil\s+filters?|filters?)(?:\s+(\d+|ek|do|teen|chaar|paanch))?)/i;
    const bossMatch = stripped.match(bossFilterPattern);

    if (bossMatch) {
      const qtyBefore = bossMatch[1] ? parseHindiOrDigit(bossMatch[1]) : null;
      const qtyAfter = bossMatch[2] ? parseHindiOrDigit(bossMatch[2]) : null;
      const resolvedQty = qtyBefore || qtyAfter || 1;

      sales.push({
        rawAlias: 'Bosch oil filter',
        resolvedQuantity: resolvedQty,
        resolvedSku: 'BSH-OF-09',
        resolvedName: 'Bosch Oil Filter (Standard)',
        unitPrice: 240,
        total: resolvedQty * 240,
      });
      if (!intents.includes('SALE')) intents.push('SALE');
    } else if (lower.includes('4 filters') || (lower.includes('filter') && !lower.includes('14-inch') && !hasReturn)) {
      // Ambiguous item query (e.g. "4 filters" without specifying standard or heavy duty)
      const genericQtyMatch = stripped.match(/(\d+|ek|do|teen|chaar|paanch)\s*filters?/i);
      const q = genericQtyMatch ? (parseHindiOrDigit(genericQtyMatch[1]) || 4) : 1;
      sales.push({
        rawAlias: 'filters (unspecified brand)',
        resolvedQuantity: q,
        resolvedSku: undefined, // Triggers 240 vs 420 clarification!
      });
      if (!intents.includes('SALE')) intents.push('SALE');
    }
  }

  // Dayco / Daiko / Dico belts
  const beltMatch = stripped.match(/(?:(?:(\d+|ek|do|teen|chaar|paanch)\s+)?(?:dayco|daiko|dico)\s*(?:belts?|fan\s+belts?|alternator\s+belts?)(?:\s+(\d+|ek|do|teen|chaar|paanch))?)/i);
  if (beltMatch) {
    const qBefore = beltMatch[1] ? parseHindiOrDigit(beltMatch[1]) : null;
    const qAfter = beltMatch[2] ? parseHindiOrDigit(beltMatch[2]) : null;
    const q = qBefore || qAfter || 2;
    sales.push({
      rawAlias: 'Dayco belt',
      resolvedQuantity: q,
      resolvedSku: 'DYC-BLT-4PK',
      resolvedName: 'Dayco Belt',
      unitPrice: 450,
      total: q * 450,
    });
    if (!intents.includes('SALE')) intents.push('SALE');
  }

  // Castrol / Kestrol
  const castrolMatch = stripped.match(/(?:(?:(\d+|ek|do|teen)\s+)?(?:castrol|kestrol|kasto)\s*(?:crb|5l|turbomax|engine\s+oil)?(?:\s+(\d+|ek|do|teen))?)/i);
  if (castrolMatch && (lower.includes('castrol') || lower.includes('kestrol') || lower.includes('kasto'))) {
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

  // 4. Handle Arbitrary Unseen Item: e.g. "₹40 ki dibbi" or "40 ki dibbi lekar gaya"
  if (sales.length === 0 && returns.length === 0) {
    const arbitraryItemPattern = /(?:₹|rs\.?|rupaye\s*)?(\d+)\s*(?:ki|ka|wale|rupaye\s*ki)?\s+([A-Za-z0-9\s-]+?)(?:\s+lekar|\s+de|\s+do|\s+diya|\s+gaya|\s+baki|\s+udhar|\s+rokad|\s+cash|$)/i;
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
  // Patterns: "[amount] diya", "[amount] de diya", "[amount] jama", "[amount] cash", "paid [amount]", "[amount] rokad"
  const cashPattern = /(?:(?:₹|rs\.?)?\s*(\d+)\s*(?:rupaye\s*)?(?:diya|de\s+diya|jama|cash|rokad|paid)|(?:paid|jama|rokad|cash)\s*(?:₹|rs\.?)?\s*(\d+))/i;
  const cashMatch = stripped.match(cashPattern);

  if (cashMatch) {
    const amt = parseInt(cashMatch[1] || cashMatch[2], 10);
    if (amt > 0) {
      payment = {
        type: 'CASH',
        amount: amt,
        slangUsed: lower.includes('diya') ? 'diya' : lower.includes('rokad') ? 'rokad' : lower.includes('jama') ? 'jama' : 'cash',
      };
      intents.push('PAYMENT');
    }
  }

  // 6. Credit / Udhaar Extraction
  // Patterns: "baki udhar hai", "baki udhar", "put the rest on udhaar", "khata", "baki"
  if (
    lower.includes('udhar') || 
    lower.includes('udhaar') || 
    lower.includes('baki') || 
    lower.includes('khata') || 
    lower.includes('credit')
  ) {
    credit = {
      type: 'UDHAAR',
      slangUsed: lower.includes('udhar') ? 'udhar' : lower.includes('baki') ? 'baki' : 'khata',
      isRemainder: lower.includes('rest') || lower.includes('baki') || Boolean(payment) || !payment,
    };
    intents.push('CREDIT');
  }

  // Zero-value guard check
  const isZeroValue = 
    returns.length === 0 && 
    sales.length === 0 && 
    (!payment || payment.amount === 0);

  return {
    rawTranscript: clean,
    cleanedTranscript: stripped,
    customerQuery: customerQuery || 'Counter Customer',
    intents,
    returns,
    sales,
    payment,
    credit,
    confidence: isZeroValue ? 0.2 : 0.98,
    modelUsed: 'SMART_LOCAL_HINGLISH',
    isZeroValue,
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
  else if (lower.includes('suresh')) preview.party = 'Suresh';
  else if (lower.includes('manoj')) preview.party = 'Manoj';
  else if (lower.includes('shri hari')) preview.party = 'Shri Hari';
  else if (lower.includes('ramesh')) preview.party = 'Ramesh Motors';
  else if (lower.includes('gupta')) preview.party = 'Gupta Ji Transport';
  else if (lower.includes('sharma')) preview.party = 'Sharma Garage';

  // 2. Items
  if (lower.includes('14-inch') || lower.includes('14 inch')) {
    preview.items.push({ name: '14" JAI Patta', qty: 1, price: 1800 });
  }
  if (lower.includes('16-inch') || lower.includes('16 inch')) {
    preview.items.push({ name: '16" JAI Patta', qty: 1, price: 2200 });
  }
  if (lower.includes('bosch') || lower.includes('boss') || lower.includes('bosh') || lower.includes('filter')) {
    const qty = lower.includes('3') ? 3 : lower.includes('2') || lower.includes('do') ? 2 : lower.includes('4') ? 4 : 1;
    preview.items.push({ name: 'Bosch Filter', qty, price: 240 });
  }
  if (lower.includes('belt') || lower.includes('dayco') || lower.includes('daiko')) {
    preview.items.push({ name: 'Dayco Belt', qty: 2, price: 450 });
  }
  if (lower.includes('dibbi')) {
    preview.items.push({ name: 'Dibbi', qty: 1, price: 40 });
  }

  // 3. Cash
  const cashM = clean.match(/(?:paid|jama|rokad|diya)\s*(?:₹|rs\.?)?\s*(\d+)/i) || 
                clean.match(/(\d+)\s*(?:cash|rokad|jama|diya)/i);
  if (cashM) {
    preview.cashPaid = parseInt(cashM[1], 10);
  }

  // 4. Udhaar
  if (lower.includes('udhar') || lower.includes('udhaar') || lower.includes('baki') || lower.includes('khata')) {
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
  
  const entityRegex = /\b(Manoj|Shri Hari|Suresh Auto|Suresh Kumar|Suresh|Ramesh Motors|Gupta Ji Transport|Sharma Garage|14-inch JAI patta|16-inch JAI patta|16-inch Jay Patta|16-inch|14-inch|Bosch oil filters?|boss oil filter|bosh filter|Dayco belts?|daiko belt|Castrol CRB|Tata 2518|dibbi|\d+\s*cash|\d+\s*rokad|\d+\s*jama|\d+\s*diya|paid\s*\d+|udhaar|udhar|baki|khata)\b/gi;
  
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
