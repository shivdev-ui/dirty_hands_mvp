import React, { useEffect, useRef } from 'react';
import { VoiceState } from '../types';
import { Footprints, Mic, Sparkles, Check, AlertCircle } from 'lucide-react';
import { generateVisualTokens, VisualToken } from '../utils/nlpParser';

interface Props {
  voiceState: VoiceState;
  isFootPedalPressed: boolean;
  onPedalDown: () => void;
  onPedalUp: () => void;
  currentTranscript: string;
  interimTranscript: string;
  onTriggerSpecDemo: () => void;
  silenceProgress: number; // 0 to 100% of 1.2s auto-submit timer
}

export const AudioOrb: React.FC<Props> = ({
  voiceState,
  isFootPedalPressed,
  onPedalDown,
  onPedalUp,
  currentTranscript,
  interimTranscript,
  onTriggerSpecDemo,
  silenceProgress,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Audio-reactive visualizer canvas animation
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let phase = 0;

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const centerX = canvas.width / 2;
      const centerY = canvas.height / 2;
      const radius = 38;

      phase += 0.04;

      // Color palette based on state
      let primaryColor = 'rgba(100, 116, 139, 0.4)'; // Slate idle
      let coreColor = '#475569';
      let glowColor = 'rgba(100, 116, 139, 0.2)';

      if (voiceState === 'LISTENING') {
        primaryColor = 'rgba(6, 182, 212, 0.8)'; // Cyan pulsing
        coreColor = '#06B6D4';
        glowColor = 'rgba(6, 182, 212, 0.4)';
      } else if (voiceState === 'DISAMBIGUATING_PARTY' || voiceState === 'AWAITING_APPROVAL') {
        primaryColor = 'rgba(245, 158, 11, 0.9)'; // Amber breathing
        coreColor = '#F59E0B';
        glowColor = 'rgba(245, 158, 11, 0.45)';
      } else if (voiceState === 'COMMITTING') {
        primaryColor = 'rgba(16, 185, 129, 0.9)'; // Emerald commit
        coreColor = '#10B981';
        glowColor = 'rgba(16, 185, 129, 0.5)';
      }

      // Outer breathing aura ring
      const numRings = voiceState === 'LISTENING' ? 4 : 2;
      for (let i = 1; i <= numRings; i++) {
        const ringRadius = radius + i * (12 + Math.sin(phase * 1.5 + i) * 6);
        ctx.beginPath();
        ctx.arc(centerX, centerY, ringRadius, 0, Math.PI * 2);
        ctx.strokeStyle = glowColor;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Live waveform ripples when listening
      if (voiceState === 'LISTENING') {
        ctx.beginPath();
        const points = 36;
        for (let i = 0; i <= points; i++) {
          const angle = (i / points) * Math.PI * 2;
          const wave = Math.sin(angle * 6 + phase * 4) * 8 + Math.cos(angle * 3 - phase * 2) * 5;
          const r = radius + wave;
          const x = centerX + Math.cos(angle) * r;
          const y = centerY + Math.sin(angle) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fillStyle = primaryColor;
        ctx.fill();
      }

      // Inner Core
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
      ctx.fillStyle = coreColor;
      ctx.shadowColor = coreColor;
      ctx.shadowBlur = voiceState === 'LISTENING' ? 24 : 10;
      ctx.fill();
      ctx.shadowBlur = 0;

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [voiceState]);

  // Generate visual tokens with live strikethrough for display
  const activeText = currentTranscript || interimTranscript;
  const visualTokens = generateVisualTokens(activeText);

  return (
    <div className="fixed bottom-6 left-0 right-0 z-40 flex flex-col items-center pointer-events-none px-4">
      
      {/* Floating Command Pill (Transcribes into floating pill, highlights entities & strikes out corrections) */}
      {(activeText || voiceState !== 'IDLE') && (
        <div className="mb-4 pointer-events-auto max-w-3xl w-full mx-auto transition-all duration-300 transform animate-in fade-in slide-in-from-bottom-2">
          <div className="bg-[#141417]/95 backdrop-blur-xl border border-white/15 rounded-2xl p-4 shadow-[0_12px_40px_rgba(0,0,0,0.8)] relative overflow-hidden">
            
            {/* Top Auto-Submit 1.2s Silence Countdown Bar */}
            {voiceState === 'LISTENING' && silenceProgress > 0 && (
              <div className="absolute top-0 left-0 right-0 h-1 bg-zinc-800">
                <div 
                  className="h-full bg-cyan-400 transition-all duration-100 ease-linear"
                  style={{ width: `${silenceProgress}%` }}
                />
              </div>
            )}

            <div className="flex items-center justify-between gap-3 mb-2">
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${
                  voiceState === 'LISTENING' ? 'bg-cyan-400 animate-ping' :
                  voiceState === 'AWAITING_APPROVAL' ? 'bg-amber-400 animate-pulse' :
                  'bg-emerald-400'
                }`} />
                <span className="text-xs font-mono uppercase tracking-wider text-zinc-400 font-semibold">
                  {voiceState === 'LISTENING' ? 'Wispr Flow Push-to-Talk • Live Dictation' :
                   voiceState === 'PARSING' ? 'LLM Strict JSON Extraction • No Arithmetic' :
                   voiceState === 'DISAMBIGUATING_PARTY' ? 'Identity Disambiguation Required' :
                   voiceState === 'AWAITING_APPROVAL' ? 'Deterministic Credit Pushback' :
                   'Single-Breath Command Ready'}
                </span>
              </div>
              
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono text-zinc-500">
                  1.2s pause auto-commits
                </span>
              </div>
            </div>

            {/* Rich Token Display with real-time strikethrough ("2" crossed out to "3") */}
            <div className="text-base sm:text-lg font-medium text-zinc-100 leading-relaxed font-sans">
              {visualTokens.length > 0 ? (
                visualTokens.map((token, idx) => {
                  if (token.type === 'correction') {
                    return (
                      <span key={idx} className="inline-flex items-center mx-1 px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/30">
                        <span className="line-through decoration-red-400 decoration-2 font-bold text-amber-200 text-sm">
                          {token.text}
                        </span>
                        <span className="ml-1 text-[9px] font-mono bg-red-500 text-white px-1 rounded uppercase">
                          CORRECTED
                        </span>
                      </span>
                    );
                  }
                  if (token.type === 'sale' && token.highlightText) {
                    return (
                      <span key={idx} className="mx-1 px-2 py-0.5 rounded-lg bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 font-bold font-mono">
                        {token.text}
                      </span>
                    );
                  }
                  return <span key={idx}>{token.text}</span>;
                })
              ) : (
                <span className="text-zinc-500 italic">
                  Press Foot Pedal (Hold Space) and dictate your messy shop command...
                </span>
              )}
            </div>

            {/* Auto entity tag preview badges */}
            {activeText && (
              <div className="mt-3 pt-2.5 border-t border-white/[0.08] flex flex-wrap items-center gap-2 text-xs">
                <span className="text-zinc-400 text-[11px] font-mono">Detected Entities:</span>
                {activeText.toLowerCase().includes('suresh') && (
                  <span className="px-2 py-0.5 rounded-md bg-purple-950/70 border border-purple-500/40 text-purple-300 font-mono font-medium">
                    Party: Suresh
                  </span>
                )}
                {activeText.toLowerCase().includes('14-inch') && (
                  <span className="px-2 py-0.5 rounded-md bg-rose-950/70 border border-rose-500/40 text-rose-300 font-mono font-medium">
                    Return: 14" Patta (₹1,800)
                  </span>
                )}
                {activeText.toLowerCase().includes('16-inch') && (
                  <span className="px-2 py-0.5 rounded-md bg-cyan-950/70 border border-cyan-500/40 text-cyan-300 font-mono font-medium">
                    Swap: 16" Patta (₹2,200)
                  </span>
                )}
                {(activeText.toLowerCase().includes('bosch') || activeText.toLowerCase().includes('filter')) && (
                  <span className="px-2 py-0.5 rounded-md bg-blue-950/70 border border-blue-500/40 text-blue-300 font-mono font-medium">
                    Item: Bosch Filter (Qty 3)
                  </span>
                )}
                {activeText.toLowerCase().includes('500') && (
                  <span className="px-2 py-0.5 rounded-md bg-emerald-950/70 border border-emerald-500/40 text-emerald-300 font-mono font-medium">
                    Cash: ₹500
                  </span>
                )}
                {activeText.toLowerCase().includes('udhaar') && (
                  <span className="px-2 py-0.5 rounded-md bg-amber-950/70 border border-amber-500/40 text-amber-300 font-mono font-medium">
                    Remainder: Udhaar
                  </span>
                )}
              </div>
            )}

          </div>
        </div>
      )}

      {/* Docked Control Deck: Glowing Orb + Quick Trigger Badges */}
      <div className="pointer-events-auto flex items-center gap-4 bg-[#0E0E12]/90 backdrop-blur-md px-5 py-2.5 rounded-full border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.6)]">
        
        {/* Foot Pedal Simulation Trigger Button */}
        <button
          onMouseDown={onPedalDown}
          onMouseUp={onPedalUp}
          onTouchStart={onPedalDown}
          onTouchEnd={onPedalUp}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-full font-mono text-xs font-bold transition-all select-none ${
            isFootPedalPressed
              ? 'bg-cyan-500 text-black shadow-[0_0_20px_rgba(6,182,212,0.6)] scale-95'
              : 'bg-[#18181D] hover:bg-zinc-800 text-zinc-300 border border-white/10 hover:border-cyan-500/50'
          }`}
          title="Press & hold or use Spacebar on keyboard"
        >
          <Footprints className={`w-4 h-4 ${isFootPedalPressed ? 'text-black animate-spin' : 'text-cyan-400'}`} />
          <span>{isFootPedalPressed ? 'RELEASE PEDAL' : 'HOLD PEDAL [SPACE]'}</span>
        </button>

        {/* Live Audio-Reactive Glowing Orb */}
        <div 
          onClick={() => {
            if (voiceState === 'LISTENING') onPedalUp();
            else onPedalDown();
          }}
          className="relative cursor-pointer group"
          title="Click to toggle or hold foot pedal"
        >
          <canvas
            ref={canvasRef}
            width={120}
            height={120}
            className="w-[74px] h-[74px] block transform group-hover:scale-105 transition-transform"
          />
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <Mic className={`w-6 h-6 transition-colors ${
              voiceState === 'LISTENING' ? 'text-cyan-950 font-bold' :
              voiceState === 'AWAITING_APPROVAL' ? 'text-amber-950 font-bold' :
              'text-white'
            }`} />
          </div>
        </div>

        {/* One-Click Spec Scenario Demo Button */}
        <button
          onClick={onTriggerSpecDemo}
          className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-gradient-to-r from-cyan-950/80 to-blue-950/80 hover:from-cyan-900 hover:to-blue-900 border border-cyan-500/40 text-cyan-200 text-xs font-semibold shadow-sm hover:shadow-[0_0_15px_rgba(6,182,212,0.3)] transition-all"
          title="Simulate prompt sentence with self-correction & foot-pedal"
        >
          <Sparkles className="w-4 h-4 text-cyan-400" />
          <span>Simulate Single-Breath Flow</span>
        </button>

      </div>

    </div>
  );
};
