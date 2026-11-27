import React, { useState } from 'react';
import { InventorySKU } from '../types';
import { formatINR } from '../utils/format';

interface InventoryScreenProps {
  inventory: InventorySKU[];
  onRestock: (skuId: string) => void;
}

export const InventoryScreen: React.FC<InventoryScreenProps> = ({
  inventory,
  onRestock,
}) => {
  const [search, setSearch] = useState<string>('');
  const [filter, setFilter] = useState<string>('all');

  const lowCount = inventory.filter((s) => s.stock < 5).length;

  const filtered = inventory
    .filter((s) => {
      if (filter === 'low' && s.stock >= 5) return false;
      if (filter !== 'all' && filter !== 'low' && s.category !== filter) return false;
      const q = search.trim().toLowerCase();
      if (
        q &&
        !(
          s.name.toLowerCase().includes(q) ||
          s.code.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => (a.stock < 5 ? 0 : 1) - (b.stock < 5 ? 0 : 1));

  return (
    <section id="screen-inventory" className="screen-pane active">
      <div className="page-container">
        <div className="page-header">
          <div>
            <h1 className="page-title">Inventory</h1>
            <p className="page-subtitle">
              Real-time per-piece spare parts stock — synced atomically with every voice command.
            </p>
          </div>
        </div>

        <div className="toolbar-row">
          <div className="search-box">
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              id="inv-search"
              type="text"
              className="search-input"
              placeholder="Search parts, JAI, Bosch, SKF..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="filter-pills" id="inv-filter-pills">
            <button
              className={`filter-pill ${filter === 'all' ? 'active' : ''}`}
              onClick={() => setFilter('all')}
            >
              All ({inventory.length})
            </button>
            <button
              className={`filter-pill ${filter === 'low' ? 'active' : ''}`}
              onClick={() => setFilter('low')}
            >
              Low Stock ({lowCount})
            </button>
            <button
              className={`filter-pill ${filter === 'Leaf Springs' ? 'active' : ''}`}
              onClick={() => setFilter('Leaf Springs')}
            >
              Leaf Springs
            </button>
            <button
              className={`filter-pill ${filter === 'Filters & Belts' ? 'active' : ''}`}
              onClick={() => setFilter('Filters & Belts')}
            >
              Filters &amp; Belts
            </button>
          </div>
        </div>

        <div className="clean-table-wrap">
          <table className="clean-table">
            <thead>
              <tr>
                <th>Item &amp; Part Code</th>
                <th>Category</th>
                <th>Unit Rate</th>
                <th>Stock Health</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody id="inventory-table-body">
              {filtered.map((s) => {
                const low = s.stock < 5;
                const pct = Math.min(100, Math.round((s.stock / s.max) * 100));

                return (
                  <tr key={s.id}>
                    <td>
                      <div className="sku-primary">{s.name}</div>
                      <div className="sku-sub">
                        <span className="deva">{s.hi}</span>
                        <span className="sku-code">{s.code}</span>
                      </div>
                    </td>
                    <td style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>
                      {s.category}
                    </td>
                    <td className="tabular" style={{ color: 'var(--text-primary)' }}>
                      {formatINR(s.rate)}
                    </td>
                    <td>
                      <div className="stock-cell">
                        <div className="thin-bar-track" style={{ width: '76px' }}>
                          <div
                            className={`thin-bar-fill ${low ? 'rose' : 'emerald'}`}
                            style={{ width: `${pct}%` }}
                          ></div>
                        </div>
                        <span
                          className="tabular"
                          style={{
                            fontWeight: 600,
                            color: low ? 'var(--rose)' : 'var(--text-primary)',
                          }}
                        >
                          {s.stock}
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className={`status-inline ${low ? 'low' : ''}`}>
                        <span className={`status-dot ${low ? 'rose' : 'emerald'}`}></span>
                        <span>{low ? 'Low Stock' : 'Healthy'}</span>
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button className="ghost-action" onClick={() => onRestock(s.id)}>
                        + Restock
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
