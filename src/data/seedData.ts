import { Party, StockItem } from '../types';

export const INITIAL_PARTIES: Party[] = [
  {
    id: 'pty-suresh-auto',
    name: 'Suresh Auto',
    type: 'GARAGE',
    phone: '+91 98230 44102',
    overdue: 14200,
    creditLimit: 15000,
    location: 'Transport Nagar, Bay 4',
    isHighRisk: true,
  },
  {
    id: 'pty-suresh-kumar',
    name: 'Suresh Kumar',
    type: 'INDIVIDUAL',
    phone: '+91 94150 88219',
    overdue: 0,
    creditLimit: 5000,
    location: 'Bypass Road (Tata Ace Owner)',
    isHighRisk: false,
  },
  {
    id: 'pty-ramesh-motors',
    name: 'Ramesh Motors',
    type: 'FLEET',
    phone: '+91 97110 33921',
    overdue: 4800,
    creditLimit: 20000,
    location: 'Industrial Area Phase 2',
    isHighRisk: false,
  },
  {
    id: 'pty-gupta-transport',
    name: 'Gupta Ji Transport',
    type: 'FLEET',
    phone: '+91 98390 12844',
    overdue: 22500,
    creditLimit: 20000,
    location: 'GT Road Truck Union',
    isHighRisk: true,
  },
  {
    id: 'pty-sharma-garage',
    name: 'Sharma Garage',
    type: 'GARAGE',
    phone: '+91 94520 66710',
    overdue: 1200,
    creditLimit: 10000,
    location: 'Old Bus Stand Counter',
    isHighRisk: false,
  },
];

export const INITIAL_STOCK: StockItem[] = [
  {
    sku: 'JAI-LS-14',
    name: '14-inch JAI Patta',
    hindiName: '14-इंच जेएआई कमानी पत्ता',
    category: 'Suspension / Leaf Spring',
    price: 1800,
    quantity: 8,
    minThreshold: 5,
    aliases: [
      '14-inch jai patta',
      '14 inch jai patta',
      '14-inch patta',
      '14 inch patta',
      'chhoti kamani',
      '14 patta',
      'patta 14',
      'jai patta 14'
    ],
  },
  {
    sku: 'JAI-LS-16',
    name: '16-inch JAI Patta',
    hindiName: '16-इंच जेएआई कमानी पत्ता',
    category: 'Suspension / Leaf Spring',
    price: 2200,
    quantity: 6,
    minThreshold: 5,
    aliases: [
      '16-inch jai patta',
      '16 inch jai patta',
      '16-inch patta',
      '16 inch patta',
      'badi kamani',
      '16 patta',
      'patta 16',
      'jai patta 16'
    ],
  },
  {
    sku: 'BSH-OF-09',
    name: 'Bosch Oil Filter',
    hindiName: 'बॉश ऑयल फिल्टर',
    category: 'Lubrication / Filters',
    price: 240,
    quantity: 6,
    minThreshold: 5,
    aliases: [
      'bosch oil filter',
      'bosch oil filters',
      'bosch filter',
      'oil filter',
      'tel filter',
      'mobil filter',
      'filter'
    ],
  },
  {
    sku: 'DYC-BLT-4PK',
    name: 'Dayco Belt',
    hindiName: 'डेयको फैन बेल्ट',
    category: 'Transmission / Belts',
    price: 450,
    quantity: 10,
    minThreshold: 5,
    aliases: [
      'dayco belt',
      'dayco belts',
      'fan belt',
      'alternator belt',
      'belt',
      'pattah'
    ],
  },
  {
    sku: 'TT-CP-2518',
    name: 'Tata 2518 Clutch Plate',
    hindiName: 'टाटा 2518 क्लच प्लेट',
    category: 'Clutch & Transmission',
    price: 3800,
    quantity: 4, // Starts below 5 -> Low Stock Alert
    minThreshold: 5,
    aliases: [
      'tata 2518 clutch plate',
      'tata clutch plate',
      '2518 clutch plate',
      'clutch plate',
      'clutch'
    ],
  },
  {
    sku: 'CAS-CRB-5L',
    name: 'Castrol CRB Turbomax 15W40 (5L)',
    hindiName: 'कैस्ट्रोल इंजन ऑयल 5 लीटर',
    category: 'Lubricants & Fluids',
    price: 1650,
    quantity: 12,
    minThreshold: 5,
    aliases: [
      'castrol crb',
      'castrol 5l',
      'engine oil 5l',
      'turbomax',
      'castrol oil',
      'mobil can'
    ],
  },
];

