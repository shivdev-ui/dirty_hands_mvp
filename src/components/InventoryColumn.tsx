import React from 'react';
import { StockItem } from '../types';
import { Package, AlertCircle, Sparkles, Tag } from 'lucide-react';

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
  return (
    <div className="flex-1 flex flex-col bg-[#141417] border border-white/[0.08] rounded-2xl overflow-hidden shadow-sm">
      
      {/* Column Header */}
      <div className="px-5 py-4 border-b border-white/[0.08] bg-[#18181D]/60 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-400"></div>
          <h2 className="text-base font-bold text-white tracking-tight">
            Inventory & Low-Stock Alerts
          </h2>
          <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-zinc-800 text-zinc-300">
            {stock.length} SKUs
          </span>
        </div>
        <span className="text-xs font-mono text-zinc-400">
          Threshold &lt;5 Alert
        </span>
      </div>

      {/* Inventory Items List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {stock.map(item => {
          const isLowStock = item.quantity < item.minThreshold;
          const isHighlighted = highlightedSku === item.sku;

          return (
            <div
              key={item.sku}
              onClick={() => onSelectSku && onSelectSku(item.sku)}
              className={`p-4 rounded-xl border transition-all duration-300 relative overflow-hidden ${
                isHighlighted
                  ? 'bg-cyan-950/40 border-cyan-400 shadow-[0_0_20px_rgba(6,182,212,0.3)] scale-[1.01]'
                  : isLowStock
                  ? 'bg-[#181416] border-red-500/40 shadow-[0_0_15px_rgba(239,68,68,0.1)]'
                  : 'bg-[#18181D] border-white/[0.06] hover:border-white/15'
              }`}
            >
              {/* Left Accent indicator for Low Stock */}
              {isLowStock && (
                <div className="absolute top-0 bottom-0 left-0 w-1.5 bg-red-500 animate-pulse" />
              )}

              <div className="flex items-start justify-between gap-3">
                
                {/* Item Details */}
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-white tracking-tight">
                      {item.name}
                    </h3>
                    {isLowStock && (
                      <span className="px-1.5 py-0.5 rounded bg-red-950/80 border border-red-500/50 text-[10px] font-mono text-red-300 font-bold flex items-center gap-1 animate-pulse">
                        <AlertCircle className="w-3 h-3 text-red-400" />
                        LOW STOCK
                      </span>
                    )}
                  </div>

                  {item.hindiName && (
                    <div className="text-xs text-zinc-400 font-sans mt-0.5">
                      {item.hindiName}
                    </div>
                  )}

                  <div className="flex items-center gap-3 mt-1.5 text-xs text-zinc-400 font-mono">
                    <span className="text-zinc-500 text-[11px]">{item.sku}</span>
                    <span>•</span>
                    <span className="text-zinc-300 font-semibold">₹{item.price.toLocaleString('en-IN')} / unit</span>
                  </div>

                  {/* Regional trade aliases pill */}
                  <div className="mt-2 flex flex-wrap items-center gap-1">
                    <Tag className="w-3 h-3 text-zinc-500" />
                    <span className="text-[10px] font-mono text-zinc-500">Slang:</span>
                    {item.aliases.slice(0, 3).map((alias, i) => (
                      <span
                        key={i}
                        className="px-1.5 py-0.2 rounded bg-zinc-800/80 text-[10px] font-mono text-zinc-400 border border-white/5"
                      >
                        {alias}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Oversized Tabular Monospace Quantity (36px–48px readable from 3 feet) */}
                <div className="text-right pl-3">
                  <div className="text-[10px] font-mono uppercase text-zinc-400 font-semibold mb-0.5">
                    Stock Available
                  </div>
                  <div className={`text-3xl sm:text-4xl font-black font-mono tracking-tight font-tabular ${
                    isLowStock ? 'text-red-400 animate-pulse' : 'text-zinc-100'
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
