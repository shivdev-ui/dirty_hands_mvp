import React, { useState, useEffect, useRef } from 'react';
import { LiveStep, LiveEntitiesPreview } from '../types';
import { getGroqApiKey, setGroqApiKey } from '../utils/nlpParser';

interface ChipAction {
  label: string;
  meta?: string;
  metaTone?: 'amber' | 'emerald';
  isPrimaryAmber?: boolean;
  onClick: () => void;
}

interface GeminiLiveOverlayProps {
  isOpen: boolean;
  liveStep: LiveStep;
  captionHtml: string;
  kickerText: string;
  mathStripHtml?: string | null;
  chips: ChipAction[];
  timerHint: string;
  realMicActive: boolean;
  isListeningRingActive: boolean;
  ringProgressFraction: number;
  ringColorHex: string;
  heroCanvasRef: React.RefObject<HTMLCanvasElement>;
  liveTranscript?: string;
  liveEntities?: LiveEntitiesPreview | null;
  speechLang?: 'en-IN' | 'hi-IN';
  onToggleSpeechLang?: () => void;
  onOpenSettings?: () => void;
  onClose: () => void;
  onAdvanceStep: () => void;
  onToggleRealMic: () => void;
  onSubmitCustomCommand: (command: string) => void;
}

export const GeminiLiveOverlay: React.FC<GeminiLiveOverlayProps> = ({
  isOpen,
  liveStep,
  captionHtml,
  kickerText,
  mathStripHtml,
  chips,
  timerHint,
  realMicActive,
  isListeningRingActive,
  ringProgressFraction,
  ringColorHex,
  heroCanvasRef,
  liveTranscript,
  liveEntities,
  speechLang = 'en-IN',
  onToggleSpeechLang,
  onOpenSettings,
  onClose,
  onAdvanceStep,
  onToggleRealMic,
  onSubmitCustomCommand,
}) => {
  const [isCustomBarOpen, setIsCustomBarOpen] = useState<boolean>(true);
  const [customInputValue, setCustomInputValue] = useState<string>('');
  const [showGroqInput, setShowGroqInput] = useState<boolean>(false);
  const [groqKeyInput, setGroqKeyInput] = useState<string>(getGroqApiKey());
  const [keySavedBadge, setKeySavedBadge] = useState<boolean>(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Sync live microphone transcript into the command input in real time!
  useEffect(() => {
    if (liveTranscript) {
      setCustomInputValue(liveTranscript);
    }
  }, [liveTranscript]);

  // Auto-focus input when opened in dictating step (ready for Wispr Flow hotkey or direct typing)
  useEffect(() => {
    if (isOpen && liveStep === 'dictating') {
      setIsCustomBarOpen(true);
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [isOpen, liveStep]);

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (customInputValue.trim()) {
      onSubmitCustomCommand(customInputValue.trim());
      setCustomInputValue('');
    } else {
      // If input was empty but user speaks, advance step
      onAdvanceStep();
    }
  };

  const handleQuickChipClick = (text: string) => {
    setCustomInputValue(text);
    onSubmitCustomCommand(text);
  };

  const isCoolAurora = liveStep === 'dictating' || liveStep === 'disambiguate';
  const isAmberAurora = liveStep === 'pushback';
  const isEmeraldAurora = liveStep === 'commit';

  const circumference = 439.82;
  const strokeOffset = circumference * Math.min(1, Math.max(0, ringProgressFraction));

  return (
    <div
      id="live-overlay"
      className={`live-overlay ${isOpen ? 'open' : ''}`}
      aria-hidden={!isOpen}
    >
      <div className="live-scrim" onClick={onClose}></div>

      {/* Luminous Multi-Layer Floating Atmospheric Bottom Auroras */}
      <div
        id="aurora-cool"
        className={`aurora-layer aurora-cool ${isCoolAurora ? 'active' : ''}`}
      >
        <div className="aurora-blob b1"></div>
        <div className="aurora-blob b2"></div>
        <div className="aurora-blob b3"></div>
      </div>
      <div
        id="aurora-amber"
        className={`aurora-layer aurora-amber ${isAmberAurora ? 'active' : ''}`}
      >
        <div className="aurora-blob b1"></div>
        <div className="aurora-blob b2"></div>
        <div className="aurora-blob b3"></div>
      </div>
      <div
        id="aurora-emerald"
        className={`aurora-layer aurora-emerald ${isEmeraldAurora ? 'active' : ''}`}
      >
        <div className="aurora-blob b1"></div>
        <div className="aurora-blob b2"></div>
      </div>

      {/* Minimal Top Controls inside Live Overlay */}
      <div className="live-top-bar">
        <div className="live-mode-tag">
          <span className="live-dot"></span>
          <span id="live-mode-label">
            {realMicActive ? 'Live Mic Active · Speak Now' : 'Wispr Flow Ready'}
          </span>
        </div>

        <div className="live-controls-right">
          <button
            id="real-mic-btn"
            className={`live-icon-btn ${realMicActive ? 'active' : ''}`}
            onClick={onToggleRealMic}
            title={realMicActive ? 'Mute/Pause Microphone' : 'Start Live Microphone (Web Speech)'}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
              <line x1="12" y1="19" x2="12" y2="23" />
              <line x1="8" y1="23" x2="16" y2="23" />
            </svg>
          </button>
          <button
            id="custom-input-toggle"
            className={`live-icon-btn ${isCustomBarOpen ? 'active' : ''}`}
            onClick={() => setIsCustomBarOpen((prev) => !prev)}
            title="Toggle Wispr Flow / Keyboard Input Bar"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="2" y="4" width="20" height="16" rx="2" />
              <path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10" />
            </svg>
          </button>
          <button
            className="live-icon-btn"
            onClick={onClose}
            title="Close Voice View (Esc)"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      </div>

      {/* Pure Centered Editorial Voice Stage */}
      <div className="live-stage">
        <div id="live-kicker" className="live-kicker">
          {liveStep === 'pushback' && <span className="status-dot amber"></span>}
          {liveStep === 'commit' && <span className="status-dot emerald"></span>}
          {kickerText}
        </div>

        <div
          id="live-caption"
          className="live-caption"
          dangerouslySetInnerHTML={{ __html: captionHtml }}
        ></div>

        {/* Real-time Extracted Entities Ribbon (Party in Cyan #38BDF8, Items in White #FFFFFF, Cash in Emerald #10B981, Udhaar in Amber #F59E0B) */}
        {liveEntities &&
          (liveEntities.party ||
            (liveEntities.items && liveEntities.items.length > 0) ||
            (liveEntities.cashPaid && liveEntities.cashPaid > 0) ||
            liveEntities.hasUdhaar) && (
            <div
              id="live-entity-pills"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                marginTop: '12px',
                marginBottom: '8px',
                animation: 'fadeIn 0.25s ease-out',
              }}
            >
              {liveEntities.party && (
                <div
                  className="live-entity-pill party-pill"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '4px 12px',
                    borderRadius: '9999px',
                    background: 'rgba(56, 189, 248, 0.15)',
                    border: '1px solid rgba(56, 189, 248, 0.45)',
                    color: '#38BDF8',
                    fontSize: '12px',
                    fontWeight: 600,
                    backdropFilter: 'blur(8px)',
                  }}
                >
                  <span style={{ fontSize: '10px', opacity: 0.75, letterSpacing: '0.04em' }}>PARTY</span>
                  <span>{liveEntities.party}</span>
                </div>
              )}

              {liveEntities.items &&
                liveEntities.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="live-entity-pill item-pill"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '4px 12px',
                      borderRadius: '9999px',
                      background: 'rgba(255, 255, 255, 0.12)',
                      border: '1px solid rgba(255, 255, 255, 0.35)',
                      color: '#FFFFFF',
                      fontSize: '12px',
                      fontWeight: 500,
                      backdropFilter: 'blur(8px)',
                    }}
                  >
                    <span style={{ fontSize: '10px', opacity: 0.75, letterSpacing: '0.04em' }}>ITEM</span>
                    <span>
                      {item.qty}× {item.name}
                    </span>
                  </div>
                ))}

              {liveEntities.cashPaid !== undefined && liveEntities.cashPaid > 0 && (
                <div
                  className="live-entity-pill cash-pill"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '4px 12px',
                    borderRadius: '9999px',
                    background: 'rgba(16, 185, 129, 0.15)',
                    border: '1px solid rgba(16, 185, 129, 0.45)',
                    color: '#10B981',
                    fontSize: '12px',
                    fontWeight: 600,
                    backdropFilter: 'blur(8px)',
                  }}
                >
                  <span style={{ fontSize: '10px', opacity: 0.75, letterSpacing: '0.04em' }}>CASH</span>
                  <span>₹{liveEntities.cashPaid.toLocaleString('en-IN')}</span>
                </div>
              )}

              {liveEntities.hasUdhaar && (
                <div
                  className="live-entity-pill udhaar-pill"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '4px 12px',
                    borderRadius: '9999px',
                    background: 'rgba(245, 158, 11, 0.15)',
                    border: '1px solid rgba(245, 158, 11, 0.45)',
                    color: '#F59E0B',
                    fontSize: '12px',
                    fontWeight: 600,
                    backdropFilter: 'blur(8px)',
                  }}
                >
                  <span style={{ fontSize: '10px', opacity: 0.75, letterSpacing: '0.04em' }}>TERMS</span>
                  <span>Udhaar (Credit)</span>
                </div>
              )}
            </div>
          )}

        {/* Optional Horizontal Deterministic Math Strip (Step 3) */}
        {mathStripHtml && (
          <div
            id="live-math-strip"
            className="live-math-strip"
            dangerouslySetInnerHTML={{ __html: mathStripHtml }}
          ></div>
        )}

        {/* Contextual Floating Glass Chips */}
        {chips.length > 0 && (
          <div id="live-chips" className="live-chips">
            {chips.map((chip, idx) => (
              <button
                key={idx}
                className={`glass-chip ${chip.isPrimaryAmber ? 'primary-amber' : ''}`}
                onClick={chip.onClick}
              >
                <span>{chip.label}</span>
                {chip.meta && (
                  <span
                    className={`chip-meta ${
                      chip.metaTone === 'amber' ? 'c-amber' : 'c-emerald'
                    }`}
                  >
                    {chip.meta}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}

        {/* Auto-Focused Wispr Flow & Voice Command Bar */}
        {(isCustomBarOpen || liveStep === 'dictating') && (
          <div style={{ width: '100%', maxWidth: '580px', margin: '14px auto 0' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '6px',
                padding: '0 4px 6px',
                fontSize: '12px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span
                  className="kpi-dot emerald"
                  style={{ animation: realMicActive ? 'pulse 1.2s infinite' : 'none' }}
                ></span>
                <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>
                  {realMicActive
                    ? '🎙️ Microphone Active · Speak in Hinglish or Hindi'
                    : '🎙️ Mic Standby · Click orb or speak'}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <button
                  type="button"
                  onClick={() => setShowGroqInput((prev) => !prev)}
                  className="glass-chip"
                  style={{
                    fontSize: '11px',
                    padding: '2px 8px',
                    borderRadius: '6px',
                    color: getGroqApiKey() ? '#10B981' : '#F59E0B',
                    borderColor: getGroqApiKey() ? 'rgba(16, 185, 129, 0.4)' : 'rgba(245, 158, 11, 0.4)',
                  }}
                  title="Configure Groq API Key for Whisper Large v3 Turbo"
                >
                  {getGroqApiKey() ? '⚡ Whisper Turbo Active' : '🔑 Connect Free Groq Key'}
                </button>
                {onToggleSpeechLang && (
                  <button
                    type="button"
                    onClick={onToggleSpeechLang}
                    className="glass-chip"
                    style={{
                      fontSize: '11px',
                      padding: '2px 8px',
                      borderRadius: '6px',
                      cursor: 'pointer',
                    }}
                    title="Toggle between Indian Hindi and Hinglish speech recognition"
                  >
                    🇮🇳 {speechLang === 'hi-IN' ? 'Hindi (हिन्दी)' : 'Hinglish (en-IN)'} ⇄
                  </button>
                )}
              </div>
            </div>

            {/* Collapsible Inline Groq Key Connection Box */}
            {showGroqInput && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 12px',
                  background: 'rgba(13, 15, 20, 0.95)',
                  border: '1px solid rgba(56, 189, 248, 0.3)',
                  borderRadius: '10px',
                  marginBottom: '10px',
                  animation: 'fadeIn 0.2s ease-out',
                }}
              >
                <input
                  type="password"
                  placeholder="Paste free Groq Key: gsk_..."
                  value={groqKeyInput}
                  onChange={(e) => setGroqKeyInput(e.target.value)}
                  style={{
                    flex: 1,
                    background: 'rgba(0,0,0,0.5)',
                    border: '1px solid rgba(255,255,255,0.15)',
                    borderRadius: '6px',
                    padding: '5px 10px',
                    color: '#fff',
                    fontSize: '12px',
                    fontFamily: 'monospace',
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    setGroqApiKey(groqKeyInput);
                    setKeySavedBadge(true);
                    setTimeout(() => {
                      setKeySavedBadge(false);
                      setShowGroqInput(false);
                    }, 1200);
                  }}
                  className="glass-chip primary-amber"
                  style={{ padding: '5px 12px', fontSize: '11.5px', whiteSpace: 'nowrap' }}
                >
                  {keySavedBadge ? '✓ Saved!' : 'Save Key'}
                </button>
              </div>
            )}

            <form
              id="custom-command-bar"
              className="custom-command-bar open"
              onSubmit={handleCustomSubmit}
            >
              <input
                ref={inputRef}
                id="custom-command-input"
                type="text"
                className="custom-command-input"
                placeholder='Speak now or type: "Chintu ने 2 Bosch oil filter le gaya"'
                autoComplete="off"
                value={customInputValue}
                onChange={(e) => setCustomInputValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.code === 'Space' && !customInputValue.trim()) {
                    // Prevent phantom space insertion and blur so Space acts as Foot-Pedal / Push-To-Talk
                    e.preventDefault();
                    (e.target as HTMLElement).blur();
                  }
                }}
              />
              <button type="submit" className="custom-send-btn">
                Commit / Parse ↵
              </button>
            </form>

            {/* Quick 1-Click Test Prompts during dictation */}
            {liveStep === 'dictating' && (
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                  gap: '6px',
                  marginTop: '10px',
                }}
              >
                <span
                  style={{
                    fontSize: '11px',
                    color: 'var(--text-muted)',
                    alignSelf: 'center',
                    marginRight: '4px',
                  }}
                >
                  Quick test:
                </span>
                <button
                  type="button"
                  onClick={() =>
                    handleQuickChipClick('2 patte leke gaya')
                  }
                  className="glass-chip"
                  style={{
                    padding: '4px 10px',
                    fontSize: '11.5px',
                    borderColor: 'rgba(236, 72, 153, 0.45)',
                    color: '#F472B6',
                    fontWeight: 600,
                  }}
                >
                  2 Patte (Ask Customer)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleQuickChipClick('jay pata leke gaya')
                  }
                  className="glass-chip"
                  style={{
                    padding: '4px 10px',
                    fontSize: '11.5px',
                    borderColor: 'rgba(168, 85, 247, 0.45)',
                    color: '#C084FC',
                    fontWeight: 600,
                  }}
                >
                  Jay Pata (Variant Clarify)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleQuickChipClick('Ramesh ne Tata clutch plate leke gaya')
                  }
                  className="glass-chip"
                  style={{
                    padding: '4px 10px',
                    fontSize: '11.5px',
                    borderColor: 'rgba(239, 68, 68, 0.55)',
                    color: '#F87171',
                    fontWeight: 600,
                  }}
                >
                  Tata Clutch (0 Stock Guard)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleQuickChipClick('Ramesh ne 5 SKF wheel bearing leke gaya')
                  }
                  className="glass-chip"
                  style={{
                    padding: '4px 10px',
                    fontSize: '11.5px',
                    borderColor: 'rgba(245, 158, 11, 0.55)',
                    color: '#FBBF24',
                    fontWeight: 600,
                  }}
                >
                  5 SKF (Partial Stock Guard)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleQuickChipClick('Ramu ka 2 Bosch oil filter udhaar')
                  }
                  className="glass-chip"
                  style={{
                    padding: '4px 10px',
                    fontSize: '11.5px',
                    borderColor: 'rgba(52, 211, 153, 0.45)',
                    color: '#34D399',
                    fontWeight: 600,
                  }}
                >
                  Ramu: 2 Bosch Filters Udhaar
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleQuickChipClick('Chintu ne do Bosch oil filter le gaya udhaar')
                  }
                  className="glass-chip"
                  style={{
                    padding: '4px 10px',
                    fontSize: '11.5px',
                    borderColor: 'rgba(56, 189, 248, 0.45)',
                    color: '#38BDF8',
                    fontWeight: 600,
                  }}
                >
                  Chintu: 2 Bosch Filters Udhaar
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleQuickChipClick('Ramesh ne do patta lekar gaya')
                  }
                  className="glass-chip"
                  style={{
                    padding: '4px 10px',
                    fontSize: '11.5px',
                    borderColor: 'rgba(245, 158, 11, 0.45)',
                    color: '#FBBF24',
                    fontWeight: 600,
                  }}
                >
                  Ramesh: 2 Patta (Clarify)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleQuickChipClick('Manoj ne 2 Bosch oil filter cash pe liya')
                  }
                  className="glass-chip"
                  style={{ padding: '4px 10px', fontSize: '11.5px' }}
                >
                  Manoj: 2 Bosch Filters Cash
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleQuickChipClick('Suresh swap 14 inch with 16 inch patta, 500 cash, rest udhaar')
                  }
                  className="glass-chip"
                  style={{ padding: '4px 10px', fontSize: '11.5px' }}
                >
                  Suresh: Swap + Udhaar
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleQuickChipClick('Shri Hari 40 ki dibbi lekar gaya udhar pe')
                  }
                  className="glass-chip"
                  style={{ padding: '4px 10px', fontSize: '11.5px' }}
                >
                  Shri Hari: ₹40 Dibbi Udhaar
                </button>
              </div>
            )}
          </div>
        )}

        {/* Hero 120px Liquid Circular Gradient Orb + 5s Listening Ring */}
        <div
          className="hero-orb-stage"
          onClick={onAdvanceStep}
          title="Tap orb to advance voice step or commit"
          style={{ cursor: 'pointer' }}
        >
          <svg
            id="listening-ring-svg"
            className={`listening-ring-svg ${isListeningRingActive ? 'visible' : ''}`}
            viewBox="0 0 152 152"
          >
            <circle className="ring-track" cx="76" cy="76" r="70"></circle>
            <circle
              id="listening-ring-progress"
              className="ring-progress"
              cx="76"
              cy="76"
              r="70"
              strokeDasharray={circumference}
              strokeDashoffset={strokeOffset}
              style={{ stroke: ringColorHex }}
            ></circle>
          </svg>
          <canvas
            id="orb-hero"
            ref={heroCanvasRef}
            width={240}
            height={240}
            style={{ width: '120px', height: '120px' }}
          ></canvas>
        </div>

        <div id="live-timer-hint" className="live-timer-hint">
          {timerHint}
        </div>
      </div>
    </div>
  );
};
