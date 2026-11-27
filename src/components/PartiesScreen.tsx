import React from 'react';
import { PartyAccount } from '../types';
import { formatINR } from '../utils/format';

interface PartiesScreenProps {
  parties: PartyAccount[];
  onSendWhatsApp: (name: string, balance: number, phone?: string) => void;
}

export const PartiesScreen: React.FC<PartiesScreenProps> = ({
  parties,
  onSendWhatsApp,
}) => {
  return (
    <section id="screen-parties" className="screen-pane active">
      <div className="page-container">
        <div className="page-header">
          <div>
            <h1 className="page-title">Parties &amp; Udhaar</h1>
            <p className="page-subtitle">
              Mechanic and fleet credit accounts with proactive overdue pushback protection.
            </p>
          </div>
        </div>

        <div className="clean-table-wrap">
          <table className="clean-table">
            <thead>
              <tr>
                <th>Account</th>
                <th>Balance Due</th>
                <th>Credit Limit</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Reminder</th>
              </tr>
            </thead>
            <tbody id="parties-table-body">
              {parties.map((p) => {
                const pct = Math.min(100, Math.round((p.balance / p.limit) * 100));
                const isOverdue = p.overdueDays >= 15;

                return (
                  <tr key={p.id}>
                    <td>
                      <div className="sku-primary">{p.name}</div>
                      <div className="sku-sub">
                        {p.balance === 0
                          ? 'No outstanding balance'
                          : `${pct}% of credit limit utilized`}
                      </div>
                    </td>
                    <td
                      className="tabular"
                      style={{
                        fontWeight: 600,
                        fontSize: '14.5px',
                        color: isOverdue
                          ? 'var(--amber)'
                          : p.balance === 0
                          ? 'var(--emerald)'
                          : 'var(--text-primary)',
                      }}
                    >
                      {formatINR(p.balance)}
                    </td>
                    <td style={{ minWidth: '160px' }}>
                      <div
                        className="tabular"
                        style={{
                          fontSize: '12px',
                          color: 'var(--text-secondary)',
                          marginBottom: '6px',
                        }}
                      >
                        {formatINR(p.limit)}
                      </div>
                      <div className="thin-bar-track" style={{ width: '120px' }}>
                        <div
                          className={`thin-bar-fill ${pct >= 85 ? 'amber' : 'emerald'}`}
                          style={{ width: `${pct}%` }}
                        ></div>
                      </div>
                    </td>
                    <td>
                      <span className={`status-inline ${isOverdue ? 'overdue' : ''}`}>
                        <span className={`status-dot ${isOverdue ? 'amber' : 'emerald'}`}></span>
                        <span>
                          {p.overdueDays > 0
                            ? `Overdue ${p.overdueDays}d`
                            : p.balance === 0
                            ? 'Settled'
                            : 'Current'}
                        </span>
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        className="ghost-action"
                        onClick={() => onSendWhatsApp(p.name, p.balance, p.phone)}
                      >
                        Send WhatsApp Bill
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
