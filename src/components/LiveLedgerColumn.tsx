import React, { useState } from 'react';
import { TransactionRecord } from '../types';
import { RotateCcw, ChevronDown, ChevronUp, FileCode, ArrowRightLeft } from 'lucide-react';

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
    <div className="flex-1 min-h-0 flex flex-col bg-[#141417] border border-white/[0.08] rounded-2xl overflow-hidden shadow-sm">
      
      {/* Column Header */}
      <div className="px-5 py-3.5 border-b border-white/[0.08] bg-[#18181D]/60 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-2.5 h-2.5 rounded-full bg-cyan-400"></div>
          <h2 className="text-base font-bold text-white tracking-tight">
            Live Ledger & Swaps
          </h2>
        </div>
        <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-zinc-800 text-zinc-300">
          {transactions.length} entries
        </span>
      </div>

      {/* 10-Second Say "Undo" Banner if active */}
      {canUndoId && (
        <div className="bg-amber-950/80 border-b border-amber-500/40 p-3 flex items-center justify-between shrink-0 animate-in slide-in-from-top-2 duration-200">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping"></span>
            <div>
              <p className="text-xs font-bold text-amber-200 uppercase tracking-wide">
                10-Second Rollback Active
              </p>
              <p className="text-xs text-amber-300/80 font-mono">
                Say <strong className="text-amber-100 font-bold underline">"Undo"</strong> or press button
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
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3.5">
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
                    ? 'bg-[#18181D] border-cyan-500/40 shadow-[0_4px_25px_rgba(0,0,0,0.5)] animate-in fade-in slide-in-from-top-3 duration-500'
                    : 'bg-[#161619] border-white/[0.06] hover:border-white/10'
                }`}
              >
                {/* Transaction Summary Header */}
                <div className="p-4">
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-base font-bold text-white tracking-tight">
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
                        <span>•</span>
                        <span className="text-purple-300">{tx.parsedCommand.modelUsed}</span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-base font-bold font-mono text-amber-400 font-tabular">
                        {tx.math.netUdhaar > 0 ? `+₹${tx.math.netUdhaar.toLocaleString('en-IN')} Udhaar` : '₹0 Udhaar'}
                      </div>
                      {tx.cashLogged > 0 && (
                        <div className="text-xs font-mono text-emerald-400 font-tabular">
                          ₹{tx.cashLogged.toLocaleString('en-IN')} Cash Paid
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Explicit Itemized Calculation Lines Right on the Card */}
                  <div className="mt-3 p-3 rounded-lg bg-[#0D0D10] border border-white/[0.08] font-mono text-xs space-y-1.5">
                    {tx.math.itemizedLines && tx.math.itemizedLines.length > 0 ? (
                      tx.math.itemizedLines.map((line, lIdx) => {
                        if (line.type === 'net') {
                          return (
                            <div key={lIdx} className="pt-2 border-t border-white/[0.08] flex items-center justify-between font-bold">
                              <span className="text-zinc-200">Total Calculation</span>
                              <span className={`text-sm font-black font-tabular ${line.amount > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                                {line.formattedString}
                              </span>
                            </div>
                          );
                        }
                        if (line.type === 'cash') {
                          return (
                            <div key={lIdx} className="flex items-center justify-between text-emerald-400">
                              <span>{line.label}</span>
                              <span className="font-bold font-tabular">-₹{Math.abs(line.amount).toLocaleString('en-IN')}</span>
                            </div>
                          );
                        }
                        if (line.type === 'swap') {
                          return (
                            <div key={lIdx} className="flex items-center justify-between text-cyan-300">
                              <span>{line.label}</span>
                              <span className="font-bold font-tabular">+{line.amount >= 0 ? `₹${line.amount.toLocaleString('en-IN')}` : `-₹${Math.abs(line.amount).toLocaleString('en-IN')}`}</span>
                            </div>
                          );
                        }
                        return (
                          <div key={lIdx} className="flex items-center justify-between text-zinc-300">
                            <span>{line.label}</span>
                            <span className="font-bold font-tabular text-white">+₹{line.amount.toLocaleString('en-IN')}</span>
                          </div>
                        );
                      })
                    ) : (
                      <div className="flex items-center justify-between font-bold text-amber-400">
                        <span>Net Udhaar</span>
                        <span className="font-tabular">+₹{tx.math.netUdhaar.toLocaleString('en-IN')}</span>
                      </div>
                    )}
                  </div>

                  {/* Stock impact tags */}
                  {tx.stockChanges.length > 0 && (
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
                  )}

                  {/* Expandable Wispr Flow Raw Transcript & Strict JSON Audit */}
                  <div className="mt-3 pt-2.5 border-t border-white/[0.06] flex items-center justify-between">
                    <button
                      onClick={() => toggleExpand(tx.id)}
                      className="text-xs font-mono text-zinc-400 hover:text-cyan-300 flex items-center gap-1 transition-colors"
                    >
                      <FileCode className="w-3.5 h-3.5" />
                      <span>{isExpanded ? 'Hide Raw Audit' : 'Wispr Flow Transcript & JSON'}</span>
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>

                    {isLatest && !isUndone && canUndoId === tx.id && (
                      <button
                        onClick={() => onUndo(tx.id)}
                        className="text-xs font-mono text-amber-400 hover:text-amber-300 flex items-center gap-1 underline underline-offset-2"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Undo ({undoCountdown}s)</span>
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
                          Strict JSON Extractor ({tx.parsedCommand.modelUsed}):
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
