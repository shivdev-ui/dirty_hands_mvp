import {
  StrictParsedCommand,
  MathBreakdown,
  StockItem,
  Party,
  TransactionRecord,
  ItemizedCalculationLine,
  ExtractedSaleItem,
} from '../types';

export interface StockCheckItem {
  item: StockItem;
  requestedQty: number;
  availableQty: number;
  sale: ExtractedSaleItem;
}

export interface StockCheckResult {
  hasZeroStock: boolean;
  hasInsufficientStock: boolean;
  zeroStockItems: StockCheckItem[];
  insufficientStockItems: StockCheckItem[];
}

export function checkStockAvailability(
  command: StrictParsedCommand,
  stockInventory: StockItem[]
): StockCheckResult {
  const zeroStockItems: StockCheckItem[] = [];
  const insufficientStockItems: StockCheckItem[] = [];

  for (const sale of command.sales) {
    if (sale.isJustInTime) continue;

    const item = stockInventory.find(
      s =>
        (s.id && s.id === sale.resolvedSku) ||
        (s.code && s.code === sale.resolvedSku) ||
        (s.sku && s.sku === sale.resolvedSku) ||
        (s.name && s.name.toLowerCase() === sale.rawAlias.toLowerCase())
    );

    if (item) {
      const available = item.stock ?? item.quantity ?? 0;
      if (available <= 0) {
        zeroStockItems.push({
          item,
          requestedQty: sale.resolvedQuantity,
          availableQty: 0,
          sale,
        });
      } else if (available < sale.resolvedQuantity) {
        insufficientStockItems.push({
          item,
          requestedQty: sale.resolvedQuantity,
          availableQty: available,
          sale,
        });
      }
    }
  }

  return {
    hasZeroStock: zeroStockItems.length > 0,
    hasInsufficientStock: insufficientStockItems.length > 0,
    zeroStockItems,
    insufficientStockItems,
  };
}

