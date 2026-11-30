import { AppState, InventorySKU, PartyAccount, StreamTransaction, ReviewQueueItem } from '../types';

export const INITIAL_INVENTORY: InventorySKU[] = [
  { id: 'jai-14', code: 'JAI-LS-14', name: '14-inch JAI Patta', hi: '14-इंच जेएआई कमानी पत्ता', category: 'Leaf Springs', rate: 1800, stock: 8, max: 16 },
  { id: 'jai-16', code: 'JAI-LS-16', name: '16-inch JAI Patta', hi: '16-इंच जेएआई कमानी पत्ता', category: 'Leaf Springs', rate: 2200, stock: 6, max: 16 },
  { id: 'bosch-std', code: 'BSH-OF-240', name: 'Bosch Oil Filter (Std)', hi: 'बॉश ऑयल फ़िल्टर (स्टैंडर्ड)', category: 'Filters & Belts', rate: 240, stock: 6, max: 15 },
  { id: 'bosch-hd', code: 'BSH-OF-420', name: 'Bosch Oil Filter (HD)', hi: 'बॉश हेवी ड्यूटी फ़िल्टर', category: 'Filters & Belts', rate: 420, stock: 9, max: 15 },
  { id: 'dayco-belt', code: 'DYC-FB-450', name: 'Dayco Fan Belt', hi: 'डेको फैन बेल्ट', category: 'Filters & Belts', rate: 450, stock: 10, max: 16 },
  { id: 'skf-bearing', code: 'SKF-WB-322', name: 'SKF Wheel Bearing 32216', hi: 'एसकेएफ व्हील बेयरिंग', category: 'Bearings', rate: 890, stock: 3, max: 12 },
  { id: 'tata-clutch', code: 'TT-CP-2518', name: 'Tata 2518 Clutch Plate', hi: 'टाटा 2518 क्लच प्लेट', category: 'Clutch & Transmission', rate: 3800, stock: 0, max: 8 },
];

export const INITIAL_PARTIES: PartyAccount[] = [
  { id: 'suresh-auto', name: 'Suresh Auto', balance: 14200, limit: 15000, overdueDays: 42, phone: '+91 98230 44102', type: 'GARAGE' },
  { id: 'ramesh-motors', name: 'Ramesh Motors', balance: 4800, limit: 20000, overdueDays: 12, phone: '+91 97110 33921', type: 'FLEET' },
  { id: 'suresh-kumar', name: 'Suresh Kumar', balance: 0, limit: 5000, overdueDays: 0, phone: '+91 94150 88219', type: 'INDIVIDUAL' },
  { id: 'balaji-transport', name: 'Balaji Transport', balance: 11500, limit: 25000, overdueDays: 0, phone: '+91 98390 12844', type: 'FLEET' },
  { id: 'kisan-tractor', name: 'Kisan Tractor Works', balance: 12200, limit: 15000, overdueDays: 18, phone: '+91 94520 66710', type: 'GARAGE' },
];

export const INITIAL_STREAM: StreamTransaction[] = [
  {
    id: 'TXN-402',
    party: 'Ramesh Motors',
    time: '11:48 AM',
    summary: '2× Dayco Fan Belt',
    cashDelta: 900,
    udhaarDelta: 0,
    lines: [
      { label: '2 × Dayco Fan Belt (@ ₹450)', value: '+₹900' },
      { label: 'Cash received', value: '₹900', tone: 'emerald' },
    ],
    totalLabel: 'Settled in Cash',
    totalValue: '₹900',
    totalTone: 'emerald',
    transcript: 'Ramesh Motors ko do Dayco fan belt diya, poora 900 cash jama.',
    json: { party: 'Ramesh Motors', actions: [{ type: 'SALE', sku: 'DYC-FB-450', qty: 2 }], cash_paid: 900, udhaar_delta: 0 },
  },
  {
    id: 'TXN-401',
    party: 'Balaji Transport',
    time: '10:35 AM',
    summary: '1× SKF Wheel Bearing 32216 · 1× Bosch Oil Filter (HD)',
    cashDelta: 500,
    udhaarDelta: 810,
    lines: [
      { label: '1 × SKF Wheel Bearing 32216', value: '+₹890' },
      { label: '1 × Bosch Oil Filter (HD)', value: '+₹420' },
      { label: 'Cash paid', value: '-₹500', tone: 'emerald' },
    ],
    totalLabel: 'Net Udhaar',
    totalValue: '+₹810',
    totalTone: 'amber',
    transcript: 'Balaji Transport ek SKF wheel bearing aur ek heavy Bosch filter le gaya, 500 diya baki udhaar.',
    json: { party: 'Balaji Transport', actions: [{ type: 'SALE', sku: 'SKF-WB-322', qty: 1 }, { type: 'SALE', sku: 'BSH-OF-420', qty: 1 }], cash_paid: 500, udhaar_delta: 810 },
  },
  {
    id: 'TXN-400',
    party: 'Kisan Tractor Works',
    time: '09:14 AM',
    summary: '1× 14-inch JAI Patta',
    cashDelta: 0,
    udhaarDelta: 1800,
    lines: [
      { label: '1 × 14-inch JAI Patta', value: '+₹1,800' },
    ],
    totalLabel: 'Net Udhaar',
    totalValue: '+₹1,800',
    totalTone: 'amber',
    transcript: 'Kisan Tractor ko ek 14 inch JAI patta udhaar par bheja.',
    json: { party: 'Kisan Tractor Works', actions: [{ type: 'SALE', sku: 'JAI-LS-14', qty: 1 }], cash_paid: 0, udhaar_delta: 1800 },
  },
];

export const INITIAL_REVIEWS: ReviewQueueItem[] = [
  {
    id: 'REV-21',
    time: '12:04 PM',
    reason: 'Variant unclear (₹240 vs ₹420)',
    quoteHtml: 'Ramesh Motors ke ladke ne <span class="uncertain-mark">2 Bosch filter</span> liye, baki udhaar mein likh dena.',
    rawTranscript: 'Ramesh Motors ke ladke ne 2 Bosch filter liye, baki udhaar mein likh dena.',
    partyId: 'ramesh-motors',
    partyName: 'Ramesh Motors',
    skuId: 'bosch-std',
    skuName: 'Bosch Oil Filter (Std)',
    qty: 2,
    rate: 240,
    cashPaid: 0,
  },
  {
    id: 'REV-20',
    time: '10:52 AM',
    reason: 'Unanswered 5s confirmation',
    quoteHtml: 'Balaji Transport ko <span class="uncertain-mark">1 Dayco belt</span> aur kuch loose washer diya, <span class="uncertain-mark">udhaar</span>.',
    rawTranscript: 'Balaji Transport ko 1 Dayco belt aur kuch loose washer diya, udhaar.',
    partyId: 'balaji-transport',
    partyName: 'Balaji Transport',
    skuId: 'dayco-belt',
    skuName: 'Dayco Fan Belt',
    qty: 1,
    rate: 450,
    cashPaid: 0,
  },
];

export function getInitialAppState(): AppState {
  return {
    cash: 1400,
    udhaar: 42700,
    cashCount: 2,
    inventory: JSON.parse(JSON.stringify(INITIAL_INVENTORY)),
    parties: JSON.parse(JSON.stringify(INITIAL_PARTIES)),
    stream: JSON.parse(JSON.stringify(INITIAL_STREAM)),
    reviews: JSON.parse(JSON.stringify(INITIAL_REVIEWS)),
  };
}
