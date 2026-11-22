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
  type: 'text' | 'party' | 'return' | 'sale' | 'correction' | 'cash' | 'udhaar';
  strikethrough?: boolean;
  highlightText?: string;
  badgeLabel?: string;
}

// Strict JSON extraction engine (acting as simulated zero-arithmetic LLM extractor + deterministic trade mapper)
export function extractStructuredCommand(
  rawTranscript: string,
  stockInventory: StockItem[]
): StrictParsedCommand {
  const clean = rawTranscript.trim();
  const lower = clean.toLowerCase();

  const intents: IntentType[] = [];
  const returns: ExtractedReturnItem[] = [];
  const sales: ExtractedSaleItem[] = [];
  let payment: ExtractedPayment | undefined;
  let credit: ExtractedCredit | undefined;
  let customerQuery = '';

  // 1. Customer Name Extraction
  // Look for known party markers or customer names in trade speech
  if (lower.includes('suresh auto')) {
    customerQuery = 'Suresh Auto';
  } else if (lower.includes('suresh kumar')) {
    customerQuery = 'Suresh Kumar';
  } else if (lower.includes('suresh')) {
    customerQuery = 'Suresh';
  } else if (lower.includes('ramesh motors') || lower.includes('ramesh')) {
    customerQuery = 'Ramesh Motors';
  } else if (lower.includes('gupta ji transport') || lower.includes('gupta ji') || lower.includes('gupta')) {
    customerQuery = 'Gupta Ji Transport';
  } else if (lower.includes('sharma garage') || lower.includes('sharma')) {
    customerQuery = 'Sharma Garage';
  }

  // 2. Return & Swap Extraction
  // Patterns like: "returned the 14-inch JAI patta", "swap with 16-inch", "fit nahi hua"
  const hasReturn = 
    lower.includes('return') || 
    lower.includes('wapas') || 
    lower.includes('fit nahi hua') || 
    lower.includes('badal');

  const hasSwap = lower.includes('swap') || lower.includes('badal ke') || lower.includes('badal do');

  if (hasReturn) {
    intents.push('RETURN');
  }
  if (hasSwap) {
    intents.push('SWAP');
  }

  // Check 14-inch patta return
  if (lower.includes('14-inch') || lower.includes('14 inch') || lower.includes('14"')) {
    if (lower.includes('patta') || lower.includes('kamani') || lower.includes('jai')) {
      if (hasReturn || lower.includes('returned')) {
        returns.push({
          rawAlias: '14-inch JAI patta',
          quantity: 1,
          resolvedSku: 'JAI-LS-14',
          unitPrice: 1800,
          total: 1800,
        });
      }
    }
  }

  // Check Tata 2518 Clutch Plate return
  if (lower.includes('clutch plate') || lower.includes('2518')) {
    if (hasReturn) {
      returns.push({
        rawAlias: 'Tata 2518 clutch plate',
        quantity: 1,
        resolvedSku: 'TT-CP-2518',
        unitPrice: 3800,
        total: 3800,
      });
    }
  }

  // 3. Sales & Swapped-in Items
  // Check 16-inch swap or purchase
  if (lower.includes('16-inch') || lower.includes('16 inch') || lower.includes('16"')) {
    sales.push({
      rawAlias: '16-inch JAI patta',
      resolvedQuantity: 1,
      resolvedSku: 'JAI-LS-16',
      unitPrice: 2200,
      total: 2200,
    });
    if (!intents.includes('SALE')) intents.push('SALE');
  }

  // 4. Mid-Sentence Self-Corrections ("add 2 Bosch oil filters—nahi wait, 3")
  // Regex to catch self-corrections like "2-nahi wait, 3" or "2 nahi wait 3" or "2 arre nahi 3"
  const correctionRegex = /(\d+)\s*(?:—|-)?\s*(?:nahi wait|nahi nahi|arre nahi|wait|sorry)\s*[,]?\s*(\d+)\s*(?:bosch\s+oil\s+filters?|oil\s+filters?|filters?|belts?|patta)?/i;
  const correctionMatch = clean.match(correctionRegex);

  if (correctionMatch) {
    const initialQty = parseInt(correctionMatch[1], 10);
    const resolvedQty = parseInt(correctionMatch[2], 10);

    sales.push({
      rawAlias: 'Bosch oil filters',
      initialQuantity: initialQty,
      resolvedQuantity: resolvedQty,
      hasCorrection: true,
      correctionMarker: 'nahi wait',
      resolvedSku: 'BSH-OF-09',
      unitPrice: 240,
      total: resolvedQty * 240,
    });
    if (!intents.includes('SALE')) intents.push('SALE');
  } else {
    // Normal item match for Bosch filters without correction
    const normalFilterMatch = clean.match(/(\d+)\s*(?:bosch\s+oil\s+filters?|bosch\s+filters?)/i);
    if (normalFilterMatch) {
      const q = parseInt(normalFilterMatch[1], 10);
      sales.push({
        rawAlias: 'Bosch oil filters',
        resolvedQuantity: q,
        resolvedSku: 'BSH-OF-09',
        unitPrice: 240,
        total: q * 240,
      });
      if (!intents.includes('SALE')) intents.push('SALE');
    } else if (lower.includes('4 filters') || (lower.includes('filter') && !lower.includes('14-inch') && !hasReturn)) {
      // Ambiguous item trigger: e.g. "4 filters" without specifying brand
      const genericQtyMatch = clean.match(/(\d+)\s*filters?/i);
      const q = genericQtyMatch ? parseInt(genericQtyMatch[1], 10) : 1;
      sales.push({
        rawAlias: 'filters (unspecified brand)',
        resolvedQuantity: q,
        resolvedSku: undefined, // Requires clarification!
      });
      if (!intents.includes('SALE')) intents.push('SALE');
    }
  }

  // Dayco belts
  const beltMatch = clean.match(/(\d+)\s*(?:dayco\s+belts?|belts?|fan\s+belts?)/i);
  if (beltMatch) {
    const q = parseInt(beltMatch[1], 10);
    sales.push({
      rawAlias: 'Dayco belt',
      resolvedQuantity: q,
      resolvedSku: 'DYC-BLT-4PK',
      unitPrice: 450,
      total: q * 450,
    });
    if (!intents.includes('SALE')) intents.push('SALE');
  }

  // Castrol 5L
  const castrolMatch = clean.match(/(\d+)\s*(?:castrol\s+5l|castrol|engine\s+oil)/i);
  if (castrolMatch) {
    const q = parseInt(castrolMatch[1], 10);
    sales.push({
      rawAlias: 'Castrol CRB 5L',
      resolvedQuantity: q,
      resolvedSku: 'CAS-CRB-5L',
      unitPrice: 1650,
      total: q * 1650,
    });
    if (!intents.includes('SALE')) intents.push('SALE');
  }

  // 5. Payment Extraction
  // "he paid 500 cash", "paid 2550 rokad full jama", "paid 500 jama"
  const cashMatch = clean.match(/(?:paid|jama|rokad)\s*(?:₹|rs\.?)?\s*(\d+)/i) || 
                    clean.match(/(\d+)\s*(?:cash|rokad|jama)/i);
  if (cashMatch) {
    const amt = parseInt(cashMatch[1], 10);
    payment = {
      type: 'CASH',
      amount: amt,
      slangUsed: lower.includes('rokad') ? 'rokad' : lower.includes('jama') ? 'jama' : 'cash',
    };
    intents.push('PAYMENT');
  }

  // 6. Credit / Udhaar Extraction
  // "put the rest on udhaar", "baki udhaar", "khata"
  if (
    lower.includes('udhaar') || 
    lower.includes('baki') || 
    lower.includes('khata') || 
    lower.includes('credit')
  ) {
    credit = {
      type: 'UDHAAR',
      slangUsed: lower.includes('udhaar') ? 'udhaar' : lower.includes('baki') ? 'baki' : 'khata',
      isRemainder: lower.includes('rest') || lower.includes('baki') || Boolean(payment),
    };
    intents.push('CREDIT');
  }

  return {
    rawTranscript: clean,
    cleanedTranscript: clean,
    customerQuery,
    intents,
    returns,
    sales,
    payment,
    credit,
    confidence: 0.98,
  };
}

