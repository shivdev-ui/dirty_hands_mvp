import React from 'react';
import { StockItem } from '../types';
import { AlertCircle } from 'lucide-react';

interface Props {
  stock: StockItem[];
  highlightedSku?: string;
  onSelectSku?: (sku: string) => void;
}

export const InventoryColumn: React.FC<Props> = ({
  stock,
  highlightedSku,
  onSelectSku,
}) => {
  // Requirement 4: Auto-sort the Inventory column so any SKU below 5 units is ALWAYS pinned to the very top!
  const sortedStock = [...stock].sort((a, b) => {
    const aLow = a.quantity < a.minThreshold;
    const bLow = b.quantity < b.minThreshold;
    if (aLow && !bLow) return -1;
    if (!aLow && bLow) return 1;
    return a.quantity - b.quantity; // Lowest stock first among equals
  });

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[#141417] border border-white/[0.08] rounded-2xl overflow-hidden shadow-sm">
      
      {/* Column Header (Cleaned of developer subtitles for 3-foot glanceability) */}
      <div className="px-5 py-3.5 border-b border-white/[0.08] bg-[#18181D]/60 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-400"></div>
          <h2 className="text-base font-bold text-white tracking-tight">
            Inventory & Stock
          </h2>
        </div>
        <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-zinc-800 text-zinc-300">
          {stock.length} SKUs
        </span>
      </div>

      {/* Inventory Items List */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
        {sortedStock.map(item => {
          const isLowStock = item.quantity < item.minThreshold;
          const isHighlighted = highlightedSku === item.sku;

          return (
            <div
              key={item.sku}
              onClick={() => onSelectSku && onSelectSku(item.sku)}
              className={`p-4 rounded-xl border transition-all duration-300 relative overflow-hidden cursor-pointer ${
                isHighlighted
                  ? 'bg-cyan-950/40 border-cyan-400 shadow-[0_0_20px_rgba(6,182,212,0.3)] scale-[1.01]'
                  : isLowStock
                  ? 'bg-[#1D1214] border-red-500 shadow-[0_0_22px_rgba(239,68,68,0.22)]'
                  : 'bg-[#18181D] border-white/[0.06] hover:border-white/15'
              }`}
            >
              {/* Left glowing red accent bar for low stock */}
              {isLowStock && (
                <div className="absolute top-0 bottom-0 left-0 w-1.5 bg-red-500 shadow-[0_0_10px_#EF4444] animate-pulse" />
              )}

              <div className="flex items-start justify-between gap-3">
                
                {/* Item Details */}
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className={`text-base font-bold tracking-tight ${isLowStock ? 'text-red-100' : 'text-white'}`}>
                      {item.name}
                    </h3>
                    {isLowStock && (
                      <span className="px-2 py-0.5 rounded bg-red-950 border border-red-500 text-[10px] font-mono text-red-300 font-black flex items-center gap-1 shadow-sm animate-pulse">
                        <AlertCircle className="w-3 h-3 text-red-400" />
                        LOW STOCK (&lt;5)
                      </span>
                    )}
                  </div>

                  {item.hindiName && (
                    <div className="text-xs text-zinc-400 font-sans mt-0.5">
                      {item.hindiName}
                    </div>
                  )}

                  <div className="flex items-center gap-2.5 mt-2 text-xs font-mono">
                    <span className="text-zinc-500 text-[11px]">{item.sku}</span>
                    <span className="text-zinc-600">•</span>
                    <span className="text-zinc-300 font-semibold">₹{item.price.toLocaleString('en-IN')} / unit</span>
                  </div>
                </div>

                {/* Oversized Tabular Monospace Quantity (36px–48px readable from 3 feet) */}
                <div className="text-right pl-3 shrink-0">
                  <div className="text-[10px] font-mono uppercase text-zinc-400 font-semibold mb-0.5">
                    Stock
                  </div>
                  <div className={`text-3xl sm:text-4xl font-black font-mono tracking-tight font-tabular ${
                    isLowStock ? 'text-red-400 drop-shadow-[0_0_12px_rgba(239,68,68,0.5)] animate-pulse' : 'text-zinc-100'
                  }`}>
                    {item.quantity}
                  </div>
                  <div className="text-[10px] font-mono text-zinc-500">
                    Min Safe: {item.minThreshold}
                  </div>
                </div>

              </div>

            </div>
          );
        })}
      </div>

    </div>
  );
};
