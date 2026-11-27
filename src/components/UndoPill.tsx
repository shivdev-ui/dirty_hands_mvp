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
    >
      <span className="kpi-dot emerald"></span>
      <span
        id="undo-pill-text"
        style={{ fontSize: '12.5px', color: 'var(--text-primary)' }}
      >
        Committed · Say "Undo" (<span id="undo-sec" className="tabular">{secondsLeft}</span>s)
      </span>
      <button className="undo-btn" onClick={onUndo}>
        Undo
      </button>
    </div>
  );
};