// Generate real-time visual tokens with strikethrough for the floating command pill
export function generateVisualTokens(rawText: string): VisualToken[] {
  if (!rawText.trim()) return [];

  const tokens: VisualToken[] = [];
  
  // Highlighting "Arre,"
  // "Suresh" -> Party
  // "returned the 14-inch JAI patta" -> Return
  // "swap with 16-inch" -> Swap
  // "2—nahi wait, 3" -> Correction with strikethrough!
  // "500 cash" -> Cash Emerald
  // "rest on udhaar" -> Udhaar Amber

  // Check for the self-correction phrase: "2—nahi wait, 3" or similar
  const correctionPattern = /(\d+)\s*[-—–]?\s*(?:nahi wait|nahi nahi|arre nahi|wait|sorry)\s*[,]?\s*(\d+)/i;
  const match = rawText.match(correctionPattern);

  if (match) {
    const fullMatch = match[0];
    const initialNum = match[1];
    const finalNum = match[2];
    const matchIndex = rawText.indexOf(fullMatch);

    const prefix = rawText.substring(0, matchIndex);
    const suffix = rawText.substring(matchIndex + fullMatch.length);

    tokens.push({ text: prefix, type: 'text' });
    tokens.push({
      text: `${initialNum} `,
      type: 'correction',
      strikethrough: true,
      badgeLabel: 'SELF-CORRECTION'
    });
    tokens.push({
      text: `${finalNum} (resolved)`,
      type: 'sale',
      highlightText: finalNum
    });
    tokens.push({ text: suffix, type: 'text' });
  } else {
    tokens.push({ text: rawText, type: 'text' });
  }

  return tokens;
}
