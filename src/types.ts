export type IntentType = 'RETURN' | 'SWAP' | 'SALE' | 'PAYMENT' | 'CREDIT';

export interface Party {
  id: string;
  name: string;
  type: 'GARAGE' | 'FLEET' | 'INDIVIDUAL';
  phone?: string;
  overdue: number;
  creditLimit: number;
  location?: string;
  isHighRisk?: boolean;
  isJustInTime?: boolean;
}

export interface StockItem {
  sku: string;
  name: string;
  hindiName?: string;
  category: string;
  price: number;
  quantity: number;
  minThreshold: number;
  aliases: string[];
  isJustInTime?: boolean;
}

export interface ExtractedReturnItem {
  rawAlias: string;
  quantity: number;
  resolvedSku?: string;
  resolvedName?: string;
  unitPrice?: number;
  total?: number;
}

export interface ExtractedSaleItem {
  rawAlias: string;
  initialQuantity?: number;
  resolvedQuantity: number;
  hasCorrection?: boolean;
  correctionMarker?: string;
  resolvedSku?: string;
  resolvedName?: string;
  unitPrice?: number;
  total?: number;
  isJustInTime?: boolean;
}

export interface ExtractedPayment {
  type: 'CASH' | 'UDHAAR' | 'UPI';
  amount: number;
  slangUsed: string;
}

export interface ExtractedCredit {
  type: 'UDHAAR';
  slangUsed: string;
  isRemainder: boolean;
}

export interface StrictParsedCommand {
  rawTranscript: string;
  cleanedTranscript: string;
  customerQuery: string;
  intents: IntentType[];
  returns: ExtractedReturnItem[];
  sales: ExtractedSaleItem[];
  payment?: ExtractedPayment;
  credit?: ExtractedCredit;
  confidence: number;
  modelUsed: 'GROQ_LLAMA_3.3_70B' | 'SMART_LOCAL_HINGLISH';
  isZeroValue?: boolean;
  justInTimeParty?: {
    name: string;
    isNew: boolean;
  };
  justInTimeItem?: {
    name: string;
    price: number;
    qty: number;
    isNew: boolean;
  };
}

export interface ItemizedCalculationLine {
  label: string;
  amount: number;
  type: 'swap' | 'sale' | 'return' | 'cash' | 'net';
  formattedString: string;
}

export interface MathBreakdown {
  swapCredit: number; // e.g. -₹1,800
  swapCharge: number; // e.g. +₹2,200
  swapDelta: number;  // e.g. +₹400
  additionalSalesTotal: number; // e.g. 3 * 240 = 720
  grossPayable: number; // 400 + 720 = 1120
  cashPaid: number; // -500
  netUdhaar: number; // +620
  itemizedLines: ItemizedCalculationLine[];
}

export interface TransactionRecord {
  id: string;
  timestamp: string;
  partyId: string;
  partyName: string;
  rawTranscript: string;
  parsedCommand: StrictParsedCommand;
  math: MathBreakdown;
  stockChanges: {
    sku: string;
    name: string;
    change: number; // positive for returned (+1), negative for sold (-1, -3)
    newQty: number;
  }[];
  partyUdhaarBefore: number;
  partyUdhaarAfter: number;
  cashLogged: number;
  status: 'COMMITTED' | 'UNDONE';
  undoneAt?: string;
}

export type VoiceState = 
  | 'IDLE'
  | 'LISTENING'            // Foot pedal active / orb pulsing Cyan
  | 'PARSING'              // LLM strict extraction (Groq / Smart Local)
  | 'DISAMBIGUATING_PARTY'  // "Suresh Auto or Suresh Kumar?"
  | 'DISAMBIGUATING_ITEM'   // "240 or 420 for Bosch filter?"
  | 'AWAITING_APPROVAL'     // "Heads up, Suresh Auto has ₹14,200 overdue. Still approve ₹620?"
  | 'COMMITTING'           // 600ms cascade
  | 'REVIEW_PARKED';       // Parked to Needs Review drawer

export interface PendingAmbiguity {
  type: 'PARTY' | 'ITEM' | 'CREDIT_WARNING';
  question: string;
  options?: { label: string; value: string; detail?: string }[];
  contextData: any;
  timeoutSeconds: number;
  secondsRemaining: number;
}

export interface NeedsReviewItem {
  id: string;
  timestamp: string;
  rawTranscript: string;
  reason: 'ZERO_VALUE_OR_UNRESOLVED' | 'IGNORED_DISAMBIGUATION' | 'IGNORED_CREDIT_PUSHBACK' | 'UNRESOLVED_ALIAS';
  partialData: any;
}
