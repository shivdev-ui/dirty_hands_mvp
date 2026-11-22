import React, { useState } from 'react';
import { TransactionRecord } from '../types';
import { RotateCcw, ChevronDown, ChevronUp, FileCode, CheckCircle2, ArrowRightLeft, ArrowDownRight, ArrowUpRight } from 'lucide-react';

interface Props {
  transactions: TransactionRecord[];
  onUndo: (id: string) => void;
  canUndoId: string | null;
  undoCountdown: number;
}

export const LiveLedgerColumn: React.FC<Props> = ({
  transactions,
  onUndo,
  canUndoId,
  undoCountdown,
}) => {
  const [expandedTranscriptId, setExpandedTranscriptId] = useState<string | null>(null);

  const toggleExpand = (id: string) => {
    setExpandedTranscriptId(prev => (prev === id ? null : id));
  };

  return (
    <div className="flex-1 flex flex-col bg-[#141417] border border-white/[0.08] rounded-2xl overflow-hidden shadow-sm">
      
      {/* Column Header */}
      <div className="px-5 py-4 border-b border-white/[0.08] bg-[#18181D]/60 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-2.5 h-2.5 rounded-full bg-cyan-400"></div>
          <h2 className="text-base font-bold text-white tracking-tight">
            Live Ledger & Swaps
          </h2>
          <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-zinc-800 text-zinc-300">
            {transactions.length} entries
          </span>
        </div>
        <span className="text-xs font-mono text-zinc-400">
          Deterministic Audit Trail
        </span>
      </div>

      {/* 10-Second Say "Undo" Banner if active */}
      {canUndoId && (
        <div className="bg-amber-950/70 border-b border-amber-500/40 p-3.5 flex items-center justify-between animate-in slide-in-from-top-2 duration-200">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping"></span>
            <div>
              <p className="text-xs font-bold text-amber-200 uppercase tracking-wide">
                10-Second Rollback Active
              </p>
              <p className="text-xs text-amber-300/80 font-mono">
                Say <strong className="text-amber-100 font-bold underline">"Undo"</strong> or press button below
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-lg font-mono font-extrabold text-amber-300 font-tabular">
              {undoCountdown}s
            </span>
            <button
              onClick={() => onUndo(canUndoId)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold font-mono transition-colors shadow-sm"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>UNDO NOW</span>
            </button>
          </div>
        </div>
      )}

      {/* Ledger Feed */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
        {transactions.length === 0 ? (
          <div className="h-64 flex flex-col items-center justify-center text-center p-6 text-zinc-500 border border-dashed border-white/5 rounded-xl">
            <ArrowRightLeft className="w-10 h-10 mb-3 text-zinc-600 stroke-1" />
            <p className="text-sm font-medium text-zinc-400">No transactions yet today</p>
            <p className="text-xs text-zinc-600 max-w-xs mt-1">
              Hold Foot Pedal [Space] or click the orb to dictate your first counter entry.
            </p>
          </div>
        ) : (
          transactions.map((tx, index) => {
            const isLatest = index === 0;
            const isExpanded = expandedTranscriptId === tx.id;
            const isUndone = tx.status === 'UNDONE';

            return (
              <div
                key={tx.id}
                className={`rounded-xl border transition-all duration-300 ${
                  isUndone
                    ? 'bg-zinc-900/40 border-zinc-800 opacity-60'
                    : isLatest
                    ? 'bg-[#18181D] border-cyan-500/30 shadow-[0_4px_20px_rgba(0,0,0,0.4)] animate-in fade-in slide-in-from-top-3 duration-500'
                    : 'bg-[#161619] border-white/[0.06] hover:border-white/10'
                }`}
              >
                {/* Transaction Summary Header */}
                <div className="p-4">
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white tracking-tight">
                          {tx.partyName}
                        </span>
                        {isUndone && (
                          <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-[10px] font-mono text-zinc-400 font-bold uppercase">
                            Rolled Back
                          </span>
                        )}
                        {isLatest && !isUndone && (
                          <span className="px-1.5 py-0.5 rounded bg-cyan-950 border border-cyan-500/40 text-[10px] font-mono text-cyan-300 font-bold uppercase">
                            Just Committed
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-zinc-400 mt-0.5 flex items-center gap-2">
                        <span>{tx.id}</span>
                        <span>•</span>
                        <span>{tx.timestamp}</span>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-sm font-bold font-mono text-amber-400 font-tabular">
                        +{tx.math.netUdhaar > 0 ? `₹${tx.math.netUdhaar.toLocaleString('en-IN')}` : '₹0'} Udhaar
                      </div>
                      {tx.cashLogged > 0 && (
                        <div className="text-xs font-mono text-emerald-400 font-tabular">
                          ₹{tx.cashLogged.toLocaleString('en-IN')} Cash Paid
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Explicit Deterministic Math Breakdown Display */}
                  <div className="mt-3 p-3 rounded-lg bg-[#0E0E11] border border-white/[0.06] font-mono text-xs space-y-1.5">
                    
                    {/* Swap Delta row */}
                    {tx.math.swapCharge > 0 && (
                      <div className="flex items-center justify-between text-zinc-300">
                        <span className="flex items-center gap-1.5 text-cyan-300">
                          <ArrowRightLeft className="w-3.5 h-3.5" />
                          Swap: 14" (₹1,800) → 16" (₹2,200)
                        </span>
                        <span className="font-bold text-cyan-300 font-tabular">
                          +₹{tx.math.swapDelta}
                        </span>
                      </div>
                    )}

                    {/* Additional Items row */}
                    {tx.math.additionalSalesTotal > 0 && (
                      <div className="flex items-center justify-between text-zinc-300">
                        <span className="text-blue-300">
                          3 × Bosch Oil Filter @ ₹240
                        </span>
                        <span className="font-bold text-blue-300 font-tabular">
                          +₹{tx.math.additionalSalesTotal}
                        </span>
                      </div>
                    )}

                    {/* Cash deduction row */}
                    {tx.math.cashPaid > 0 && (
                      <div className="flex items-center justify-between text-emerald-400">
                        <span>Less Cash Received</span>
                        <span className="font-bold font-tabular">
                          -₹{tx.math.cashPaid}
                        </span>
                      </div>
                    )}

                    {/* Final Net Credit calculation */}
                    <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between font-bold">
                      <span className="text-zinc-200">Net Added to Udhaar</span>
                      <span className="text-amber-400 text-sm font-tabular">
                        +₹{tx.math.netUdhaar}
                      </span>
                    </div>

                  </div>

                  {/* Stock impact tags */}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {tx.stockChanges.map(sc => (
                      <span
                        key={sc.sku}
                        className={`text-[11px] font-mono px-2 py-0.5 rounded border flex items-center gap-1 ${
                          sc.change > 0
                            ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300'
                            : 'bg-zinc-800 border-white/10 text-zinc-300'
                        }`}
                      >
                        <span>{sc.name}:</span>
                        <span className="font-bold">
                          {sc.change > 0 ? `+${sc.change}` : sc.change}
                        </span>
                        <span className="text-zinc-500 text-[10px]">
                          (now {sc.newQty})
                        </span>
                      </span>
                    ))}
                  </div>

                  {/* Expandable Wispr Flow Raw Transcript & Strict JSON Audit */}
                  <div className="mt-3 pt-2.5 border-t border-white/[0.06] flex items-center justify-between">
                    <button
                      onClick={() => toggleExpand(tx.id)}
                      className="text-xs font-mono text-zinc-400 hover:text-cyan-300 flex items-center gap-1 transition-colors"
                    >
                      <FileCode className="w-3.5 h-3.5" />
                      <span>{isExpanded ? 'Hide Raw Audit Trail' : 'Expand Wispr Flow Transcript & JSON'}</span>
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>

                    {isLatest && !isUndone && canUndoId === tx.id && (
                      <button
                        onClick={() => onUndo(tx.id)}
                        className="text-xs font-mono text-amber-400 hover:text-amber-300 flex items-center gap-1 underline underline-offset-2"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Undo Transaction ({undoCountdown}s)</span>
                      </button>
                    )}
                  </div>

                  {/* Expanded JSON audit details */}
                  {isExpanded && (
                    <div className="mt-3 pt-3 border-t border-white/10 text-xs font-mono space-y-2 animate-in fade-in duration-200">
                      <div>
                        <span className="text-zinc-500 uppercase text-[10px] block mb-1">
                          Raw Audio Dictation Transcript:
                        </span>
                        <p className="p-2.5 rounded bg-black/60 border border-white/10 text-zinc-200 italic font-sans text-xs leading-relaxed">
                          "{tx.rawTranscript}"
                        </p>
                      </div>

                      <div>
                        <span className="text-zinc-500 uppercase text-[10px] block mb-1">
                          Strict JSON Extractor Output (Zero Arithmetic):
                        </span>
                        <pre className="p-2.5 rounded bg-black/80 border border-white/10 text-[11px] text-emerald-400 overflow-x-auto leading-tight">
                          {JSON.stringify(tx.parsedCommand, null, 2)}
                        </pre>
                      </div>
                    </div>
                  )}

                </div>
              </div>
            );
          })
        )}
      </div>

    </div>
  );
};
