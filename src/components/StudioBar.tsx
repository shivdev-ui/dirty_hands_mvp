import React from 'react';
import { StudioView } from '../types';
import { useTheme } from '../context/ThemeContext';

interface StudioBarProps {
  currentView: StudioView;
  onViewChange: (view: StudioView) => void;
  isDemoRunning: boolean;
  onToggleDemo: () => void;
  onOpenScenarios: () => void;
  onOpenSettings: () => void;
}

export const StudioBar: React.FC<StudioBarProps> = ({
  currentView,
  onViewChange,
  isDemoRunning,
  onToggleDemo,
  onOpenScenarios,
  onOpenSettings,
}) => {
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="studio-bar">
      <div className="brand-cluster">
        <div className="brand-wordmark">
          <span className="brand-mark">DH</span>
          <span className="txt">Dirty-Hands</span>
        </div>
        <div className="wispr-status">
          <span className="live-dot"></span>
          <span>Wispr Flow Connected</span>
        </div>
      </div>

      <div className="studio-segment" role="tablist" aria-label="Device View Switcher">
        <button
          id="view-btn-desktop"
          className={`segment-btn ${currentView === 'desktop' ? 'active' : ''}`}
          onClick={() => onViewChange('desktop')}
          role="tab"
          aria-selected={currentView === 'desktop'}
        >
          Desktop Counter
        </button>
        <button
          id="view-btn-mobile"
          className={`segment-btn ${currentView === 'mobile' ? 'active' : ''}`}
          onClick={() => onViewChange('mobile')}
          role="tab"
          aria-selected={currentView === 'mobile'}
        >
          Mobile App
        </button>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        {/* Judge Test Cases Drawer Button */}
        <button
          onClick={onOpenScenarios}
          className="demo-ghost-btn"
          style={{ borderColor: 'rgba(56, 189, 248, 0.35)', color: 'var(--text-primary)' }}
          title="Open Hackathon Judge Test Cases"
        >
          <span>🎯</span>
          <span>Test Scenarios</span>
        </button>

        {/* Play Choreographed Live Demo Button */}
        <button
          id="play-demo-btn"
          className={`demo-ghost-btn ${isDemoRunning ? 'playing' : ''}`}
          onClick={onToggleDemo}
          title="Play choreographed end-to-end voice demo"
        >
          <svg id="play-demo-icon" width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
            {isDemoRunning ? (
              <rect x="6" y="6" width="12" height="12" rx="2" />
            ) : (
              <polygon points="6 4 20 12 6 20 6 4" />
            )}
          </svg>
          <span id="play-demo-label">{isDemoRunning ? 'Playing Demo…' : 'Play Live Demo'}</span>
        </button>

        {/* Dark / Light Theme Toggle */}
        <button
          onClick={toggleTheme}
          className="demo-ghost-btn"
          style={{ padding: '7px 10px' }}
          title={theme === 'dark' ? 'Switch to Ceramic Light Mode' : 'Switch to Obsidian Dark Mode'}
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="5" />
              <line x1="12" y1="1" x2="12" y2="3" />
              <line x1="12" y1="21" x2="12" y2="23" />
              <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
              <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
              <line x1="1" y1="12" x2="3" y2="12" />
              <line x1="21" y1="12" x2="23" y2="12" />
              <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
              <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          )}
        </button>

        {/* Settings Modal Button */}
        <button
          onClick={onOpenSettings}
          className="demo-ghost-btn"
          style={{ padding: '7px 10px' }}
          title="Open Settings (API Keys & Database)"
          aria-label="Open settings"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>
      </div>
    </header>
  );
};
