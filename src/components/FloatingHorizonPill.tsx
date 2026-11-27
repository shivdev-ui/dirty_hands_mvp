import React from 'react';

interface FloatingHorizonPillProps {
  isVisible: boolean;
  restingCanvasRef: React.RefObject<HTMLCanvasElement>;
  onClick: () => void;
}

export const FloatingHorizonPill: React.FC<FloatingHorizonPillProps> = ({
  isVisible,
  restingCanvasRef,
  onClick,
}) => {
  return (
    <div
      id="resting-pill-wrap"
      className={`resting-pill-wrap ${!isVisible ? 'hidden-down' : ''}`}
    >
      <button
        className="resting-pill"
        onClick={onClick}
        aria-label="Open Gemini Live Voice Interface"
      >
        <div className="resting-orb-ring">
          <canvas
            id="orb-resting"
            ref={restingCanvasRef}
            width={88}
            height={88}
            style={{ width: '44px', height: '44px' }}
          ></canvas>
        </div>
        <span className="resting-label">
          <strong>Hold Space</strong> or tap to speak · Wispr Flow
        </span>
        <span className="kbd-hint">SPACE</span>
      </button>
    </div>
  );
};
