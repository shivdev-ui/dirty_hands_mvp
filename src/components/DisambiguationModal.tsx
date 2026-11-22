import React, { useEffect } from 'react';
import { PendingAmbiguity } from '../types';
import { Mic, ArrowRight, Volume2, Radio } from 'lucide-react';
import { soundEngine } from '../utils/audioSynth';

interface Props {
  ambiguity: PendingAmbiguity | null;
  onSelectOption: (value: string) => void;
  onCancel: () => void;
  secondsRemaining: number;
  isListeningActive: boolean;
  isTTSPlaying: boolean;
}

export const DisambiguationModal: React.FC<Props> = ({
  ambiguity,
  onSelectOption,
  onCancel,
  secondsRemaining,
  isListeningActive,
  isTTSPlaying,
}) => {
  if (!ambiguity) return null;

  // Play tick sound only when listening is active and countdown is ticking
  useEffect(() => {
    if (isListeningActive && !isTTSPlaying) {
      soundEngine.playTick(secondsRemaining <= 2);
    }
  }, [secondsRemaining, isListeningActive, isTTSPlaying]);

  const progressPercent = isTTSPlaying ? 100 : (secondsRemaining / 5) * 100;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#141417] border border-cyan-500/50 rounded-2xl p-6 max-w-lg w-full shadow-[0_20px_60px_rgba(0,0,0,0.9)] relative overflow-hidden">
        
        {/* Top 5-Second Countdown Bar (Active ONLY after TTS finishes) */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-zinc-800">
          <div
            className={`h-full transition-all ease-linear ${
              isTTSPlaying ? 'bg-amber-400 animate-pulse' : 'bg-cyan-400 duration-1000'
            }`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Header with Live Pulsing Mic Indicator */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center border transition-all ${
              isTTSPlaying
                ? 'bg-amber-950/80 border-amber-500/40 text-amber-300'
                : 'bg-cyan-950 border-cyan-400 text-cyan-300 shadow-[0_0_15px_rgba(6,182,212,0.4)]'
            }`}>
              {isTTSPlaying ? (
                <Volume2 className="w-5 h-5 animate-pulse" />
              ) : (
                <Mic className="w-5 h-5 animate-bounce text-cyan-200" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
                  Voice Disambiguation
                </h3>
                {/* Live Pulsing Mic Badge */}
                {isListeningActive && !isTTSPlaying && (
                  <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400 text-cyan-300 text-[10px] font-mono font-bold flex items-center gap-1 animate-pulse">
                    <Radio className="w-3 h-3 text-cyan-400" />
                    MIC OPEN (SAY REPLY)
                  </span>
                )}
                {isTTSPlaying && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400 text-amber-300 text-[10px] font-mono font-bold flex items-center gap-1 animate-pulse">
                    SPEAKING PROMPT...
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-400">
                {isTTSPlaying ? 'Audio prompt playing in Indian English...' : 'Listening for your hands-free reply...'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className={`text-2xl font-black font-mono font-tabular ${
              isTTSPlaying ? 'text-amber-400' : 'text-cyan-400'
            }`}>
              {isTTSPlaying ? 'WAIT' : `${secondsRemaining}s`}
            </span>
          </div>
        </div>

        {/* Spoken Question Banner */}
        <div className="p-4 rounded-xl bg-[#0E0E12] border border-cyan-500/30 mb-5">
          <p className="text-xs font-mono uppercase text-cyan-400/80 mb-1">
            TTS Clarification Prompt:
          </p>
          <p className="text-lg font-bold text-white leading-snug">
            "{ambiguity.question}"
          </p>
        </div>

        {/* Option Cards (Shopkeeper can say option name, press 1/2, or click) */}
        <div className="space-y-3 mb-5">
          {ambiguity.options?.map((opt, idx) => (
            <button
              key={opt.value}
              onClick={() => onSelectOption(opt.value)}
              className="w-full p-4 rounded-xl bg-[#18181D] hover:bg-cyan-950/40 border border-white/10 hover:border-cyan-400/60 transition-all duration-200 flex items-center justify-between text-left group"
            >
              <div className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-lg bg-zinc-800 group-hover:bg-cyan-900 group-hover:text-cyan-200 text-zinc-300 font-mono text-xs font-bold flex items-center justify-center border border-white/10">
                  {idx + 1}
                </span>
                <div>
                  <div className="text-sm font-bold text-white group-hover:text-cyan-200">
                    {opt.label}
                  </div>
                  {opt.detail && (
                    <div className="text-xs text-zinc-400 font-mono mt-0.5">
                      {opt.detail}
                    </div>
                  )}
                </div>
              </div>

              <div className="text-xs font-mono text-cyan-400 group-hover:opacity-100 transition-opacity flex items-center gap-1 font-semibold">
                <span>Say "{opt.label.split(' ')[0]}"</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </button>
          ))}
        </div>

        {/* Footer Zero-Interruption notice */}
        <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between text-xs text-zinc-500">
          <span>Zero-Interruption: If ignored for 5s, parks to Needs Review.</span>
          <button
            onClick={onCancel}
            className="text-zinc-400 hover:text-white font-mono underline underline-offset-2"
          >
            Dismiss
          </button>
        </div>

      </div>
    </div>
  );
};
