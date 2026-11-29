export type IntentType = 'RETURN' | 'SWAP' | 'SALE' | 'PAYMENT' | 'CREDIT';

export type StudioView = 'desktop' | 'mobile';
export type ScreenType = 'counter' | 'inventory' | 'parties' | 'review';
export type MobileTab = 'counter' | 'stock' | 'parties' | 'review';
export type LiveStep = 'idle' | 'dictating' | 'disambiguate' | 'pushback' | 'commit';
export type Phone2VoiceState = 'listening' | 'disambiguate' | 'warning';
export type OrbPalette = 'cool' | 'amber' | 'emerald';

export type VoiceState = 
  | 'IDLE'
  | 'LISTENING'
  | 'PARSING'
  | 'DISAMBIGUATING_PARTY'
  | 'DISAMBIGUATING_ITEM'
  | 'AWAITING_APPROVAL'
  | 'COMMITTING'
  | 'REVIEW_PARKED';

export interface InventorySKU {
  id: string;
  code: string;
  sku?: string;
  name: string;
  hi: string;
  hindiName?: string;
  category: string;
  rate: number;
  price?: number;
  stock: number;
  quantity?: number;
  max: number;
  minThreshold?: number;
  aliases?: string[];
  isJustInTime?: boolean;
}

export interface PartyAccount {
  id: string;
  name: string;
  balance: number;
  overdue?: number;
  limit: number;
  creditLimit?: number;
  overdueDays: number;
  phone?: string;
  location?: string;
  type?: 'GARAGE' | 'FLEET' | 'INDIVIDUAL';
  isHighRisk?: boolean;
  isJustInTime?: boolean;
}

export type Party = PartyAccount;
export type StockItem = InventorySKU;

export interface StreamReceiptLine {
  label: string;
  value: string;
  tone?: 'emerald' | 'amber' | 'primary';
}

export interface StreamTransaction {
  id: string;
  party: string;
  time: string;
  summary: string;
  cashDelta: number;
  udhaarDelta: number;
  fresh?: boolean;
  lines: StreamReceiptLine[];
  totalLabel: string;
  totalValue: string;
  totalTone: 'emerald' | 'amber';
  transcript: string;
  json: Record<string, any>;
}

export interface ReviewQueueItem {
  id: string;
  time: string;
  reason: string;
  quoteHtml: string;
  rawTranscript: string;
  partyId: string;
  partyName: string;
  skuId: string;
  skuName: string;
  qty: number;
  rate: number;
  cashPaid: number;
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

export interface AmbiguousItemDisambiguation {
  rawAlias: string;
  quantity: number;
  candidates: InventorySKU[];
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
  ambiguousItem?: AmbiguousItemDisambiguation;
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
  swapCredit: number;
  swapCharge: number;
  swapDelta: number;
  additionalSalesTotal: number;
  grossPayable: number;
  cashPaid: number;
  netUdhaar: number;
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
    change: number;
    newQty: number;
  }[];
  partyUdhaarBefore: number;
  partyUdhaarAfter: number;
  cashLogged: number;
  status: 'COMMITTED' | 'UNDONE';
  undoneAt?: string;
}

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

export interface LiveEntitiesPreview {
  party?: string;
  items: { name: string; qty: number; price?: number }[];
  cashPaid?: number;
  hasUdhaar?: boolean;
}

export interface AppState {
  cash: number;
  udhaar: number;
  cashCount: number;
  inventory: InventorySKU[];
  parties: PartyAccount[];
  stream: StreamTransaction[];
  reviews: ReviewQueueItem[];
}
