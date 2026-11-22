import React from 'react';
import { NeedsReviewItem } from '../types';
import { X, Inbox, Clock, AlertTriangle, ArrowRight, CheckCircle2, Trash2 } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  items: NeedsReviewItem[];
  onResolveItem: (item: NeedsReviewItem) => void;
  onClearItem: (id: string) => void;
}

export const NeedsReviewDrawer: React.FC<Props> = ({
  isOpen,
  onClose,
  items,
  onResolveItem,
  onClearItem,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
      />

      {/* Drawer Panel */}
      <div className="absolute inset-y-0 right-0 max-w-lg w-full bg-[#121215] border-l border-white/10 shadow-2xl flex flex-col z-10 animate-in slide-in-from-right duration-300">
        
        {/* Drawer Header */}
        <div className="p-5 border-b border-white/[0.08] bg-[#18181D] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-950/80 border border-amber-500/40 flex items-center justify-center">
              <Inbox className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                Needs Review Drawer
                <span className="px-2 py-0.2 rounded-full bg-amber-500 text-black text-xs font-mono font-bold">
                  {items.length}
                </span>
              </h2>
              <p className="text-xs text-zinc-400">
                Zero-Interruption Parked Commands
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-700 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Informative Note */}
        <div className="px-5 py-3 bg-amber-950/20 border-b border-amber-500/20 text-xs text-amber-300/80 leading-relaxed">
          Commands ignored for 5 seconds while handling greasy parts or serving noisy customers are safely parked here. The live ledger remains 100% accurate.
        </div>

        {/* Items List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {items.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center p-6 text-zinc-500 border border-dashed border-white/5 rounded-xl">
              <CheckCircle2 className="w-12 h-12 mb-3 text-emerald-500/60" />
              <p className="text-sm font-medium text-zinc-300">All Clear!</p>
              <p className="text-xs text-zinc-500 mt-1 max-w-xs">
                No unresolved commands or timed-out prompts waiting for review.
              </p>
            </div>
          ) : (
            items.map(item => (
              <div
                key={item.id}
                className="p-4 rounded-xl bg-[#18181D] border border-amber-500/30 shadow-md space-y-3"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="px-2 py-0.5 rounded bg-amber-950 text-amber-300 font-mono font-semibold uppercase flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {item.reason}
                  </span>
                  <span className="font-mono text-zinc-400 text-[11px]">
                    {item.timestamp}
                  </span>
                </div>

                <div>
                  <span className="text-[10px] font-mono uppercase text-zinc-500 block mb-1">
                    Original Wispr Flow Speech:
                  </span>
                  <p className="text-xs text-zinc-200 italic p-2.5 rounded bg-black/60 border border-white/5">
                    "{item.rawTranscript}"
                  </p>
                </div>

                {item.partialData && (
                  <div>
                    <span className="text-[10px] font-mono uppercase text-zinc-500 block mb-1">
                      Partial Extracted JSON:
                    </span>
                    <pre className="text-[11px] font-mono text-cyan-300 p-2.5 rounded bg-black/80 border border-white/5 overflow-x-auto">
                      {JSON.stringify(item.partialData, null, 2)}
                    </pre>
                  </div>
                )}

                <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between">
                  <button
                    onClick={() => onClearItem(item.id)}
                    className="text-xs text-zinc-500 hover:text-red-400 font-mono flex items-center gap-1 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Dismiss</span>
                  </button>

                  <button
                    onClick={() => onResolveItem(item)}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold font-mono flex items-center gap-1 transition-colors shadow-sm"
                  >
                    <span>Resume & Resolve</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

      </div>
    </div>
  );
};
