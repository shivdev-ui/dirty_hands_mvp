import React from 'react';

interface UndoPillProps {
  isVisible: boolean;
  secondsLeft: number;
  onUndo: () => void;
}

export const UndoPill: React.FC<UndoPillProps> = ({
  isVisible,
  secondsLeft,
  onUndo,
}) => {
  return (
    <div
      id="undo-pill"
      className={`undo-floating-pill ${isVisible ? 'visible' : ''}`}
      style={{ display: isVisible ? 'flex' : 'none' }}
    >
      <span
        className="kpi-dot emerald"
        style={{ animation: 'pulse 1s infinite' }}
      ></span>
      <span
        id="undo-pill-text"
        style={{
          fontSize: '13px',
          color: 'var(--text-primary)',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
        }}
      >
        <span>
          🎙️ Listening: Say <strong>"Undo"</strong> or press <strong>[SPACE]</strong>
        </span>
        <span
          id="undo-sec"
          className="tabular"
          style={{ color: 'var(--accent-amber)', fontWeight: 600 }}
        >
          ({secondsLeft}s)
        </span>
      </span>
      <button
        className="undo-btn"
        onClick={onUndo}
        title="Undo transaction (or press Space / Ctrl+Z)"
        style={{ padding: '6px 14px', fontWeight: 600 }}
      >
        Undo ⎵
      </button>
    </div>
  );
};
