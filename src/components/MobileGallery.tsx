import React, { useState } from 'react';
import {
  AppState,
  MobileTab,
  Phone2VoiceState,
} from '../types';
import { formatINR } from '../utils/format';

interface MobileGalleryProps {
  appState: AppState;
  phone2State: Phone2VoiceState;
  onSetPhone2State: (state: Phone2VoiceState) => void;
  onCyclePhone2State: () => void;
  onApproveReview: (id: string) => void;
  onDismissReview: (id: string) => void;
  mobMiniCanvasRef: React.RefObject<HTMLCanvasElement>;
  mobSheetCanvasRef: React.RefObject<HTMLCanvasElement>;
  p2CanvasRef: React.RefObject<HTMLCanvasElement>;
  onCommitMobileDemo: () => void;
}

export const MobileGallery: React.FC<MobileGalleryProps> = ({
  appState,
  phone2State,
  onSetPhone2State,
  onCyclePhone2State,
  onApproveReview,
  onDismissReview,
  mobMiniCanvasRef,
  mobSheetCanvasRef,
  p2CanvasRef,
  onCommitMobileDemo,
}) => {
  const [activeMobileTab, setActiveMobileTab] = useState<MobileTab>('counter');
  const [isMobSheetOpen, setIsMobSheetOpen] = useState<boolean>(false);
  const [mobSheetStep, setMobSheetStep] = useState<'dictating' | 'warning'>('dictating');

  const { cash, udhaar, inventory, parties, stream, reviews } = appState;
  const lowStockCount = inventory.filter((s) => s.stock < 5).length;

  const tabTitles: Record<MobileTab, string> = {
    counter: 'Counter',
    stock: 'Inventory',
    parties: 'Parties',
    review: 'Review Queue',
  };

  const handleOpenMobileLive = () => {
    setMobSheetStep('dictating');
    setIsMobSheetOpen(true);
  };

  const handleAdvanceMobSheet = () => {
    if (mobSheetStep === 'dictating') {
      setMobSheetStep('warning');
    } else {
      onCommitMobileDemo();
      setIsMobSheetOpen(false);
    }
  };

  return (
    <section id="mobile-view" className="mobile-gallery">
      <div className="gallery-intro">
        <h2 className="gallery-title">Dirty-Hands Mobile Counter OS</h2>
        <p className="gallery-sub">
          Synchronized live with your desktop ledger. Inspect the interactive pocket Counter OS
          on the left and the full-bleed Gemini Live voice experience on the right.
        </p>
      </div>

      <div className="phones-stage">
        {/* =====================================================================
             PHONE 1: INTERACTIVE MOBILE COUNTER & INVENTORY OS
             ===================================================================== */}
        <div className="phone-column">
          <div className="phone-caption-label">
            <span className="live-dot"></span>
            <span>Live Mobile Counter OS · Tap orb to speak</span>
          </div>

          <div className="phone-device">
            <div className="phone-screen">
              <div className="phone-statusbar">
                <span>7:56</span>
                <div className="phone-island"></div>
                <span className="tabular" style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                  5G
                </span>
              </div>

              <div className="mob-header">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span
                    id="mob-screen-title"
                    style={{
                      fontFamily: 'var(--font-sans)',
                      fontSize: '16px',
                      fontWeight: 600,
                      letterSpacing: '-0.02em',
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
                    <span className="live-dot" style={{ width: '5px', height: '5px' }}></span> Wispr Flow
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
                    <span id="mob-kpi-udhaar" className="mob-kpi-val">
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
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '13.5px', fontWeight: 500, color: 'var(--text-primary)' }}>
                          {tx.party}
                        </div>
                        <div
                          style={{
                            fontSize: '11.5px',
                            color: 'var(--text-secondary)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            marginTop: '2px',
                          }}
                        >
                          {tx.summary}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        {tx.udhaarDelta > 0 && (
                          <div
                            className="tabular c-amber"
                            style={{ fontSize: '12.5px', fontWeight: 600 }}
                          >
                            +{formatINR(tx.udhaarDelta)}
                          </div>
                        )}
                        {tx.cashDelta > 0 && (
                          <div className="tabular c-emerald" style={{ fontSize: '11.5px' }}>
                            +{formatINR(tx.cashDelta)} cash
                          </div>
                        )}
                      </div>
                    </div>
                  ))}

                {activeMobileTab === 'stock' &&
                  [...inventory]
                    .sort((a, b) => a.stock - b.stock)
                    .map((s) => {
                      const low = s.stock < 5;
                      return (
                        <div key={s.id} className="mob-row">
                          <div style={{ minWidth: 0 }}>
                            <div
                              style={{
                                fontSize: '13px',
                                fontWeight: 500,
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                              }}
                            >
                              <span className={`status-dot ${low ? 'rose' : 'emerald'}`}></span>
                              <span
                                style={{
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
                              fontWeight: 600,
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
                        <div style={{ fontSize: '13.5px', fontWeight: 500 }}>{p.name}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                          {p.overdueDays > 0 ? `Overdue ${p.overdueDays}d` : `Limit ${formatINR(p.limit)}`}
                        </div>
                      </div>
                      <div
                        className="tabular"
                        style={{
                          fontSize: '13.5px',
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
                        padding: '38px 10px',
                        fontSize: '12.5px',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      All caught up — zero parked items.
                    </div>
                  ) : (
                    reviews.map((r) => (
                      <div
                        key={r.id}
                        className="mob-row"
                        style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '8px' }}
                      >
                        <span style={{ fontSize: '11px', color: 'var(--amber)' }}>{r.reason}</span>
                        <div
                          style={{
                            fontSize: '12.5px',
                            color: 'var(--text-primary)',
                            lineHeight: 1.45,
                          }}
                          dangerouslySetInnerHTML={{ __html: `“${r.quoteHtml}”` }}
                        ></div>
                        <div style={{ display: 'flex', gap: '8px', width: '100%' }}>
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

              {/* Floating Mini Gemini Live Orb above Bottom Nav */}
              <button
                className="mob-floating-orb-btn"
                onClick={handleOpenMobileLive}
                aria-label="Launch Voice Inside Mobile Preview"
              >
                <canvas
                  id="orb-mob-mini"
                  ref={mobMiniCanvasRef}
                  width={84}
                  height={84}
                  style={{ width: '42px', height: '42px' }}
                ></canvas>
              </button>

              {/* Clean 4-Tab Mobile Bottom Bar */}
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
                </button>
              </div>

              {/* Interactive In-Phone Gemini Live Sheet */}
              <div className={`mob-live-sheet ${isMobSheetOpen ? 'open' : ''}`}>
                <div
                  id="mob-sheet-aurora"
                  className="p2-aurora"
                  style={{
                    background:
                      mobSheetStep === 'dictating'
                        ? 'radial-gradient(circle at 50% 85%, rgba(59,130,246,0.55), rgba(168,85,247,0.3) 45%, transparent 72%)'
                        : 'radial-gradient(circle at 50% 85%, rgba(245,158,11,0.58), rgba(251,146,60,0.34) 45%, transparent 72%)',
                  }}
                ></div>
                <div style={{ position: 'relative', zIndex: 4, textAlign: 'center' }}>
                  <div
                    style={{
                      fontSize: '11px',
                      letterSpacing: '0.06em',
                      textTransform: 'uppercase',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {mobSheetStep === 'dictating'
                      ? 'Listening · Wispr Flow'
                      : 'Overdue Credit Pushback'}
                  </div>
                  <div
                    className="p2-caption"
                    style={{ fontSize: '18px' }}
                    dangerouslySetInnerHTML={{
                      __html:
                        mobSheetStep === 'dictating'
                          ? '“Suresh swap 14&quot;→16&quot; JAI patta, add <span class="entity-strike">2</span><span class="entity-bold">3</span> Bosch filters, <span class="entity-cash">500 cash</span>, rest <span class="entity-udhaar">udhaar</span>.”'
                          : '“Suresh Auto has <span class="c-amber">₹14,200</span> overdue. Approve <span class="entity-bold">+₹620</span>?”',
                    }}
                  ></div>
                  <div
                    style={{
                      marginTop: '18px',
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'center',
                      gap: '8px',
                    }}
                  >
                    {mobSheetStep === 'dictating' ? (
                      <button
                        className="glass-chip"
                        style={{ padding: '8px 14px', fontSize: '12px' }}
                        onClick={handleAdvanceMobSheet}
                      >
                        Resolve →
                      </button>
                    ) : (
                      <>
                        <button
                          className="glass-chip primary-amber"
                          style={{ padding: '8px 14px', fontSize: '12px' }}
                          onClick={handleAdvanceMobSheet}
                        >
                          Haan, Approve
                        </button>
                        <button
                          className="glass-chip"
                          style={{ padding: '8px 12px', fontSize: '12px' }}
                          onClick={() => setIsMobSheetOpen(false)}
                        >
                          Cancel
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div
                  style={{
                    position: 'relative',
                    zIndex: 4,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '18px',
                  }}
                >
                  <canvas
                    id="orb-mob-sheet"
                    ref={mobSheetCanvasRef}
                    width={192}
                    height={192}
                    style={{ width: '96px', height: '96px', cursor: 'pointer' }}
                    onClick={handleAdvanceMobSheet}
                  ></canvas>
                  <div style={{ display: 'flex', gap: '36px' }}>
                    <button
                      className="gemini-circle-btn"
                      onClick={handleAdvanceMobSheet}
                      title="Next Step"
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                        <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                      </svg>
                    </button>
                    <button
                      className="gemini-circle-btn close-red"
                      onClick={() => setIsMobSheetOpen(false)}
                      title="Close"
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

        {/* =====================================================================
             PHONE 2: FULL-SCREEN GEMINI LIVE IMMERSIVE VOICE SHOWCASE
             ===================================================================== */}
        <div className="phone-column">
          <div className="phone-caption-label">
            <span>Full-Screen Gemini Live Voice Mode</span>
          </div>

          <div className="phone-device">
            <div className="phone-screen p2-screen">
              <div className="phone-statusbar">
                <span>7:56</span>
                <div className="phone-island"></div>
                <span className="tabular" style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                  5G
                </span>
              </div>

              {/* Dynamic Rising Gemini Live Bottom Glow */}
              <div
                id="p2-aurora"
                className="p2-aurora"
                style={{
                  background:
                    phone2State === 'listening'
                      ? 'radial-gradient(circle at 50% 85%, rgba(56,189,248,0.54), rgba(99,102,241,0.40) 42%, rgba(168,85,247,0.24) 64%, transparent 80%)'
                      : phone2State === 'disambiguate'
                      ? 'radial-gradient(circle at 50% 85%, rgba(99,102,241,0.52), rgba(56,189,248,0.34) 44%, transparent 78%)'
                      : 'radial-gradient(circle at 50% 85%, rgba(245,158,11,0.58), rgba(251,146,60,0.40) 44%, rgba(253,224,71,0.20) 66%, transparent 80%)',
                }}
              ></div>

              <div className="p2-content">
                <div style={{ width: '100%' }}>
                  <div
                    id="p2-kicker"
                    style={{
                      fontSize: '11px',
                      fontWeight: 500,
                      letterSpacing: '0.07em',
                      textTransform: 'uppercase',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {phone2State === 'listening'
                      ? 'Listening · Single Breath'
                      : phone2State === 'disambiguate'
                      ? 'Clarifying Identity · Mic Open'
                      : 'Overdue Credit Pushback'}
                  </div>
                  <div
                    id="p2-caption"
                    className="p2-caption"
                    dangerouslySetInnerHTML={{
                      __html:
                        phone2State === 'listening'
                          ? '“Arre, <span class="entity-u">Suresh</span> returned 14&quot; JAI patta, swap 16&quot;, add <span class="entity-strike">2</span><span class="entity-bold">3</span> Bosch filters, <span class="entity-cash">500 cash</span>, rest <span class="entity-udhaar">udhaar</span>.”'
                          : phone2State === 'disambiguate'
                          ? '“Suresh Auto or Suresh Kumar?”'
                          : '“Heads up — <span class="entity-bold">Suresh Auto</span> has <span class="c-amber">₹14,200</span> overdue. Still approve <span class="entity-bold">₹620</span>?”',
                    }}
                  ></div>

                  <div id="p2-extra" style={{ marginTop: '16px' }}>
                    {phone2State === 'disambiguate' && (
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '8px',
                          alignItems: 'center',
                        }}
                      >
                        <div className="glass-chip" style={{ padding: '8px 16px', fontSize: '12.5px' }}>
                          Suresh Auto <span className="chip-meta c-amber">₹14,200</span>
                        </div>
                        <div className="glass-chip" style={{ padding: '8px 16px', fontSize: '12.5px' }}>
                          Suresh Kumar <span className="chip-meta c-emerald">₹0</span>
                        </div>
                      </div>
                    )}
                    {phone2State === 'warning' && (
                      <div
                        style={{
                          display: 'inline-flex',
                          gap: '8px',
                          padding: '7px 14px',
                          borderRadius: '999px',
                          background: 'rgba(13,15,20,0.68)',
                          border: '1px solid rgba(255,255,255,0.09)',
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
                        <span className="c-amber">+₹620</span>
                      </div>
                    )}
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '12px',
                    marginBottom: '8px',
                  }}
                >
                  <canvas
                    id="orb-p2-showcase"
                    ref={p2CanvasRef}
                    width={224}
                    height={224}
                    style={{ width: '112px', height: '112px' }}
                  ></canvas>
                  <span
                    id="p2-subhint"
                    style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}
                  >
                    {phone2State === 'listening'
                      ? 'Wispr Flow noise gate active'
                      : phone2State === 'disambiguate'
                      ? '5s hands-free window · No touch needed'
                      : 'Say “Haan, approve” or ignore to park'}
                  </span>
                </div>
              </div>

              {/* Minimal Circular Mic & Close Controls */}
              <div className="p2-controls">
                <button
                  className="gemini-circle-btn"
                  onClick={onCyclePhone2State}
                  title="Cycle Voice State"
                >
                  <svg
                    width="20"
                    height="20"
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
                  </svg>
                </button>
                <button
                  className="gemini-circle-btn close-red"
                  onClick={() => onSetPhone2State('listening')}
                  title="Reset State"
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            </div>
          </div>

          {/* Clean 3-State Showcase Switcher Directly Beneath Phone 2 */}
          <div className="p2-state-switcher" role="group" aria-label="Phone 2 Voice State">
            <button
              className={`p2-state-btn ${phone2State === 'listening' ? 'active' : ''}`}
              onClick={() => onSetPhone2State('listening')}
            >
              Listening
            </button>
            <button
              className={`p2-state-btn ${phone2State === 'disambiguate' ? 'active' : ''}`}
              onClick={() => onSetPhone2State('disambiguate')}
            >
              Disambiguate
            </button>
            <button
              className={`p2-state-btn ${phone2State === 'warning' ? 'active' : ''}`}
              onClick={() => onSetPhone2State('warning')}
            >
              Credit Warning
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
