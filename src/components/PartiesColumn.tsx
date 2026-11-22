import React from 'react';
import { Party } from '../types';
import { AlertTriangle } from 'lucide-react';

interface Props {
  parties: Party[];
  selectedPartyId?: string;
  onSelectParty?: (party: Party) => void;
  highlightedPartyId?: string;
}

export const PartiesColumn: React.FC<Props> = ({
  parties,
  selectedPartyId,
  onSelectParty,
  highlightedPartyId,
}) => {
  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[#141417] border border-white/[0.08] rounded-2xl overflow-hidden shadow-sm">
      
      {/* Column Header (Cleaned of developer subtitles) */}
      <div className="px-5 py-3.5 border-b border-white/[0.08] bg-[#18181D]/60 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-2.5 h-2.5 rounded-full bg-amber-400"></div>
          <h2 className="text-base font-bold text-white tracking-tight">
            Parties & Udhaar Khata
          </h2>
        </div>
        <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-zinc-800 text-zinc-300">
          {parties.length} accounts
        </span>
      </div>

      {/* Customer List (Decluttered: phone numbers and addresses removed for clean 3-foot glanceability) */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
        {parties.map(party => {
          const isOverdueAlert = party.overdue > 10000;
          const isHighlighted = highlightedPartyId === party.id;
          const isSelected = selectedPartyId === party.id;

          return (
            <div
              key={party.id}
              onClick={() => onSelectParty && onSelectParty(party)}
              className={`p-4 rounded-xl border transition-all duration-200 cursor-pointer ${
                isHighlighted
                  ? 'bg-amber-950/40 border-amber-400 shadow-[0_0_20px_rgba(245,158,11,0.3)] scale-[1.01]'
                  : isSelected
                  ? 'bg-[#1C1C22] border-cyan-500/50'
                  : 'bg-[#18181D] border-white/[0.06] hover:border-white/15'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                
                {/* Party Info */}
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-bold text-white tracking-tight">
                      {party.name}
                    </h3>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold uppercase bg-zinc-800 text-zinc-400">
                      {party.type}
                    </span>
                    {party.isJustInTime && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-purple-950 border border-purple-500 text-purple-300">
                        NEW COUNTER PARTY
                      </span>
                    )}
                    {isOverdueAlert && (
                      <span className="px-2 py-0.5 rounded bg-red-950 border border-red-500 text-[10px] font-mono text-red-300 font-bold flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3 text-red-400" />
                        OVERDUE
                      </span>
                    )}
                  </div>
                </div>

                {/* Overdue / Balance - 36px/32px Tabular Monospace */}
                <div className="text-right shrink-0">
                  <div className="text-[10px] font-mono uppercase text-zinc-400 font-semibold mb-0.5">
                    Current Udhaar
                  </div>
                  <div className={`text-2xl sm:text-3xl font-extrabold font-mono tracking-tight font-tabular ${
                    party.overdue > 10000 
                      ? 'text-red-400 animate-pulse' 
                      : party.overdue > 0 
                      ? 'text-amber-400' 
                      : 'text-emerald-400'
                  }`}>
                    ₹{party.overdue.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[10px] font-mono text-zinc-500">
                    Limit: ₹{party.creditLimit.toLocaleString('en-IN')}
                  </div>
                </div>

              </div>

              {/* Credit utilization bar */}
              <div className="mt-3">
                <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      party.overdue >= party.creditLimit
                        ? 'bg-red-500'
                        : party.overdue > 10000
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                    }`}
                    style={{
                      width: `${Math.min(100, (party.overdue / party.creditLimit) * 100)}%`,
                    }}
                  />
                </div>
              </div>

            </div>
          );
        })}
      </div>

    </div>
  );
};
