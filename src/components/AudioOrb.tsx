import React, { useEffect, useRef, useState } from 'react';
import { VoiceState } from '../types';
import { Footprints, Sparkles, Key, Radio } from 'lucide-react';
import { generateVisualTokens, extractLiveEntities, getGroqApiKey, setGroqApiKey } from '../utils/nlpParser';

interface Props {
  voiceState: VoiceState;
  isFootPedalPressed: boolean;
  onPedalDown: () => void;
  onPedalUp: () => void;
  currentTranscript: string;
  interimTranscript: string;
  onTriggerSpecDemo: () => void;
  onTriggerManojDemo: () => void;
  onTriggerShriHariDemo: () => void;
  silenceProgress: number;
}

export const AudioOrb: React.FC<Props> = ({
  voiceState,
  isFootPedalPressed,
  onPedalDown,
  onPedalUp,
  currentTranscript,
  interimTranscript,
  onTriggerSpecDemo,
  onTriggerManojDemo,
  onTriggerShriHariDemo,
  silenceProgress,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const [groqKeyModal, setGroqKeyModal] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState(getGroqApiKey());

  // Initialize Web Audio API Analyser for real microphone volume
  useEffect(() => {
    let active = true;

    if (voiceState === 'LISTENING') {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        navigator.mediaDevices
          .getUserMedia({ audio: true })
          .then(stream => {
            if (!active) {
              stream.getTracks().forEach(t => t.stop());
              return;
            }
            mediaStreamRef.current = stream;
            const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
            const ctx = new AudioCtx();
            audioContextRef.current = ctx;

            const source = ctx.createMediaStreamSource(stream);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 64;
            analyser.smoothingTimeConstant = 0.65;
            source.connect(analyser);
            analyserRef.current = analyser;
          })
          .catch(() => {
            // Simulated voice wave if mic access is not granted or in non-mic environment
          });
      }
    } else {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach(t => t.stop());
        mediaStreamRef.current = null;
      }
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close().catch(() => {});
        audioContextRef.current = null;
      }
      analyserRef.current = null;
    }

    return () => {
      active = false;
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach(t => t.stop());
      }
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close().catch(() => {});
      }
    };
  }, [voiceState]);

  // Centerpiece 68px Audio-Reactive Glowing Orb Canvas Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    let phase = 0;
    const freqData = new Uint8Array(32);

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const centerX = canvas.width / 2;
      const centerY = canvas.height / 2;
      const baseRadius = 34; // 68px center core (radius = 34px)

      phase += 0.05;

      // Extract real audio amplitude from AnalyserNode or generate organic rhythm
      let volume = 0;
      if (analyserRef.current) {
        analyserRef.current.getByteFrequencyData(freqData);
        let sum = 0;
        for (let i = 0; i < freqData.length; i++) {
          sum += freqData[i];
        }
        volume = sum / (freqData.length * 255);
      } else if (voiceState === 'LISTENING') {
        volume = 0.35 + 0.35 * Math.sin(phase * 3.5) * Math.cos(phase * 1.8);
      }

      // Determine palette & intensity
      let coreColor = '#475569';
      let auraColor = 'rgba(100, 116, 139, ';
      let ringColor = 'rgba(148, 163, 184, ';

      if (voiceState === 'LISTENING') {
        coreColor = '#06B6D4'; // Vibrant Cyan
        auraColor = 'rgba(6, 182, 212, ';
        ringColor = 'rgba(34, 211, 238, ';
      } else if (voiceState === 'DISAMBIGUATING_PARTY' || voiceState === 'DISAMBIGUATING_ITEM' || voiceState === 'AWAITING_APPROVAL') {
        coreColor = '#F59E0B'; // Warm Amber Breathing
        auraColor = 'rgba(245, 158, 11, ';
        ringColor = 'rgba(251, 191, 36, ';
      } else if (voiceState === 'COMMITTING') {
        coreColor = '#10B981'; // Emerald Flash
        auraColor = 'rgba(16, 185, 129, ';
        ringColor = 'rgba(52, 211, 153, ';
      }

      // 1. Outermost Ambient Radiant Bloom
      const bloomRadius = baseRadius + (voiceState === 'LISTENING' ? 36 + volume * 28 : 16 + Math.sin(phase) * 6);
      const bloomGrad = ctx.createRadialGradient(centerX, centerY, baseRadius * 0.5, centerX, centerY, bloomRadius);
      bloomGrad.addColorStop(0, auraColor + (voiceState === 'LISTENING' ? (0.4 + volume * 0.4).toFixed(2) : '0.25') + ')');
      bloomGrad.addColorStop(1, auraColor + '0)');
      ctx.fillStyle = bloomGrad;
      ctx.beginPath();
      ctx.arc(centerX, centerY, bloomRadius, 0, Math.PI * 2);
      ctx.fill();

      // 2. Audio-Reactive Harmonic Pulse Rings
      const ringCount = voiceState === 'LISTENING' ? 3 : 2;
      for (let i = 1; i <= ringCount; i++) {
        const ringExpansion = (i * 12) + (voiceState === 'LISTENING' ? volume * 22 * i : Math.sin(phase + i) * 4);
        const r = baseRadius + ringExpansion;
        ctx.beginPath();
        ctx.arc(centerX, centerY, r, 0, Math.PI * 2);
        ctx.strokeStyle = ringColor + (0.6 - i * 0.18).toFixed(2) + ')';
        ctx.lineWidth = voiceState === 'LISTENING' ? 2 + volume * 2.5 : 1.5;
        ctx.stroke();
      }

      // 3. Audio Surface Ripples when listening
      if (voiceState === 'LISTENING') {
        ctx.beginPath();
        const steps = 40;
        for (let i = 0; i <= steps; i++) {
          const angle = (i / steps) * Math.PI * 2;
          const ripple = Math.sin(angle * 8 + phase * 4) * (4 + volume * 9);
          const currentR = baseRadius + ripple;
          const x = centerX + Math.cos(angle) * currentR;
          const y = centerY + Math.sin(angle) * currentR;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fillStyle = auraColor + (0.7 + volume * 0.3).toFixed(2) + ')';
        ctx.fill();
      }

      // 4. Centerpiece 68px Core with High-Luminance Radial Glow
      const coreGrad = ctx.createRadialGradient(
        centerX - 8,
        centerY - 8,
        2,
        centerX,
        centerY,
        baseRadius
      );
      if (voiceState === 'LISTENING') {
        coreGrad.addColorStop(0, '#E0F2FE');
        coreGrad.addColorStop(0.3, '#38BDF8');
        coreGrad.addColorStop(1, '#0284C7');
      } else if (voiceState === 'DISAMBIGUATING_PARTY' || voiceState === 'DISAMBIGUATING_ITEM' || voiceState === 'AWAITING_APPROVAL') {
        coreGrad.addColorStop(0, '#FEF3C7');
        coreGrad.addColorStop(0.3, '#F59E0B');
        coreGrad.addColorStop(1, '#B45309');
      } else if (voiceState === 'COMMITTING') {
        coreGrad.addColorStop(0, '#D1FAE5');
        coreGrad.addColorStop(0.3, '#10B981');
        coreGrad.addColorStop(1, '#047857');
      } else {
        coreGrad.addColorStop(0, '#94A3B8');
        coreGrad.addColorStop(0.4, '#475569');
        coreGrad.addColorStop(1, '#1E293B');
      }

      ctx.beginPath();
      ctx.arc(centerX, centerY, baseRadius, 0, Math.PI * 2);
      ctx.fillStyle = coreGrad;
      ctx.shadowColor = coreColor;
      ctx.shadowBlur = voiceState === 'LISTENING' ? 28 + volume * 20 : 14;
      ctx.fill();
      ctx.shadowBlur = 0;

      animId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animId);
    };
  }, [voiceState]);

  const activeText = currentTranscript || interimTranscript;
  const visualTokens = generateVisualTokens(activeText);
  const liveEntities = extractLiveEntities(activeText);
  const hasGroq = Boolean(getGroqApiKey());

  return (
    <div className="w-full shrink-0 border-t border-white/[0.08] bg-[#0C0C10]/95 backdrop-blur-xl px-6 py-2.5 select-none flex flex-col items-center z-20">
      
      {/* Floating Command Pill: Docked neatly above the controls, never covering the column cards! */}
      {activeText && (
        <div className="w-full max-w-4xl mx-auto mb-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <div className="bg-[#141418] border border-cyan-500/30 rounded-xl p-3 shadow-2xl relative overflow-hidden">
            
            {/* Top Auto-Submit 1.2s Silence Countdown Bar */}
            {voiceState === 'LISTENING' && silenceProgress > 0 && (
              <div className="absolute top-0 left-0 right-0 h-1 bg-zinc-800">
                <div 
                  className="h-full bg-cyan-400 transition-all duration-100 ease-linear"
                  style={{ width: `${silenceProgress}%` }}
                />
              </div>
            )}

            <div className="flex items-center justify-between text-xs mb-1.5">
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${
                  voiceState === 'LISTENING' ? 'bg-cyan-400 animate-ping' :
                  voiceState === 'AWAITING_APPROVAL' ? 'bg-amber-400 animate-pulse' :
                  'bg-emerald-400'
                }`} />
                <span className="font-mono uppercase tracking-wider text-zinc-300 font-semibold text-[11px]">
                  {voiceState === 'LISTENING' ? 'Live Dictation (Wispr Flow Push-to-Talk)' :
                   voiceState === 'PARSING' ? (hasGroq ? 'Groq LLaMA-3.3-70B Primary Brain' : 'Smart Hinglish Engine') :
                   voiceState === 'AWAITING_APPROVAL' ? 'Credit Warning Confirmation' :
                   'Single-Breath Speech Stream'}
                </span>
              </div>

              <div className="flex items-center gap-2 font-mono text-[10px] text-zinc-400">
                <span className="text-cyan-400 font-semibold">● Party: Cyan</span>
                <span className="text-white font-semibold">● Item: White</span>
                <span className="text-emerald-400 font-semibold">● Cash: Emerald</span>
                <span className="text-amber-400 font-semibold">● Udhaar: Amber</span>
              </div>
            </div>

            {/* Entity Highlighting in Real Time in the transcript */}
            <div className="text-base font-medium text-zinc-100 leading-snug font-sans">
              {visualTokens.map((token, idx) => {
                if (token.type === 'correction') {
                  return (
                    <span key={idx} className="inline-flex items-center mx-1 px-1.5 py-0.2 rounded bg-amber-500/20 border border-amber-500/30">
                      <span className="line-through decoration-red-400 decoration-2 font-bold text-amber-200 text-sm">
                        {token.text}
                      </span>
                      <span className="ml-1 text-[8px] font-mono bg-red-500 text-white px-1 rounded uppercase">
                        {token.badgeLabel}
                      </span>
                    </span>
                  );
                }
                if (token.type === 'party') {
                  return (
                    <span key={idx} className="text-cyan-400 font-bold px-1 rounded bg-cyan-950/40 border border-cyan-500/30">
                      {token.text}
                    </span>
                  );
                }
                if (token.type === 'cash') {
                  return (
                    <span key={idx} className="text-emerald-400 font-bold px-1 rounded bg-emerald-950/40 border border-emerald-500/30">
                      {token.text}
                    </span>
                  );
                }
                if (token.type === 'udhaar') {
                  return (
                    <span key={idx} className="text-amber-400 font-bold px-1 rounded bg-amber-950/40 border border-amber-500/30">
                      {token.text}
                    </span>
                  );
                }
                if (token.type === 'item') {
                  return (
                    <span key={idx} className="text-white font-bold underline decoration-white/30">
                      {token.text}
                    </span>
                  );
                }
                return <span key={idx}>{token.text}</span>;
              })}
            </div>

            {/* Requirement 3: Live detected entity pills in real time WHILE the user is speaking! */}
            <div className="mt-2 pt-2 border-t border-white/[0.08] flex items-center flex-wrap gap-2 text-xs font-mono">
              <span className="text-zinc-500 text-[10px] uppercase font-bold flex items-center gap-1">
                <Radio className="w-3 h-3 text-cyan-400 animate-pulse" />
                Live Entities:
              </span>

              {liveEntities.party ? (
                <span className="px-2 py-0.5 rounded-md bg-cyan-950 border border-cyan-400 text-cyan-200 font-bold">
                  Party: {liveEntities.party}
                </span>
              ) : (
                <span className="text-zinc-600 italic text-[11px]">Party pending...</span>
              )}

              {liveEntities.items.map((it, idx) => (
                <span key={idx} className="px-2 py-0.5 rounded-md bg-zinc-800 border border-white/20 text-white font-semibold">
                  {it.qty} × {it.name}
                </span>
              ))}

              {liveEntities.cashPaid !== undefined && (
                <span className="px-2 py-0.5 rounded-md bg-emerald-950 border border-emerald-400 text-emerald-300 font-bold">
                  Cash Paid: -₹{liveEntities.cashPaid}
                </span>
              )}

              {liveEntities.hasUdhaar && (
                <span className="px-2 py-0.5 rounded-md bg-amber-950 border border-amber-400 text-amber-300 font-bold">
                  Udhaar: Rest on Credit
                </span>
              )}
            </div>

          </div>
        </div>
      )}

      {/* Dock Controls: Foot Pedal Button + 68px Centerpiece Orb + Scenario Demos */}
      <div className="w-full max-w-4xl mx-auto flex items-center justify-between gap-4">
        
        {/* Left: Foot Pedal Trigger Button */}
        <div className="flex items-center gap-2">
          <button
            onMouseDown={onPedalDown}
            onMouseUp={onPedalUp}
            onTouchStart={onPedalDown}
            onTouchEnd={onPedalUp}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl font-mono text-xs font-bold transition-all select-none border ${
              isFootPedalPressed
                ? 'bg-cyan-500 text-black border-cyan-400 shadow-[0_0_20px_rgba(6,182,212,0.6)] scale-95'
                : 'bg-[#18181D] hover:bg-zinc-800 text-zinc-300 border-white/10 hover:border-cyan-500/50'
            }`}
            title="Press and hold or tap Spacebar"
          >
            <Footprints className={`w-4 h-4 ${isFootPedalPressed ? 'text-black animate-spin' : 'text-cyan-400'}`} />
            <span>{isFootPedalPressed ? 'PEDAL DOWN (HOLDING)' : 'PEDAL READY [SPACE]'}</span>
          </button>

          {/* Groq Key Config Pill */}
          <button
            onClick={() => setGroqKeyModal(true)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-mono font-medium transition-colors ${
              hasGroq 
                ? 'bg-purple-950/40 border-purple-500/40 text-purple-300 hover:bg-purple-900/50' 
                : 'bg-zinc-900 border-white/10 text-zinc-400 hover:text-zinc-200'
            }`}
            title="Configure Groq API Key (llama-3.3-70b-versatile)"
          >
            <Key className="w-3.5 h-3.5" />
            <span>{hasGroq ? 'Groq LLaMA Active' : 'Hinglish Engine'}</span>
          </button>
        </div>

        {/* Center: Centerpiece 68px Audio-Reactive Glowing Orb (No static mic icon!) */}
        <div
          onClick={() => {
            if (voiceState === 'LISTENING') onPedalUp();
            else onPedalDown();
          }}
          className="relative cursor-pointer group flex items-center justify-center -my-3"
          title="Click to toggle or hold foot pedal"
        >
          <canvas
            ref={canvasRef}
            width={140}
            height={140}
            className="w-[90px] h-[90px] block transform group-hover:scale-105 transition-transform"
          />
        </div>

        {/* Right: Quick Demo Scenarios */}
        <div className="flex items-center gap-2">
          
          {/* Manoj Demo (Hindi Numbers + Opener Stripping) */}
          <button
            onClick={onTriggerManojDemo}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1C1C22] hover:bg-zinc-800 border border-white/10 text-xs font-semibold text-cyan-300 hover:text-white transition-all shadow-sm"
            title="Test: Suna bhai aapane Manoj ne 16 inch Jay Patta ek aur do boss oil filter liya, 500 diya baki udhar"
          >
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            <span>Manoj (Hindi Numbers)</span>
          </button>

          {/* Unseen Generic Hinglish ("Shri Hari Ne ₹40 ki dibbi") */}
          <button
            onClick={onTriggerShriHariDemo}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#18181E] hover:bg-zinc-800 border border-white/10 text-xs font-semibold text-zinc-300 hover:text-white transition-all shadow-sm"
            title="Test arbitrary Hinglish: 'Shri Hari Ne ₹40 ki dibbi Lekar Gaya Udhar per'"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Shri Hari (₹40 Dibbi)</span>
          </button>

          {/* Core Spec Swap Scenario */}
          <button
            onClick={onTriggerSpecDemo}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-950/50 hover:bg-cyan-900/60 border border-cyan-500/40 text-cyan-200 text-xs font-semibold transition-all shadow-sm"
            title="Test Spec Scenario: Suresh 14->16 swap + 2->3 filters + ₹500 cash"
          >
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            <span>Spec Swap (Suresh)</span>
          </button>

        </div>

      </div>

      {/* Groq API Key Modal */}
      {groqKeyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-[#141418] border border-white/15 rounded-2xl p-6 max-w-md w-full shadow-2xl">
            <h3 className="text-base font-bold text-white mb-2 flex items-center gap-2">
              <Key className="w-4 h-4 text-purple-400" />
              Groq API Key (llama-3.3-70b-versatile)
            </h3>
            <p className="text-xs text-zinc-400 mb-4 leading-relaxed">
              When configured, Dirty-Hands routes fast messy dictations to Groq's high-speed <code className="text-purple-300">llama-3.3-70b-versatile</code> for strict structured JSON extraction. If blank or offline, it seamlessly runs on the local Smart Hinglish engine.
            </p>

            <input
              type="password"
              placeholder="gsk_..."
              value={apiKeyInput}
              onChange={e => setApiKeyInput(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-white text-xs font-mono mb-4 focus:outline-none focus:border-purple-400"
            />

            <div className="flex items-center justify-end gap-2.5">
              <button
                onClick={() => setGroqKeyModal(false)}
                className="px-4 py-2 rounded-lg text-xs text-zinc-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setGroqApiKey(apiKeyInput);
                  setGroqKeyModal(false);
                }}
                className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold font-mono transition-colors"
              >
                Save Key
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
