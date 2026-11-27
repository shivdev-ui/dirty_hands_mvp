import React from 'react';
import { ScreenType } from '../types';

interface NavRailProps {
  currentScreen: ScreenType;
  onScreenChange: (screen: ScreenType) => void;
  reviewCount: number;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  onResetState: () => void;
}

export const NavRail: React.FC<NavRailProps> = ({
  currentScreen,
  onScreenChange,
  reviewCount,
  audioEnabled,
  onToggleAudio,
  onResetState,
}) => {
  return (
    <nav className="nav-rail" aria-label="Counter OS Navigation">
      <div className="rail-group">
        <button
          className={`rail-btn ${currentScreen === 'counter' ? 'active' : ''}`}
          data-screen="counter"
          onClick={() => onScreenChange('counter')}
          aria-label="Counter Home"
        >
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
          </svg>
          <span className="rail-tooltip">Counter</span>
        </button>

        <button
          className={`rail-btn ${currentScreen === 'inventory' ? 'active' : ''}`}
          data-screen="inventory"
          onClick={() => onScreenChange('inventory')}
          aria-label="Inventory"
        >
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
            <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
            <line x1="12" y1="22.08" x2="12" y2="12" />
          </svg>
          <span className="rail-tooltip">Inventory</span>
        </button>

        <button
          className={`rail-btn ${currentScreen === 'parties' ? 'active' : ''}`}
          data-screen="parties"
          onClick={() => onScreenChange('parties')}
          aria-label="Parties Udhaar"
        >
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
          <span className="rail-tooltip">Parties</span>
        </button>

        <button
          className={`rail-btn ${currentScreen === 'review' ? 'active' : ''}`}
          data-screen="review"
          onClick={() => onScreenChange('review')}
          aria-label="Needs Review Queue"
        >
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <span className={`rail-badge ${reviewCount === 0 ? 'zero' : ''}`}>
            {reviewCount}
          </span>
          <span className="rail-tooltip">Review Queue</span>
        </button>
      </div>

      <div className="rail-group">
        <button
          id="audio-btn"
          className="rail-btn"
          onClick={onToggleAudio}
          aria-label="Toggle Voice Replies"
        >
          {audioEnabled ? (
            <svg id="audio-on-svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
            </svg>
          ) : (
            <svg id="audio-off-svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
              <line x1="23" y1="9" x2="17" y2="15" />
              <line x1="17" y1="9" x2="23" y2="15" />
            </svg>
          )}
          <span className="rail-tooltip">{audioEnabled ? 'Voice & Chimes On' : 'Voice & Chimes Muted'}</span>
        </button>

        <button
          className="rail-btn"
          onClick={onResetState}
          aria-label="Reset Counter State"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="1 4 1 10 7 10" />
            <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
          </svg>
          <span className="rail-tooltip">Reset Demo Data</span>
        </button>
      </div>
    </nav>
  );
};
