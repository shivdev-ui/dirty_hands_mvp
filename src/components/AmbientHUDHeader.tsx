import React from 'react';
import { Volume2, VolumeX, AlertTriangle, Inbox, Footprints } from 'lucide-react';
import { soundEngine } from '../utils/audioSynth';

interface Props {
  todayCash: number;
  totalUdhaar: number;
  lowStockCount: number;
  isFootPedalPressed: boolean;
  needsReviewCount: number;
  onOpenNeedsReview: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
  voiceStatus: string;
}

export const AmbientHUDHeader: React.FC<Props> = ({
  todayCash,
  totalUdhaar,
  lowStockCount,
  isFootPedalPressed,
  needsReviewCount,
  onOpenNeedsReview,
  isMuted,
  onToggleMute,
}) => {
  return (
    <header className="w-full shrink-0 bg-[#0E0E12] border-b border-white/[0.08] px-6 py-3 select-none z-10">
      <div className="max-w-[1720px] mx-auto flex flex-col lg:flex-row items-center justify-between gap-4">
        
        {/* Brand & Market Identity */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-zinc-800 to-zinc-950 border border-white/10 flex items-center justify-center shadow-inner">
              <span className="text-xl font-black text-amber-400 tracking-tighter">DH</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
                  Dirty-Hands
                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-cyan-950/70 border border-cyan-500/30 text-cyan-300 font-semibold tracking-wider">
                    Wispr Flow Push-to-Talk
                  </span>
                </h1>
              </div>
              <p className="text-xs text-zinc-400 font-medium">
                Tier-2/3 Spare Parts Counter HUD • Hands-Free Foot-Pedal
              </p>
            </div>
          </div>

          {/* Foot Pedal Status Pill */}
          <div className={`hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-all duration-200 ${
            isFootPedalPressed 
              ? 'bg-cyan-950/80 border-cyan-400 text-cyan-200 shadow-[0_0_15px_rgba(6,182,212,0.4)] scale-105' 
              : 'bg-[#18181D] border-white/10 text-zinc-400'
          }`}>
            <Footprints className={`w-4 h-4 ${isFootPedalPressed ? 'text-cyan-300 animate-bounce' : 'text-zinc-500'}`} />
            <span className="text-xs font-mono font-semibold tracking-wide">
              {isFootPedalPressed ? 'PEDAL DOWN (HOLDING)' : 'PEDAL READY [SPACE]'}
            </span>
          </div>
        </div>

        {/* 3-Foot Ambient Big Digits (36px - 48px Monospace) */}
        <div className="flex items-stretch gap-4 sm:gap-6 w-full lg:w-auto justify-center">
          
          {/* Today's Cash Card */}
          <div className="flex-1 lg:flex-initial bg-[#141417] border border-white/[0.08] rounded-2xl px-5 py-2 min-w-[200px] shadow-sm relative overflow-hidden group">
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-emerald-500/80"></div>
            <div className="flex items-center justify-between gap-3 text-xs text-emerald-400 font-semibold uppercase tracking-wider mb-0.5">
              <span>Today's Cash</span>
              <span className="w-2 h-2 rounded-full bg-emerald-500 group-hover:animate-ping"></span>
            </div>
            <div className="text-3xl sm:text-4xl font-extrabold font-mono text-emerald-400 tracking-tight font-tabular">
              ₹{todayCash.toLocaleString('en-IN')}
            </div>
          </div>

          {/* Total Udhaar Card (Bug Fix: Spaced separate badge so labels NEVER collide!) */}
          <div className="flex-1 lg:flex-initial bg-[#141417] border border-white/[0.08] rounded-2xl px-5 py-2 min-w-[230px] shadow-sm relative overflow-hidden group">
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-amber-500/80"></div>
            <div className="flex items-center justify-between gap-4 text-xs text-amber-400 font-semibold uppercase tracking-wider mb-0.5">
              <span className="whitespace-nowrap">Total Udhaar</span>
              <span className="text-[10px] font-mono text-amber-400 font-medium px-2 py-0.5 rounded-full bg-amber-950/80 border border-amber-500/30 whitespace-nowrap">
                Active Khata
              </span>
            </div>
            <div className="text-3xl sm:text-4xl font-extrabold font-mono text-amber-400 tracking-tight font-tabular">
              ₹{totalUdhaar.toLocaleString('en-IN')}
            </div>
          </div>

          {/* Low Stock Alert Counter */}
          <div className={`flex-1 lg:flex-initial bg-[#141417] border rounded-2xl px-5 py-2 min-w-[170px] shadow-sm relative overflow-hidden transition-all duration-300 ${
            lowStockCount > 0 
              ? 'border-red-500/50 shadow-[0_0_20px_rgba(239,68,68,0.2)]' 
              : 'border-white/[0.08]'
          }`}>
            <div className={`absolute top-0 left-0 right-0 h-[2px] ${lowStockCount > 0 ? 'bg-red-500 animate-pulse' : 'bg-zinc-700'}`}></div>
            <div className="flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wider mb-0.5">
              <span className={lowStockCount > 0 ? 'text-red-400' : 'text-zinc-400'}>Low Stock</span>
              {lowStockCount > 0 && (
                <span className="px-1.5 py-0.2 text-[10px] font-mono rounded bg-red-500/20 text-red-300 font-bold animate-pulse whitespace-nowrap">
                  &lt;5 ALERT
                </span>
              )}
            </div>
            <div className={`text-3xl sm:text-4xl font-extrabold font-mono tracking-tight font-tabular flex items-baseline gap-2 ${
              lowStockCount > 0 ? 'text-red-400' : 'text-zinc-500'
            }`}>
              {lowStockCount}
              <span className="text-xs font-normal text-zinc-500">SKUs</span>
            </div>
          </div>

        </div>

        {/* Right HUD Controls: Sound Toggle & Needs Review Drawer Badge */}
        <div className="flex items-center gap-3">
          
          {/* Audio Feedback Toggle */}
          <button
            onClick={() => {
              onToggleMute();
              if (isMuted) soundEngine.playFootPedal(true);
            }}
            title={isMuted ? 'Unmute Audio & Chimes' : 'Mute Audio & Chimes'}
            className="p-2.5 rounded-xl bg-[#18181D] hover:bg-zinc-800 border border-white/10 text-zinc-300 hover:text-white transition-colors"
          >
            {isMuted ? <VolumeX className="w-5 h-5 text-red-400" /> : <Volume2 className="w-5 h-5 text-emerald-400" />}
          </button>

          {/* Needs Review Drawer Badge */}
          <button
            onClick={onOpenNeedsReview}
            className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-all duration-200 ${
              needsReviewCount > 0
                ? 'bg-amber-950/40 border-amber-500/50 text-amber-300 hover:bg-amber-900/50 shadow-[0_0_15px_rgba(245,158,11,0.2)]'
                : 'bg-[#18181D] border-white/10 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
            }`}
          >
            <Inbox className={`w-4 h-4 ${needsReviewCount > 0 ? 'text-amber-400 animate-bounce' : 'text-zinc-500'}`} />
            <span>Needs Review</span>
            {needsReviewCount > 0 && (
              <span className="w-5 h-5 rounded-full bg-amber-500 text-black font-mono text-xs font-bold flex items-center justify-center">
                {needsReviewCount}
              </span>
            )}
          </button>

        </div>

      </div>
    </header>
  );
};
