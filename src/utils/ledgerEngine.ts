import {
  StrictParsedCommand,
  MathBreakdown,
  StockItem,
  Party,
  TransactionRecord
} from '../types';

export function computeDeterministicMath(
  command: StrictParsedCommand,
  stockInventory: StockItem[]
): MathBreakdown {
  let swapCredit = 0;
  let swapCharge = 0;
  let additionalSalesTotal = 0;

  // 1. Calculate return credit
  for (const ret of command.returns) {
    const item = stockInventory.find(s => s.sku === ret.resolvedSku);
    const unitPrice = ret.unitPrice || item?.price || 0;
    const total = ret.quantity * unitPrice;
    swapCredit += total;
  }

  // 2. Identify swapped item vs additional sales
  // If there's a return and a corresponding replacement in the same family (e.g. 14" patta -> 16" patta)
  const isSwap = command.intents.includes('SWAP') || (command.returns.length > 0 && command.sales.length > 0);

  if (isSwap && command.sales.length > 0) {
    // First sale item is treated as the swap replacement
    const swappedSale = command.sales[0];
    const item = stockInventory.find(s => s.sku === swappedSale.resolvedSku);
    const unitPrice = swappedSale.unitPrice || item?.price || 0;
    swapCharge = swappedSale.resolvedQuantity * unitPrice;

    // Remaining sales are additional items
    for (let i = 1; i < command.sales.length; i++) {
      const sale = command.sales[i];
      const sItem = stockInventory.find(s => s.sku === sale.resolvedSku);
      const sPrice = sale.unitPrice || sItem?.price || 0;
      additionalSalesTotal += sale.resolvedQuantity * sPrice;
    }
  } else {
    // Regular sales without swap
    for (const sale of command.sales) {
      const sItem = stockInventory.find(s => s.sku === sale.resolvedSku);
      const sPrice = sale.unitPrice || sItem?.price || 0;
      additionalSalesTotal += sale.resolvedQuantity * sPrice;
    }
  }

  const swapDelta = swapCharge - swapCredit;
  const grossPayable = swapDelta + additionalSalesTotal;
  const cashPaid = command.payment ? command.payment.amount : 0;
  const netUdhaar = grossPayable - cashPaid;

  return {
    swapCredit,
    swapCharge,
    swapDelta,
    additionalSalesTotal,
    grossPayable,
    cashPaid,
    netUdhaar,
  };
}

export function createTransactionRecord(
  party: Party,
  command: StrictParsedCommand,
  math: MathBreakdown,
  currentStock: StockItem[]
): TransactionRecord {
  const stockChanges: {
    sku: string;
    name: string;
    change: number;
    newQty: number;
  }[] = [];

  // 1. Return adds to stock (+1)
  for (const ret of command.returns) {
    const item = currentStock.find(s => s.sku === ret.resolvedSku);
    if (item) {
      stockChanges.push({
        sku: item.sku,
        name: item.name,
        change: +ret.quantity,
        newQty: item.quantity + ret.quantity,
      });
    }
  }

  // 2. Sales deduct from stock (-1, -3)
  for (const sale of command.sales) {
    const item = currentStock.find(s => s.sku === sale.resolvedSku);
    if (item) {
      stockChanges.push({
        sku: item.sku,
        name: item.name,
        change: -sale.resolvedQuantity,
        newQty: item.quantity - sale.resolvedQuantity,
      });
    }
  }

  return {
    id: `TXN-${Date.now().toString(36).toUpperCase()}`,
    timestamp: new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }),
    partyId: party.id,
    partyName: party.name,
    rawTranscript: command.rawTranscript,
    parsedCommand: command,
    math,
    stockChanges,
    partyUdhaarBefore: party.overdue,
    partyUdhaarAfter: party.overdue + math.netUdhaar,
    cashLogged: math.cashPaid,
    status: 'COMMITTED',
  };
}
