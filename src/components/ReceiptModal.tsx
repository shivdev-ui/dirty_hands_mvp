import React from 'react';
import { StreamTransaction } from '../types';

interface ReceiptModalProps {
  transaction: StreamTransaction | null;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ transaction, onClose }) => {
  if (!transaction) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeSlideIn">
      <div className="relative w-full max-w-sm rounded-2xl bg-[#0D0F14] border border-white/10 p-6 shadow-2xl text-slate-100 font-mono text-sm">
        {/* Thermal Receipt Header */}
        <div className="text-center pb-4 border-b border-dashed border-white/20">
          <div className="text-xs uppercase tracking-widest text-slate-400">Counter OS · Transport Nagar</div>
          <h2 className="text-lg font-bold text-white mt-1">DIRTY-HANDS AUTO PARTS</h2>
          <div className="text-xs text-slate-500 mt-1">Heavy Truck &amp; Tractor Spares</div>
          <div className="text-[11px] text-slate-400 mt-2 flex justify-between">
            <span>TXN: {transaction.id}</span>
            <span>{transaction.time}</span>
          </div>
        </div>

        {/* Customer Account */}
        <div className="py-3 border-b border-dashed border-white/20 flex justify-between text-xs">
          <span className="text-slate-400">Party / Khata:</span>
          <span className="font-bold text-white">{transaction.party}</span>
        </div>

        {/* Itemized Calculation Lines */}
        <div className="py-3 border-b border-dashed border-white/20 space-y-2 text-xs">
          {transaction.lines.map((line, idx) => (
            <div key={idx} className="flex justify-between items-center">
              <span className="text-slate-300">{line.label}</span>
              <span className={`font-semibold ${line.tone === 'emerald' ? 'text-emerald-400' : 'text-slate-100'}`}>
                {line.value}
              </span>
            </div>
          ))}
        </div>

        {/* Total Summary */}
        <div className="py-3 border-b border-dashed border-white/20 flex justify-between items-center font-bold text-base">
          <span>{transaction.totalLabel}:</span>
          <span className={transaction.totalTone === 'emerald' ? 'text-emerald-400' : 'text-amber-400'}>
            {transaction.totalValue}
          </span>
        </div>

        {/* Raw Wispr Flow Audit Note */}
        <div className="py-3 text-[11px] text-slate-500 italic">
          Wispr Dictation: "{transaction.transcript}"
        </div>

        {/* Action Buttons */}
        <div className="mt-4 flex gap-3 pt-2">
          <button
            onClick={() => window.print()}
            className="flex-1 py-2 px-3 rounded-lg bg-white text-black font-semibold text-xs hover:bg-slate-200 transition"
          >
            🖨️ Print Slip
          </button>
          <button
            onClick={onClose}
            className="py-2 px-4 rounded-lg bg-white/10 text-white font-medium text-xs hover:bg-white/15 transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