export function computeDeterministicMath(
  command: StrictParsedCommand,
  stockInventory: StockItem[]
): MathBreakdown {
  let swapCredit = 0;
  let swapCharge = 0;
  let additionalSalesTotal = 0;
  const itemizedLines: ItemizedCalculationLine[] = [];

  // 1. Calculate return credit
  for (const ret of command.returns) {
    const item = stockInventory.find(s => s.id === ret.resolvedSku || s.code === ret.resolvedSku || s.sku === ret.resolvedSku);
    const unitPrice = ret.unitPrice || item?.rate || item?.price || 0;
    const total = ret.quantity * unitPrice;
    swapCredit += total;
  }

  // 2. Identify swapped item vs additional sales
  const isSwap = command.intents.includes('SWAP') || (command.returns.length > 0 && command.sales.length > 0);

  if (isSwap && command.sales.length > 0) {
    // First sale item is treated as the replacement in swap
    const swappedSale = command.sales[0];
    const item = stockInventory.find(s => s.id === swappedSale.resolvedSku || s.code === swappedSale.resolvedSku || s.sku === swappedSale.resolvedSku);
    const unitPrice = swappedSale.unitPrice || item?.rate || item?.price || 0;
    swapCharge = swappedSale.resolvedQuantity * unitPrice;

    const swapDeltaVal = swapCharge - swapCredit;
    const returnName = command.returns[0]?.resolvedName || command.returns[0]?.rawAlias || 'Return';
    const saleName = swappedSale.resolvedName || swappedSale.rawAlias || 'New Item';

    itemizedLines.push({
      label: `Swap ${returnName} → ${saleName}`,
      amount: swapDeltaVal,
      type: 'swap',
      formattedString: `Swap ${returnName} (₹${swapCredit.toLocaleString('en-IN')}) → ${saleName} (₹${swapCharge.toLocaleString('en-IN')}): ${swapDeltaVal >= 0 ? '+' : ''}₹${swapDeltaVal.toLocaleString('en-IN')}`,
    });

    // Remaining sales are additional items
    for (let i = 1; i < command.sales.length; i++) {
      const sale = command.sales[i];
      const sItem = stockInventory.find(s => s.id === sale.resolvedSku || s.code === sale.resolvedSku || s.sku === sale.resolvedSku);
      const sPrice = sale.unitPrice || sItem?.rate || sItem?.price || 0;
      const sTotal = sale.resolvedQuantity * sPrice;
      additionalSalesTotal += sTotal;

      const itemName = sale.resolvedName || sale.rawAlias || sItem?.name || 'Item';
      itemizedLines.push({
        label: `${sale.resolvedQuantity} × ${itemName}`,
        amount: sTotal,
        type: 'sale',
        formattedString: `${sale.resolvedQuantity} × ${itemName} (₹${sPrice.toLocaleString('en-IN')}): +₹${sTotal.toLocaleString('en-IN')}`,
      });
    }
  } else {
    // Direct returns without swap
    for (const ret of command.returns) {
      const item = stockInventory.find(s => s.id === ret.resolvedSku || s.code === ret.resolvedSku || s.sku === ret.resolvedSku);
      const unitPrice = ret.unitPrice || item?.rate || item?.price || 0;
      const total = ret.quantity * unitPrice;
      const itemName = ret.resolvedName || ret.rawAlias || item?.name || 'Returned Part';

      itemizedLines.push({
        label: `Return: ${ret.quantity} × ${itemName}`,
        amount: -total,
        type: 'return',
        formattedString: `Return ${ret.quantity} × ${itemName} (₹${unitPrice.toLocaleString('en-IN')}): -₹${total.toLocaleString('en-IN')}`,
      });
    }

    // Regular sales without swap (e.g. "Shri Hari Ne ₹40 ki dibbi Lekar Gaya")
    for (const sale of command.sales) {
      const sItem = stockInventory.find(s => s.id === sale.resolvedSku || s.code === sale.resolvedSku || s.sku === sale.resolvedSku);
      const sPrice = sale.unitPrice || sItem?.rate || sItem?.price || 0;
      const sTotal = sale.resolvedQuantity * sPrice;
      additionalSalesTotal += sTotal;

      const itemName = sale.resolvedName || sale.rawAlias || sItem?.name || 'Item';
      itemizedLines.push({
        label: `${sale.resolvedQuantity} × ${itemName}`,
        amount: sTotal,
        type: 'sale',
        formattedString: `${sale.resolvedQuantity} × ${itemName} (₹${sPrice.toLocaleString('en-IN')}): +₹${sTotal.toLocaleString('en-IN')}`,
      });
    }
  }

  const swapDelta = swapCharge - swapCredit;
  const grossPayable = isSwap ? (swapDelta + additionalSalesTotal) : (additionalSalesTotal - swapCredit);
  const cashPaid = command.payment ? command.payment.amount : 0;
  const netUdhaar = grossPayable - cashPaid;

  // Add cash line if cash was paid
  if (cashPaid > 0) {
    itemizedLines.push({
      label: 'Cash Paid',
      amount: -cashPaid,
      type: 'cash',
      formattedString: `Cash Paid: -₹${cashPaid.toLocaleString('en-IN')}`,
    });
  }

  // Add net line
  itemizedLines.push({
    label: netUdhaar > 0 ? 'Net Udhaar' : 'Paid in Full',
    amount: netUdhaar,
    type: 'net',
    formattedString: netUdhaar > 0 
      ? `Net Udhaar: +₹${netUdhaar.toLocaleString('en-IN')}` 
      : `Settled: ₹${grossPayable.toLocaleString('en-IN')}`,
  });

  return {
    swapCredit,
    swapCharge,
    swapDelta,
    additionalSalesTotal,
    grossPayable,
    cashPaid,
    netUdhaar,
    itemizedLines,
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

  // 1. Returns add to stock (+qty)
  for (const ret of command.returns) {
    const item = currentStock.find(s => (s.sku && s.sku === ret.resolvedSku) || (s.code && s.code === ret.resolvedSku));
    if (item) {
      const currentQty = item.quantity ?? item.stock ?? 0;
      const skuCode = item.sku || item.code;
      stockChanges.push({
        sku: skuCode,
        name: item.name,
        change: +ret.quantity,
        newQty: currentQty + ret.quantity,
      });
    }
  }

  // 2. Sales deduct from stock (-qty)
  for (const sale of command.sales) {
    const item = currentStock.find(s => 
      (s.sku && s.sku === sale.resolvedSku) || 
      (s.code && s.code === sale.resolvedSku) || 
      s.name.toLowerCase() === sale.rawAlias.toLowerCase()
    );
    if (item) {
      const currentQty = item.quantity ?? item.stock ?? 0;
      const skuCode = item.sku || item.code;
      stockChanges.push({
        sku: skuCode,
        name: item.name,
        change: -sale.resolvedQuantity,
        newQty: Math.max(0, currentQty - sale.resolvedQuantity),
      });
    }
  }

  const beforeUdhaar = party.overdue ?? party.balance ?? 0;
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
    partyUdhaarBefore: beforeUdhaar,
    partyUdhaarAfter: beforeUdhaar + math.netUdhaar,
    cashLogged: math.cashPaid,
    status: 'COMMITTED',
  };
}
