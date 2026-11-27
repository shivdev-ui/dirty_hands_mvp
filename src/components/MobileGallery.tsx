import React, { useState } from 'react';
import {
  AppState,
  MobileTab,
  Phone2VoiceState,
} from '../types';
import { formatINR } from '../utils/format';

interface MobileGalleryProps {
  appState: AppState;
  phone2State?: Phone2VoiceState;
  onSetPhone2State?: (state: Phone2VoiceState) => void;
  onCyclePhone2State?: () => void;
  onApproveReview: (id: string) => void;
  onDismissReview: (id: string) => void;
  mobMiniCanvasRef: React.RefObject<HTMLCanvasElement>;
  mobSheetCanvasRef: React.RefObject<HTMLCanvasElement>;
  p2CanvasRef?: React.RefObject<HTMLCanvasElement>;
  onCommitMobileDemo: () => void;
  onStartLiveVoice?: () => void;
  onSubmitCustomCommand?: (cmd: string) => void;
}

export const MobileGallery: React.FC<MobileGalleryProps> = ({
  appState,
  onApproveReview,
  onDismissReview,
  mobMiniCanvasRef,
  mobSheetCanvasRef,
  onCommitMobileDemo,
  onStartLiveVoice,
  onSubmitCustomCommand,
}) => {
  const [activeMobileTab, setActiveMobileTab] = useState<MobileTab>('counter');
  const [isMobSheetOpen, setIsMobSheetOpen] = useState<boolean>(false);
  const [mobSheetStep, setMobSheetStep] = useState<'dictating' | 'warning'>('dictating');
  const [mobCustomInput, setMobCustomInput] = useState<string>('');
  const [isMobInputVisible, setIsMobInputVisible] = useState<boolean>(false);

  const { cash, udhaar, inventory, parties, stream, reviews } = appState;
  const lowStockCount = inventory.filter((s) => s.stock < 5).length;

  const tabTitles: Record<MobileTab, string> = {
    counter: 'Counter Ledger',
    stock: 'Inventory & Alerts',
    parties: 'Parties & Khata',
    review: 'Review Queue',
  };

  const handleOpenMobileLive = () => {
    setMobSheetStep('dictating');
    setIsMobSheetOpen(true);
    if (onStartLiveVoice) {
      onStartLiveVoice();
    }
  };

  const handleAdvanceMobSheet = () => {
    if (mobSheetStep === 'dictating') {
      setMobSheetStep('warning');
    } else {
      onCommitMobileDemo();
      setIsMobSheetOpen(false);
    }
  };

  const handleCustomMobileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mobCustomInput.trim()) {
      if (onSubmitCustomCommand) {
        onSubmitCustomCommand(mobCustomInput.trim());
      }
      setMobCustomInput('');
      setIsMobSheetOpen(false);
      setIsMobInputVisible(false);
    }
  };

  return (
    <section id="mobile-view" className="mobile-gallery">
      {/* Editorial Header */}
      <div className="gallery-intro">
        <h2 className="gallery-title">Dirty-Hands Mobile Counter OS</h2>
        <p className="gallery-sub">
          Pocket POS designed for grease-covered hands. Live synchronized with the counter database with
          ambient gradient spill bar and Wispr Flow voice dictation.
        </p>
      </div>

      {/* SINGLE CENTERED WORKING MOBILE PHONE CONTAINER */}
      <div className="single-phone-stage">
        <div className="phone-column">
          <div className="phone-caption-label">
            <span className="live-dot"></span>
            <span>Live Mobile Counter OS · Tap spill bar or orb to speak</span>
          </div>

          <div className="phone-device">
            <div className="phone-screen">
              {/* iOS / Titanium Status Bar */}
              <div className="phone-statusbar">
                <span>9:41</span>
                <div className="phone-island"></div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <span className="tabular" style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>
                    5G
                  </span>
                  <svg width="14" height="10" viewBox="0 0 24 14" fill="currentColor" style={{ opacity: 0.8 }}>
                    <rect x="1" y="1" width="19" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
                    <rect x="3" y="3" width="13" height="8" rx="1" />
                    <path d="M22 5v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </div>
              </div>

              {/* Mobile Top Header with Live Counter KPIs */}
              <div className="mob-header">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span
                    id="mob-screen-title"
                    style={{
                      fontFamily: 'var(--font-sans)',
                      fontSize: '15px',
                      fontWeight: 600,
                      letterSpacing: '-0.02em',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {tabTitles[activeMobileTab]}
                  </span>
                  <span
                    style={{
                      fontSize: '11px',
                      color: 'var(--text-muted)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                  >
                    <span className="live-dot" style={{ width: '6px', height: '6px' }}></span> Wispr Flow
                  </span>
                </div>

                <div className="mob-kpis">
                  <div className="mob-kpi">
                    <span className="mob-kpi-lbl">Cash</span>
                    <span id="mob-kpi-cash" className="mob-kpi-val c-emerald">
                      {formatINR(cash)}
                    </span>
                  </div>
                  <div className="mob-kpi">
                    <span className="mob-kpi-lbl">Udhaar</span>
                    <span id="mob-kpi-udhaar" className="mob-kpi-val c-amber">
                      {formatINR(udhaar)}
                    </span>
                  </div>
                  <div className="mob-kpi">
                    <span className="mob-kpi-lbl">Low Stock</span>
                    <span id="mob-kpi-low" className="mob-kpi-val c-rose">
                      {lowStockCount} SKU
                    </span>
                  </div>
                </div>
              </div>

              {/* Dynamic Scrollable Mobile Body */}
              <div id="mob-body" className="mob-body">
                {activeMobileTab === 'counter' &&
                  stream.map((tx) => (
                    <div key={tx.id} className="mob-row">
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-primary)' }}>
                            {tx.party}
                          </span>
                          {tx.fresh && (
                            <span
                              style={{
                                fontSize: '9px',
                                padding: '1px 5px',
                                borderRadius: '4px',
                                background: 'rgba(56, 189, 248, 0.2)',
                                color: 'var(--accent-cyan)',
                                fontWeight: 600,
                              }}
                            >
                              NEW
                            </span>
                          )}
                        </div>
                        <div
                          style={{
                            fontSize: '11.5px',
                            color: 'var(--text-secondary)',
                            marginTop: '2px',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {tx.summary}
                        </div>
                        <div
                          style={{
                            fontSize: '10.5px',
                            color: 'var(--text-muted)',
                            marginTop: '3px',
                            fontFamily: 'var(--font-mono)',
                          }}
                        >
                          {tx.time} · {tx.id}
                        </div>
                      </div>

                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        {tx.cashDelta > 0 && (
                          <div className="tabular c-emerald" style={{ fontSize: '12px', fontWeight: 600 }}>
                            +{formatINR(tx.cashDelta)} cash
                          </div>
                        )}
                        {tx.udhaarDelta > 0 && (
                          <div className="tabular c-amber" style={{ fontSize: '13.5px', fontWeight: 600, marginTop: '2px' }}>
                            +{formatINR(tx.udhaarDelta)} udhaar
                          </div>
                        )}
                        {tx.cashDelta === 0 && tx.udhaarDelta === 0 && (
                          <div className="tabular" style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                            ₹0
                          </div>
                        )}
                      </div>
                    </div>
                  ))}

                {activeMobileTab === 'stock' &&
                  inventory.map((s) => {
                    const low = s.stock < 5;
                    return (
                      <div
                        key={s.id}
                        className="mob-row"
                        style={{
                          background: low ? 'rgba(239, 68, 68, 0.05)' : undefined,
                          borderColor: low ? 'rgba(239, 68, 68, 0.22)' : undefined,
                        }}
                      >
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            {low && (
                              <span
                                style={{
                                  fontSize: '9.5px',
                                  padding: '1px 5px',
                                  borderRadius: '4px',
                                  background: 'rgba(239, 68, 68, 0.2)',
                                  color: 'var(--rose)',
                                  fontWeight: 600,
                                }}
                              >
                                LOW
                              </span>
                            )}
                            <span
                              style={{
                                fontSize: '13px',
                                fontWeight: 500,
                                color: low ? 'var(--rose)' : 'var(--text-primary)',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {s.name}
                            </span>
                          </div>
                          <div
                            className="deva"
                            style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}
                          >
                            {s.hi} · {formatINR(s.rate)}
                          </div>
                        </div>
                        <div
                          className="tabular"
                          style={{
                            fontSize: '16px',
                            fontWeight: 700,
                            color: low ? 'var(--rose)' : 'var(--text-primary)',
                          }}
                        >
                          {s.stock}
                        </div>
                      </div>
                    );
                  })}

                {activeMobileTab === 'parties' &&
                  parties.map((p) => (
                    <div key={p.id} className="mob-row">
                      <div>
                        <div style={{ fontSize: '13.5px', fontWeight: 500, color: 'var(--text-primary)' }}>
                          {p.name}
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                          {p.overdueDays > 0 ? (
                            <span className="c-amber">Overdue {p.overdueDays} days</span>
                          ) : (
                            <span>Limit {formatINR(p.limit)}</span>
                          )}
                        </div>
                      </div>
                      <div
                        className="tabular"
                        style={{
                          fontSize: '14px',
                          fontWeight: 600,
                          color:
                            p.overdueDays >= 15
                              ? 'var(--amber)'
                              : p.balance === 0
                              ? 'var(--emerald)'
                              : 'var(--text-primary)',
                        }}
                      >
                        {formatINR(p.balance)}
                      </div>
                    </div>
                  ))}

                {activeMobileTab === 'review' &&
                  (reviews.length === 0 ? (
                    <div
                      style={{
                        textAlign: 'center',
                        padding: '42px 14px',
                        fontSize: '12.5px',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <div style={{ fontSize: '24px', marginBottom: '8px' }}>✓</div>
                      All caught up — zero parked review items.
                    </div>
                  ) : (
                    reviews.map((r) => (
                      <div
                        key={r.id}
                        className="mob-row"
                        style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '8px' }}
                      >
                        <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--amber)' }}>
                          ⚠ {r.reason}
                        </span>
                        <div
                          style={{
                            fontSize: '12.5px',
                            color: 'var(--text-primary)',
                            lineHeight: 1.45,
                          }}
                          dangerouslySetInnerHTML={{ __html: `“${r.quoteHtml}”` }}
                        ></div>
                        <div style={{ display: 'flex', gap: '8px', width: '100%', marginTop: '4px' }}>
                          <button
                            className="btn-primary-soft"
                            style={{ flex: 1, padding: '6px 10px', fontSize: '11.5px' }}
                            onClick={() => onApproveReview(r.id)}
                          >
                            Approve
                          </button>
                          <button
                            className="ghost-action"
                            style={{ padding: '6px 10px', fontSize: '11.5px' }}
                            onClick={() => onDismissReview(r.id)}
                          >
                            Dismiss
                          </button>
                        </div>
                      </div>
                    ))
                  ))}
              </div>

              {/* =====================================================================
                  AMBIENT GRADIENT SPILL AURORA & FLOATING VOICE SPILL BAR
                  ===================================================================== */}
              {/* 1. Ambient Liquid Gradient Light Spill rising from bottom */}
              <div className="mob-spill-aurora" aria-hidden="true"></div>

              {/* 2. Floating Liquid Gradient Voice Spill Bar */}
              <div
                className="mob-voice-spill-bar"
                onClick={handleOpenMobileLive}
                role="button"
                tabIndex={0}
                aria-label="Tap to speak or open Wispr Flow voice dictation"
              >
                <div className="mob-spill-orb-wrap">
                  <canvas
                    id="orb-mob-mini"
                    ref={mobMiniCanvasRef}
                    width={76}
                    height={76}
                    style={{ width: '36px', height: '36px' }}
                  ></canvas>
                </div>

                <div className="mob-spill-text">
                  <span className="mob-spill-title">Tap to Speak · Wispr Flow</span>
                  <span className="mob-spill-sub">Fast Code-Mixed Hinglish</span>
                </div>

                <div className="mob-spill-badge">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                  </svg>
                  <span className="mob-spill-live-dot"></span>
                </div>
              </div>

              {/* Clean 4-Tab Mobile Bottom Navigation Dock */}
              <div className="mob-bottom-dock">
                <button
                  className={`mob-tab ${activeMobileTab === 'counter' ? 'active' : ''}`}
                  onClick={() => setActiveMobileTab('counter')}
                >
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M3 12l9-9 9 9" />
                    <path d="M5 10v10h14V10" />
                  </svg>
                  <span>Counter</span>
                </button>
                <button
                  className={`mob-tab ${activeMobileTab === 'stock' ? 'active' : ''}`}
                  onClick={() => setActiveMobileTab('stock')}
                >
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M21 16V8l-9-5-9 5v8l9 5 9-5z" />
                  </svg>
                  <span>Stock</span>
                </button>
                <button
                  className={`mob-tab ${activeMobileTab === 'parties' ? 'active' : ''}`}
                  onClick={() => setActiveMobileTab('parties')}
                >
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <circle cx="9" cy="7" r="4" />
                    <path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2" />
                  </svg>
                  <span>Parties</span>
                </button>
                <button
                  className={`mob-tab ${activeMobileTab === 'review' ? 'active' : ''}`}
                  onClick={() => setActiveMobileTab('review')}
                  style={{ position: 'relative' }}
                >
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <circle cx="12" cy="12" r="9" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
                  <span>Review</span>
                  {reviews.length > 0 && (
                    <span
                      style={{
                        position: 'absolute',
                        top: '1px',
                        right: '10px',
                        width: '6px',
                        height: '6px',
                        borderRadius: '50%',
                        background: 'var(--amber)',
                      }}
                    ></span>
                  )}
                </button>
              </div>

              {/* =====================================================================
                  INTERACTIVE IN-PHONE GEMINI LIVE SHEET (WITH VIBRANT AURORAS)
                  ===================================================================== */}
              <div className={`mob-live-sheet ${isMobSheetOpen ? 'open' : ''}`}>
                {/* Dynamic Multi-Blob Rising Atmospheric Auroras */}
                <div
                  id="mob-sheet-aurora"
                  className="mob-sheet-aurora-wrap"
                  style={{
                    background:
                      mobSheetStep === 'dictating'
                        ? 'radial-gradient(circle at 50% 90%, rgba(56, 189, 248, 0.65), rgba(129, 140, 248, 0.45) 45%, rgba(192, 132, 252, 0.3) 70%, transparent 85%)'
                        : 'radial-gradient(circle at 50% 90%, rgba(245, 158, 11, 0.70), rgba(251, 146, 60, 0.48) 45%, rgba(253, 224, 71, 0.25) 70%, transparent 85%)',
                  }}
                >
                  <div className="mob-aurora-blob b1"></div>
                  <div className="mob-aurora-blob b2"></div>
                </div>

                {/* Top Sheet Bar */}
                <div style={{ position: 'relative', zIndex: 6, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div
                    style={{
                      fontSize: '11px',
                      letterSpacing: '0.06em',
                      textTransform: 'uppercase',
                      color: 'var(--text-secondary)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <span className="live-dot" style={{ width: '6px', height: '6px' }}></span>
                    <span>
                      {mobSheetStep === 'dictating'
                        ? 'Live Dictation · Wispr Flow'
                        : 'Overdue Credit Pushback'}
                    </span>
                  </div>

                  <button
                    onClick={() => setIsMobInputVisible((prev) => !prev)}
                    className="ghost-action"
                    style={{ padding: '4px 8px', fontSize: '11px', borderRadius: '6px' }}
                    title="Type custom command"
                  >
                    {isMobInputVisible ? 'Voice' : 'Type'}
                  </button>
                </div>

                {/* Spoken Text / Prompt */}
                <div style={{ position: 'relative', zIndex: 6, textAlign: 'center', margin: 'auto 0' }}>
                  {isMobInputVisible ? (
                    <form onSubmit={handleCustomMobileSubmit} style={{ marginTop: '10px' }}>
                      <input
                        type="text"
                        value={mobCustomInput}
                        onChange={(e) => setMobCustomInput(e.target.value)}
                        placeholder='Try: "Manoj 2 Bosch oil filter cash pe diya"'
                        style={{
                          width: '100%',
                          padding: '10px 14px',
                          borderRadius: '12px',
                          background: 'rgba(255,255,255,0.08)',
                          border: '1px solid rgba(255,255,255,0.18)',
                          color: 'var(--text-primary)',
                          fontSize: '13px',
                          outline: 'none',
                        }}
                      />
                      <button
                        type="submit"
                        className="btn-primary-soft"
                        style={{ width: '100%', marginTop: '8px', padding: '8px 12px', fontSize: '12px' }}
                      >
                        Submit Command
                      </button>
                    </form>
                  ) : (
                    <>
                      <div
                        className="p2-caption"
                        style={{ fontSize: '17px', lineHeight: 1.45 }}
                        dangerouslySetInnerHTML={{
                          __html:
                            mobSheetStep === 'dictating'
                              ? '“Arre Suresh returned 14&quot; JAI patta, swap 16&quot;, add <span class="entity-strike">2</span><span class="entity-bold">3</span> Bosch filters, <span class="entity-cash">500 cash</span>, rest <span class="entity-udhaar">udhaar</span>.”'
                              : '“Heads up — <span class="entity-bold">Suresh Auto</span> has <span class="c-amber">₹14,200</span> overdue. Approve <span class="entity-bold">+₹620</span>?”',
                        }}
                      ></div>

                      {mobSheetStep === 'warning' && (
                        <div
                          style={{
                            display: 'inline-flex',
                            gap: '8px',
                            marginTop: '12px',
                            padding: '6px 12px',
                            borderRadius: '999px',
                            background: 'rgba(13,15,20,0.68)',
                            border: '1px solid rgba(255,255,255,0.12)',
                            fontFamily: 'var(--font-mono)',
                            fontSize: '11px',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          <span>+₹400</span>
                          <span>·</span>
                          <span>+₹720</span>
                          <span>·</span>
                          <span className="c-emerald">-₹500</span>
                          <span>→</span>
                          <span className="c-amber" style={{ fontWeight: 600 }}>+₹620</span>
                        </div>
                      )}

                      <div
                        style={{
                          marginTop: '16px',
                          display: 'flex',
                          flexWrap: 'wrap',
                          justifyContent: 'center',
                          gap: '8px',
                        }}
                      >
                        {mobSheetStep === 'dictating' ? (
                          <button
                            className="glass-chip"
                            style={{ padding: '8px 16px', fontSize: '12px' }}
                            onClick={handleAdvanceMobSheet}
                          >
                            Resolve Command →
                          </button>
                        ) : (
                          <>
                            <button
                              className="glass-chip primary-amber"
                              style={{ padding: '8px 16px', fontSize: '12px' }}
                              onClick={handleAdvanceMobSheet}
                            >
                              Haan, Approve ₹620
                            </button>
                            <button
                              className="glass-chip"
                              style={{ padding: '8px 14px', fontSize: '12px' }}
                              onClick={() => setIsMobSheetOpen(false)}
                            >
                              Cancel
                            </button>
                          </>
                        )}
                      </div>
                    </>
                  )}
                </div>

                {/* Central Audio-Reactive Fluid Canvas Orb & Action Icons */}
                <div
                  style={{
                    position: 'relative',
                    zIndex: 6,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '16px',
                    paddingBottom: '8px',
                  }}
                >
                  <canvas
                    id="orb-mob-sheet"
                    ref={mobSheetCanvasRef}
                    width={200}
                    height={200}
                    style={{ width: '100px', height: '100px', cursor: 'pointer' }}
                    onClick={handleAdvanceMobSheet}
                    title="Tap orb to advance or commit"
                  ></canvas>

                  <div style={{ display: 'flex', gap: '32px' }}>
                    <button
                      className="gemini-circle-btn"
                      onClick={handleAdvanceMobSheet}
                      title="Next Step"
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                      </svg>
                    </button>
                    <button
                      className="gemini-circle-btn close-red"
                      onClick={() => setIsMobSheetOpen(false)}
                      title="Close Voice Sheet"
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <line x1="18" y1="6" x2="6" y2="18" />
                        <line x1="6" y1="6" x2="18" y2="18" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
