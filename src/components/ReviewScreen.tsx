import React from 'react';
import { ReviewQueueItem } from '../types';
import { formatINR } from '../utils/format';

interface ReviewScreenProps {
  reviews: ReviewQueueItem[];
  onApproveReview: (id: string) => void;
  onDismissReview: (id: string) => void;
}

export const ReviewScreen: React.FC<ReviewScreenProps> = ({
  reviews,
  onApproveReview,
  onDismissReview,
}) => {
  return (
    <section id="screen-review" className="screen-pane active">
      <div className="page-container">
        <div className="page-header">
          <div>
            <h1 className="page-title">Needs Review</h1>
            <p className="page-subtitle">
              Ambiguous or unanswered voice entries safely parked here so your live books stay 100% accurate.
            </p>
          </div>
        </div>

        <div id="review-queue-list" className="review-list">
          {reviews.length === 0 ? (
            <div
              className="review-card"
              style={{ alignItems: 'center', textAlign: 'center', padding: '42px 24px' }}
            >
              <span className="status-dot emerald" style={{ width: '8px', height: '8px' }}></span>
              <div style={{ fontSize: '15px', fontWeight: 500, marginTop: '8px' }}>Queue clear</div>
              <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                All voice captures have been verified and synced to your live books.
              </div>
            </div>
          ) : (
            reviews.map((r) => (
              <div key={r.id} className="review-card">
                <div className="review-top">
                  <span className="review-reason">
                    <span className="status-dot amber"></span>
                    {r.reason}
                  </span>
                  <span
                    className="tabular"
                    style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}
                  >
                    {r.time}
                  </span>
                </div>

                <p
                  className="review-quote"
                  dangerouslySetInnerHTML={{ __html: `“${r.quoteHtml}”` }}
                ></p>

                <div className="mini-waveform" aria-hidden="true">
                  <span className="mini-bar" style={{ height: '6px' }}></span>
                  <span className="mini-bar" style={{ height: '13px' }}></span>
                  <span className="mini-bar" style={{ height: '9px' }}></span>
                  <span className="mini-bar" style={{ height: '16px' }}></span>
                  <span className="mini-bar" style={{ height: '11px' }}></span>
                  <span className="mini-bar" style={{ height: '14px' }}></span>
                  <span className="mini-bar" style={{ height: '7px' }}></span>
                  <span className="mini-bar" style={{ height: '12px' }}></span>
                  <span className="mini-bar" style={{ height: '6px' }}></span>
                  <span
                    className="tabular"
                    style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginLeft: '8px' }}
                  >
                    0:04
                  </span>
                </div>

                <div className="review-actions">
                  <span style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                    Suggested:{' '}
                    <strong style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
                      {r.partyName}
                    </strong>{' '}
                    · {r.qty}× {r.skuName} (
                    <span className="tabular">{formatINR(r.qty * r.rate)}</span>)
                  </span>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button className="ghost-action" onClick={() => onDismissReview(r.id)}>
                      Dismiss
                    </button>
                    <button className="btn-primary-soft" onClick={() => onApproveReview(r.id)}>
                      Approve &amp; Commit
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
};
