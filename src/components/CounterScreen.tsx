import React, { useState } from 'react';
import { InventorySKU, PartyAccount, StreamTransaction, ScreenType } from '../types';
import { formatINR } from '../utils/format';

interface CounterScreenProps {
  cash: number;
  udhaar: number;
  cashCount: number;
  inventory: InventorySKU[];
  parties: PartyAccount[];
  stream: StreamTransaction[];
  onNavigateScreen: (screen: ScreenType) => void;
  onPrintReceipt?: (tx: StreamTransaction) => void;
}

export const CounterScreen: React.FC<CounterScreenProps> = ({
  cash,
  udhaar,
  cashCount,
  inventory,
  parties,
  stream,
  onNavigateScreen,
  onPrintReceipt,
}) => {
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});
  const [expandedAudits, setExpandedAudits] = useState<Record<string, boolean>>({});

  const toggleRow = (id: string) => {
    setExpandedRows((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleAudit = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedAudits((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const lowStockCount = inventory.filter((s) => s.stock < 5).length;
  const activeUdhaarCount = parties.filter((p) => p.balance > 0).length;

  // Stock Watch: low stock (< 5) pinned to top, show top 4 most relevant
  const sortedInv = [...inventory].sort((a, b) => a.stock - b.stock).slice(0, 4);

  // Overdue Udhaar: Suresh Auto & Ramesh Motors (plus any high utilization)
  const watchParties = parties.filter(
    (p) => p.id === 'suresh-auto' || p.id === 'ramesh-motors' || p.id === 'kisan-tractor'
  );

  return (
    <section id="screen-counter" className="screen-pane active">
      {/* Wide Borderless Top Metric Strip */}
      <div className="kpi-strip">
        <div className="kpi-block">
          <div className="kpi-label">
            <span className="kpi-dot emerald"></span>Today's Cash
          </div>
          <div id="desk-kpi-cash" className="kpi-value">
            {formatINR(cash)}
          </div>
          <div id="desk-kpi-cash-sub" className="kpi-sub">
            {cashCount} cash collections today
          </div>
        </div>

        <div className="kpi-block">
          <div className="kpi-label">
            <span className="kpi-dot amber"></span>Total Udhaar
          </div>
          <div id="desk-kpi-udhaar" className="kpi-value">
            {formatINR(udhaar)}
          </div>
          <div id="desk-kpi-udhaar-sub" className="kpi-sub">
            Across {activeUdhaarCount} active accounts
          </div>
        </div>

        <div className="kpi-block">
          <div className="kpi-label">
            <span className="kpi-dot rose"></span>Low Stock
          </div>
          <div
            id="desk-kpi-low"
            className="kpi-value"
            style={{ color: lowStockCount > 1 ? 'var(--rose)' : 'var(--text-primary)' }}
          >
            {lowStockCount}{' '}
            <span style={{ fontSize: '17px', color: 'var(--text-secondary)', fontWeight: 400 }}>
              {lowStockCount === 1 ? 'SKU' : 'SKUs'}
            </span>
          </div>
          <div id="desk-kpi-low-sub" className="kpi-sub">
            Below 5-unit safety floor
          </div>
        </div>
      </div>

      {/* Asymmetrical 2-Pane Body */}
      <div className="counter-grid">
        {/* Left ~65%: Live Activity Stream */}
        <div className="activity-pane">
          <div className="section-header">
            <h2 className="section-title">Live Activity Stream</h2>
            <span id="stream-count-meta" className="section-meta">
              {stream.length} entries · Click any row for math &amp; audit trail
            </span>
          </div>

          <div id="desktop-stream-list" className="stream-list">
            {stream.map((tx) => {
              const isOpen = !!expandedRows[tx.id];
              const auditOpen = !!expandedAudits[tx.id];
              const freshClass = tx.fresh ? 'fresh-highlight' : '';

              return (
                <div key={tx.id} className={`stream-row-wrap ${isOpen ? 'expanded' : ''} ${freshClass}`}>
                  <button className="stream-row" onClick={() => toggleRow(tx.id)}>
                    <div style={{ minWidth: 0 }}>
                      <div className="stream-party-line">
                        <span className="stream-party">{tx.party}</span>
                        <span className="stream-time">{tx.time}</span>
                      </div>
                      <div className="stream-summary">{tx.summary}</div>
                    </div>

                    <div className="stream-amounts">
                      {tx.cashDelta > 0 && tx.udhaarDelta > 0 ? (
                        <>
                          <span className="amt-primary c-amber">+{formatINR(tx.udhaarDelta)} udhaar</span>
                          <span className="amt-secondary c-emerald">+{formatINR(tx.cashDelta)} cash</span>
                        </>
                      ) : tx.cashDelta > 0 ? (
                        <span className="amt-primary c-emerald">+{formatINR(tx.cashDelta)} cash</span>
                      ) : (
                        <span className="amt-primary c-amber">+{formatINR(tx.udhaarDelta)} udhaar</span>
                      )}
                    </div>
                  </button>

                  <div className="receipt-drawer">
                    <div className="receipt-card">
                      <div className="receipt-lines">
                        {tx.lines.map((l, idx) => (
                          <div key={idx} className="receipt-line">
                            <span>{l.label}</span>
                            <span className={`tabular ${l.tone === 'emerald' ? 'c-emerald' : 'c-primary'}`}>
                              {l.value}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="receipt-total">
                        <span>{tx.totalLabel}</span>
                        <span className={`tabular ${tx.totalTone === 'emerald' ? 'c-emerald' : 'c-amber'}`}>
                          {tx.totalValue}
                        </span>
                      </div>

                      <div className="audit-toggle-row">
                        <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                          {tx.id} · Deterministic ledger math
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          {onPrintReceipt && (
                            <button
                              className="ghost-action"
                              style={{ padding: '3px 9px', fontSize: '11px' }}
                              onClick={(e) => {
                                e.stopPropagation();
                                onPrintReceipt(tx);
                              }}
                            >
                              🖨️ Print Slip
                            </button>
                          )}
                          <button className="audit-btn" onClick={(e) => toggleAudit(tx.id, e)}>
                            <span>{auditOpen ? 'Hide' : 'View'} Wispr Flow transcript &amp; JSON</span>
                            <svg
                              width="12"
                              height="12"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              style={{
                                transform: `rotate(${auditOpen ? 180 : 0}deg)`,
                                transition: 'transform 0.2s',
                              }}
                            >
                              <polyline points="6 9 12 15 18 9" />
                            </svg>
                          </button>
                        </div>
                      </div>

                      <div className={`audit-panel ${auditOpen ? 'open' : ''}`}>
                        <div className="audit-transcript">"{tx.transcript}"</div>
                        <pre className="audit-json">{JSON.stringify(tx.json, null, 2)}</pre>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right ~35%: Attention Rail */}
        <aside className="attention-rail">
          <div>
            <div className="section-header">
              <h2 className="section-title">Stock Watch</h2>
              <button
                className="section-meta"
                style={{ color: 'var(--text-secondary)' }}
                onClick={() => onNavigateScreen('inventory')}
              >
                View all →
              </button>
            </div>
            <div id="attention-stock-list" className="rail-list">
              {sortedInv.map((sku) => {
                const low = sku.stock < 5;
                const pct = Math.min(100, Math.round((sku.stock / sku.max) * 100));
                return (
                  <div key={sku.id} className="watch-row">
                    <div className="watch-top">
                      <div className="watch-name">
                        <span className={`status-dot ${low ? 'rose' : 'emerald'}`}></span>
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {sku.name}
                        </span>
                      </div>
                      <span className={`watch-count ${low ? 'low' : ''}`}>{sku.stock}</span>
                    </div>
                    <div className="thin-bar-track">
                      <div
                        className={`thin-bar-fill ${low ? 'rose' : ''}`}
                        style={{ width: `${pct}%` }}
                      ></div>
                    </div>
                    <div className="watch-meta">
                      <span className="deva">{sku.hi}</span>
                      <span className="tabular">{low ? 'Low · Min 5' : formatINR(sku.rate)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <div className="section-header">
              <h2 className="section-title">Overdue Udhaar</h2>
              <button
                className="section-meta"
                style={{ color: 'var(--text-secondary)' }}
                onClick={() => onNavigateScreen('parties')}
              >
                Ledger →
              </button>
            </div>
            <div id="attention-party-list" className="rail-list">
              {watchParties.map((p) => {
                const pct = Math.min(100, Math.round((p.balance / p.limit) * 100));
                const highRisk = pct >= 85;
                return (
                  <div key={p.id} className="watch-row">
                    <div className="watch-top">
                      <div className="watch-name">
                        <span className={`status-dot ${highRisk ? 'amber' : 'emerald'}`}></span>
                        <span>{p.name}</span>
                      </div>
                      <span
                        className="watch-count"
                        style={{
                          fontSize: '14px',
                          color: highRisk ? 'var(--amber)' : 'var(--text-primary)',
                        }}
                      >
                        {formatINR(p.balance)}
                      </span>
                    </div>
                    <div className="thin-bar-track">
                      <div
                        className={`thin-bar-fill ${highRisk ? 'amber' : ''}`}
                        style={{ width: `${pct}%` }}
                      ></div>
                    </div>
                    <div className="watch-meta">
                      <span>{p.overdueDays > 0 ? `Overdue ${p.overdueDays}d` : 'Active account'}</span>
                      <span className="tabular">Limit {formatINR(p.limit)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
};
