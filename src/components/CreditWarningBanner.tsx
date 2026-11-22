import React, { useEffect } from 'react';
import { AlertTriangle, CheckCircle, XCircle, Mic, Radio, Volume2 } from 'lucide-react';
import { soundEngine } from '../utils/audioSynth';

interface Props {
  partyName: string;
  overdueAmount: number;
  creditAmount: number;
  secondsRemaining: number;
  isListeningActive: boolean;
  isTTSPlaying: boolean;
  onApprove: () => void;
  onReject: () => void;
}

export const CreditWarningBanner: React.FC<Props> = ({
  partyName,
  overdueAmount,
  creditAmount,
  secondsRemaining,
  isListeningActive,
  isTTSPlaying,
  onApprove,
  onReject,
}) => {
  useEffect(() => {
    soundEngine.playWarningPing();
  }, []);

  useEffect(() => {
    if (isListeningActive && !isTTSPlaying) {
      soundEngine.playTick(secondsRemaining <= 2);
    }
  }, [secondsRemaining, isListeningActive, isTTSPlaying]);

  const progressPercent = isTTSPlaying ? 100 : (secondsRemaining / 5) * 100;

  return (
    <>
      {/* Full-Screen Ambient Amber Edge Glow (Non-blocking pulse as requested in prompt) */}
      <div className="fixed inset-0 pointer-events-none z-30 shadow-[inset_0_0_90px_rgba(245,158,11,0.5)] border-4 border-amber-500/70 animate-pulse duration-1000" />

      {/* Floating Amber Banner at Top of Screen */}
      <div className="fixed top-20 left-1/2 -translate-x-1/2 z-40 max-w-2xl w-full px-4 animate-in slide-in-from-top-4 duration-300">
        <div className="bg-[#181410] border-2 border-amber-500 rounded-2xl p-5 shadow-[0_12px_50px_rgba(245,158,11,0.4)] relative overflow-hidden">
          
          {/* Top 5-second countdown line (starts after TTS ends) */}
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-zinc-800">
            <div
              className={`h-full transition-all ease-linear ${
                isTTSPlaying ? 'bg-amber-400 animate-pulse' : 'bg-amber-400 duration-1000'
              }`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div className="flex items-start justify-between gap-4">
            
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-950 border border-amber-500/60 flex items-center justify-center shrink-0 mt-0.5">
                <AlertTriangle className="w-6 h-6 text-amber-400 animate-bounce" />
              </div>

              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-mono uppercase font-bold text-amber-400 tracking-wider">
                    Credit Pushback Warning
                  </span>
                  {isListeningActive && !isTTSPlaying ? (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-950 border border-cyan-400 text-cyan-300 font-bold flex items-center gap-1 animate-pulse">
                      <Radio className="w-3 h-3 text-cyan-400" />
                      MIC OPEN (5s LISTENING)
                    </span>
                  ) : (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-950 border border-amber-400 text-amber-300 font-bold flex items-center gap-1 animate-pulse">
                      <Volume2 className="w-3 h-3 text-amber-400" />
                      SPEAKING WARNING...
                    </span>
                  )}
                </div>

                <h3 className="text-base sm:text-lg font-bold text-white mt-1 leading-snug">
                  "Heads up, {partyName} has ₹{overdueAmount.toLocaleString('en-IN')} overdue. Still approve ₹{creditAmount}?"
                </h3>

                <p className="text-xs text-zinc-400 mt-1.5 font-mono">
                  Say <strong className="text-emerald-300 underline font-bold">"Haan, approve"</strong> or <strong className="text-rose-300 underline font-bold">"Nahi / Cancel"</strong>
                </p>
              </div>
            </div>

            <div className="text-right shrink-0">
              <span className="text-3xl font-black font-mono text-amber-400 font-tabular">
                {isTTSPlaying ? 'WAIT' : `${secondsRemaining}s`}
              </span>
            </div>

          </div>

          {/* Quick Voice / Button Action Bar */}
          <div className="mt-4 pt-3 border-t border-amber-500/30 flex items-center justify-between gap-3">
            <span className="text-xs text-zinc-400 italic">
              Auto-parks to Needs Review if ignored for 5s.
            </span>

            <div className="flex items-center gap-2.5">
              <button
                onClick={onReject}
                className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold font-mono transition-colors flex items-center gap-1.5"
              >
                <XCircle className="w-4 h-4 text-rose-400" />
                <span>REJECT (NAHI)</span>
              </button>

              <button
                onClick={onApprove}
                className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-black font-mono transition-all flex items-center gap-1.5 shadow-[0_0_15px_rgba(245,158,11,0.5)]"
              >
                <CheckCircle className="w-4 h-4 text-black" />
                <span>HAAN, APPROVE</span>
              </button>
            </div>
          </div>

        </div>
      </div>
    </>
  );
};
