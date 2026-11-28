
import Dexie, { Table } from 'dexie';
import { InventorySKU, PartyAccount, StreamTransaction, ReviewQueueItem } from '../types';

export interface AppSettingRecord {
  key: string;
  value: any;
}

export interface KpiStateRecord {
  id: string; // 'current'
  cash: number;
  udhaar: number;
  cashCount: number;
}

export class DirtyHandsDatabase extends Dexie {
  inventory!: Table<InventorySKU, string>;
  parties!: Table<PartyAccount, string>;
  transactions!: Table<StreamTransaction, string>;
  reviews!: Table<ReviewQueueItem, string>;
  settings!: Table<AppSettingRecord, string>;
  kpis!: Table<KpiStateRecord, string>;

  constructor() {
    super('DirtyHandsCounterDB');
    this.version(1).stores({
      inventory: 'id, code, category, stock, rate',
      parties: 'id, name, balance, limit, overdueDays',
      transactions: 'id, party, time, cashDelta, udhaarDelta',
      reviews: 'id, time, reason, partyId',
      settings: 'key',
      kpis: 'id',
    });
  }
}

export const db = new DirtyHandsDatabase();