export const TRADE_SLANG_DICTIONARY: Record<string, string> = {
  // Returns & Swaps
  'wapas': 'Return / Exchange',
  'wapas kiya': 'Customer returned item',
  'returned': 'Return to inventory',
  'fit nahi hua': 'Misfit / Returned item',
  'ulta ho gaya': 'Incorrect size return',
  'swap': 'Exchange item with delta adjustment',
  'badal do': 'Swap / Replace item',
  'badla': 'Exchanged item',

  // Payments & Credit
  'jama': 'Cash received / credited',
  'rokad': 'Hard cash payment',
  'paid': 'Amount settled in cash/UPI',
  'baki': 'Outstanding credit balance',
  'udhaar': 'Accounts receivable / On credit',
  'khata': 'Store ledger account',
  'likh lo': 'Write to credit balance',

  // Self-corrections
  'nahi wait': 'Mid-sentence speech correction',
  'arre nahi': 'Correction marker',
  'sorry 3': 'Direct number correction',
  'cut karo': 'Cancel previous phrase token',

  // Parts slang
  'patta': 'JAI Leaf Spring (Truck Kamani)',
  'kamani': 'Leaf Spring assembly',
  'tel filter': 'Oil filter',
  'fan belt': 'Automotive transmission belt',
};

export const DEMO_SCENARIOS = [
  {
    id: 'primary-spec',
    title: 'Spec Single-Breath Swap & Udhaar',
    tag: 'Core Prompt Flow',
    description: 'Suresh swap 14" to 16" patta + 2 -> 3 Bosch filters + ₹500 cash + rest udhaar',
    spokenText: 'Arre, Suresh returned the 14-inch JAI patta, swap with 16-inch, add 2 Bosch oil filters—nahi wait, 3—he paid 500 cash, put the rest on udhaar.',
    accent: 'Hinglish Fast Voice',
  },
  {
    id: 'quick-cash',
    title: 'Quick Cash Sale (Ramesh Motors)',
    tag: 'Instant Cash Flow',
    description: 'Ramesh Motors took 2 Dayco belts and 1 Castrol 5L, paid 2550 rokad full jama',
    spokenText: 'Ramesh Motors took 2 Dayco belts and 1 Castrol 5L, paid 2550 rokad full jama.',
    accent: 'High Speed Trade Slang',
  },
  {
    id: 'ambiguous-party',
    title: 'Identity Disambiguation Trigger',
    tag: 'Two Sureshes',
    description: 'Suresh took 2 Dayco belts on udhaar -> triggers "Suresh Auto or Suresh Kumar?"',
    spokenText: 'Suresh took 2 Dayco belts on credit, jama zero baki udhaar.',
    accent: 'Prompt Disambiguation Test',
  },
  {
    id: 'ambiguous-item',
    title: 'Ambiguous Part Query',
    tag: 'Clarification Trigger',
    description: 'Gupta Ji wants 4 filters -> System asks: "240 or 420 for Bosch filter?"',
    spokenText: 'Gupta Ji Transport wants 4 filters, paid 500 cash, baki udhaar.',
    accent: 'Part Disambiguation Test',
  },
  {
    id: 'misfit-return',
    title: 'Heavy Truck Misfit Return',
    tag: 'High Value Return',
    description: 'Sharma Garage returned Tata 2518 clutch plate fit nahi hua, swap with 2 Dayco belts',
    spokenText: 'Sharma Garage returned Tata 2518 clutch plate fit nahi hua, swap with 2 Dayco belts, baki khate mein credit kar do.',
    accent: 'Return & Credit Flow',
  },
];
