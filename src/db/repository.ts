import { db } from './database';
import { AppState, InventorySKU, PartyAccount, StreamTransaction, ReviewQueueItem } from '../types';
import { INITIAL_INVENTORY, INITIAL_PARTIES, INITIAL_STREAM, INITIAL_REVIEWS, getInitialAppState } from '../data/seedData';

export const repository = {
  // Initialize and hydrate database on startup
  async initDatabase(): Promise<AppState> {
    const invCount = await db.inventory.count();
    if (invCount === 0) {
      await this.resetToFactoryState();
    } else {
      // Ensure any newly added inventory items (e.g. Tata 2518 Clutch Plate) are present
      for (const item of INITIAL_INVENTORY) {
        const existing = await db.inventory.get(item.id);
        if (!existing) {
          await db.inventory.put(item);
        }
      }
    }
    return this.getAppState();
  },

  // Reset all records to pristine hackathon factory state
  async resetToFactoryState(): Promise<AppState> {
    const initial = getInitialAppState();
    await db.transaction('rw', [db.inventory, db.parties, db.transactions, db.reviews, db.kpis], async () => {
      await db.inventory.clear();
      await db.parties.clear();
      await db.transactions.clear();
      await db.reviews.clear();
      await db.kpis.clear();

      await db.inventory.bulkAdd(INITIAL_INVENTORY);
      await db.parties.bulkAdd(INITIAL_PARTIES);
      await db.transactions.bulkAdd(INITIAL_STREAM);
      await db.reviews.bulkAdd(INITIAL_REVIEWS);
      await db.kpis.put({
        id: 'current',
        cash: initial.cash,
        udhaar: initial.udhaar,
        cashCount: initial.cashCount,
      });
    });
    return initial;
  },

  // Retrieve complete app state from IndexedDB
  async getAppState(): Promise<AppState> {
    const [inventory, parties, stream, reviews, kpis] = await Promise.all([
      db.inventory.toArray(),
      db.parties.toArray(),
      db.transactions.toArray(),
      db.reviews.toArray(),
      db.kpis.get('current'),
    ]);

    return {
      cash: kpis ? kpis.cash : 1400,
      udhaar: kpis ? kpis.udhaar : 42700,
      cashCount: kpis ? kpis.cashCount : 2,
      inventory,
      parties,
      stream,
      reviews,
    };
  },

  // Atomic commit of a transaction
  async commitTransaction(
    tx: StreamTransaction,
    cashDelta: number,
    udhaarDelta: number,
    inventoryUpdates: { skuId: string; stockDelta: number }[],
    partyUpdate?: { partyId?: string; partyName: string; udhaarDelta: number }
  ): Promise<AppState> {
    await db.transaction('rw', [db.inventory, db.parties, db.transactions, db.kpis], async () => {
      // 1. Update Inventory
      for (const update of inventoryUpdates) {
        const item = await db.inventory.get(update.skuId);
        if (item) {
          await db.inventory.update(update.skuId, {
            stock: Math.max(0, item.stock + update.stockDelta),
          });
        }
      }

      // 2. Update or Create Party (including Just-In-Time parties like Chintu)
      if (partyUpdate && partyUpdate.partyName) {
        let existingParty = partyUpdate.partyId ? await db.parties.get(partyUpdate.partyId) : null;
        if (!existingParty) {
          // Check by name if ID was arbitrary
          const allParties = await db.parties.toArray();
          existingParty = allParties.find(
            (p) => p.name.toLowerCase() === partyUpdate.partyName.toLowerCase()
          ) || null;
        }

        if (existingParty) {
          await db.parties.update(existingParty.id, {
            balance: Math.max(0, existingParty.balance + (partyUpdate.udhaarDelta || 0)),
          });
        } else {
          // Just-in-Time party creation
          const newPartyId =
            partyUpdate.partyId ||
            'jit-' + partyUpdate.partyName.toLowerCase().replace(/[^a-z0-9]/g, '-') + '-' + Date.now();
          await db.parties.put({
            id: newPartyId,
            name: partyUpdate.partyName,
            balance: Math.max(0, partyUpdate.udhaarDelta || 0),
            limit: 15000,
            overdueDays: 0,
            type: 'GARAGE',
          });
        }
      }

      // 3. Clear fresh flags on old transactions, insert new one
      const oldTxs = await db.transactions.toArray();
      for (const t of oldTxs) {
        if (t.fresh) {
          await db.transactions.update(t.id, { fresh: false });
        }
      }
      await db.transactions.put({ ...tx, fresh: true });

      // 4. Update KPIs
      const kpis = (await db.kpis.get('current')) || { id: 'current', cash: 1400, udhaar: 42700, cashCount: 2 };
      await db.kpis.put({
        id: 'current',
        cash: kpis.cash + cashDelta,
        udhaar: kpis.udhaar + udhaarDelta,
        cashCount: kpis.cashCount + (cashDelta > 0 ? 1 : 0),
      });
    });

    return this.getAppState();
  },

  // Atomic undo: restore an entire snapshot
  async restoreSnapshot(snapshot: AppState): Promise<AppState> {
    await db.transaction('rw', [db.inventory, db.parties, db.transactions, db.reviews, db.kpis], async () => {
      await db.inventory.clear();
      await db.parties.clear();
      await db.transactions.clear();
      await db.reviews.clear();

      await db.inventory.bulkAdd(snapshot.inventory);
      await db.parties.bulkAdd(snapshot.parties);
      await db.transactions.bulkAdd(snapshot.stream);
      await db.reviews.bulkAdd(snapshot.reviews);
      await db.kpis.put({
        id: 'current',
        cash: snapshot.cash,
        udhaar: snapshot.udhaar,
        cashCount: snapshot.cashCount,
      });
    });
    return snapshot;
  },

  // Restock +5 units atomically
  async restockSKU(skuId: string, amount: number = 5): Promise<AppState> {
    await db.transaction('rw', [db.inventory], async () => {
      const item = await db.inventory.get(skuId);
      if (item) {
        await db.inventory.update(skuId, { stock: item.stock + amount });
      }
    });
    return this.getAppState();
  },

  // Park unclear command in Needs Review
  async addReviewItem(item: ReviewQueueItem): Promise<AppState> {
    await db.reviews.put(item);
    return this.getAppState();
  },

  // Approve a parked review item
  async approveReview(revId: string): Promise<AppState> {
    const rev = await db.reviews.get(revId);
    if (!rev) return this.getAppState();

    const total = rev.qty * rev.rate;
    const udhaarAdded = Math.max(0, total - (rev.cashPaid || 0));

    await db.transaction('rw', [db.inventory, db.parties, db.transactions, db.reviews, db.kpis], async () => {
      // 1. Remove from review
      await db.reviews.delete(revId);

      // 2. Deduct inventory
      const sku = await db.inventory.get(rev.skuId);
      if (sku) {
        await db.inventory.update(rev.skuId, { stock: Math.max(0, sku.stock - rev.qty) });
      }

      // 3. Update party balance
      const party = await db.parties.get(rev.partyId);
      if (party) {
        await db.parties.update(rev.partyId, { balance: party.balance + udhaarAdded });
      }

      // 4. Log transaction
      const newTx: StreamTransaction = {
        id: 'TXN-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).substring(2, 6).toUpperCase(),
        party: rev.partyName,
        time: 'Just now',
        summary: `${rev.qty}× ${rev.skuName} (Verified)`,
        cashDelta: rev.cashPaid || 0,
        udhaarDelta: udhaarAdded,
        fresh: true,
        lines: [
          { label: `${rev.qty} × ${rev.skuName} (@ ₹${rev.rate.toLocaleString('en-IN')})`, value: `+₹${total.toLocaleString('en-IN')}` },
        ],
        totalLabel: 'Net Udhaar',
        totalValue: `+₹${udhaarAdded.toLocaleString('en-IN')}`,
        totalTone: 'amber',
        transcript: rev.rawTranscript,
        json: { party: rev.partyName, sku: rev.skuId, qty: rev.qty, udhaar_delta: udhaarAdded, source: 'review_queue' },
      };

      const oldTxs = await db.transactions.toArray();
      for (const t of oldTxs) {
        if (t.fresh) await db.transactions.update(t.id, { fresh: false });
      }
      await db.transactions.put(newTx);

      // 5. Update KPIs
      const kpis = (await db.kpis.get('current')) || { id: 'current', cash: 1400, udhaar: 42700, cashCount: 2 };
      await db.kpis.put({
        id: 'current',
        cash: kpis.cash + (rev.cashPaid || 0),
        udhaar: kpis.udhaar + udhaarAdded,
        cashCount: kpis.cashCount + (rev.cashPaid > 0 ? 1 : 0),
      });
    });

    return this.getAppState();
  },

  // Dismiss a parked review item
  async dismissReview(revId: string): Promise<AppState> {
    await db.reviews.delete(revId);
    return this.getAppState();
  },

  // Settings getters and setters
  async getSetting<T>(key: string, defaultValue: T): Promise<T> {
    const rec = await db.settings.get(key);
    return rec ? rec.value : defaultValue;
  },

  async setSetting(key: string, value: any): Promise<void> {
    await db.settings.put({ key, value });
  },
};
