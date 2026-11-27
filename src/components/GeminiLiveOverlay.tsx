import React, { useState } from 'react';
import { LiveStep } from '../types';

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
  onClose,
  onAdvanceStep,
  onToggleRealMic,
  onSubmitCustomCommand,
}) => {
  const [isCustomBarOpen, setIsCustomBarOpen] = useState<boolean>(false);
  const [customInputValue, setCustomInputValue] = useState<string>('');

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (customInputValue.trim()) {
      onSubmitCustomCommand(customInputValue.trim());
      setCustomInputValue('');
      setIsCustomBarOpen(false);
    }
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
          <span id="live-mode-label">Gemini Live · Wispr Flow</span>
        </div>

        <div className="live-controls-right">
          <button
            id="real-mic-btn"
            className={`live-icon-btn ${realMicActive ? 'active' : ''}`}
            onClick={onToggleRealMic}
            title="Use Live Microphone (Web Audio + Speech)"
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
            title="Type or Wispr-dictate any custom Hinglish command"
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

        {/* Custom Hinglish Command Input Bar */}
        <form
          id="custom-command-bar"
          className={`custom-command-bar ${isCustomBarOpen ? 'open' : ''}`}
          onSubmit={handleCustomSubmit}
        >
          <input
            id="custom-command-input"
            type="text"
            className="custom-command-input"
            placeholder='Try: "Manoj took 1 16-inch JAI patta and 2 Bosch filters, paid 500 cash, rest udhaar"'
            autoComplete="off"
            value={customInputValue}
            onChange={(e) => setCustomInputValue(e.target.value)}
          />
          <button type="submit" className="custom-send-btn">
            Parse
          </button>
        </form>

        {/* Hero 120px Liquid Circular Gradient Orb + 5s Listening Ring */}
        <div
          className="hero-orb-stage"
          onClick={onAdvanceStep}
          title="Tap orb to advance voice step"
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
