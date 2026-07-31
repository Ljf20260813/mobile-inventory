import AsyncStorage from '@react-native-async-storage/async-storage';
import type { InventoryRecord, QueryHistory, AccountSet } from '@/types/types';

const KEYS = {
  INVENTORY: 'pandian_inventory',
  HISTORY: 'pandian_history',
  ACCOUNT_SETS: 'pandian_account_sets',
  ACTIVE_ACCOUNT: 'pandian_active_account',
};

// ===== 盘点记录 =====
export async function getInventoryRecords(): Promise<InventoryRecord[]> {
  const raw = await AsyncStorage.getItem(KEYS.INVENTORY);
  return raw ? JSON.parse(raw) : [];
}

export async function saveInventoryRecord(record: InventoryRecord): Promise<void> {
  const records = await getInventoryRecords();
  const idx = records.findIndex(r => r.id === record.id);
  if (idx >= 0) {
    records[idx] = record;
  } else {
    records.unshift(record);
  }
  await AsyncStorage.setItem(KEYS.INVENTORY, JSON.stringify(records));
}

export async function deleteInventoryRecord(id: string): Promise<void> {
  const records = await getInventoryRecords();
  const updated = records.filter(r => r.id !== id);
  await AsyncStorage.setItem(KEYS.INVENTORY, JSON.stringify(updated));
}

export async function clearInventoryRecords(): Promise<void> {
  await AsyncStorage.removeItem(KEYS.INVENTORY);
}

// ===== 查询历史 =====
export async function getQueryHistory(): Promise<QueryHistory[]> {
  const raw = await AsyncStorage.getItem(KEYS.HISTORY);
  return raw ? JSON.parse(raw) : [];
}

export async function addQueryHistory(item: QueryHistory): Promise<void> {
  const history = await getQueryHistory();
  // 去重：同一条码只保留最新一条
  const filtered = history.filter(h => h.barcode !== item.barcode);
  const updated = [item, ...filtered].slice(0, 50); // 最多保留50条
  await AsyncStorage.setItem(KEYS.HISTORY, JSON.stringify(updated));
}

export async function clearQueryHistory(): Promise<void> {
  await AsyncStorage.removeItem(KEYS.HISTORY);
}

// ===== 帐套配置 =====
export async function getAccountSets(): Promise<AccountSet[]> {
  const raw = await AsyncStorage.getItem(KEYS.ACCOUNT_SETS);
  if (raw) return JSON.parse(raw);
  // 默认示例帐套
  const defaults: AccountSet[] = [
    {
      id: 'default',
      name: '默认帐套',
      host: '192.168.1.100',
      port: 1433,
      database: 'inventory',
      username: 'sa',
      is_default: true,
      status: 'unknown',
    },
  ];
  await AsyncStorage.setItem(KEYS.ACCOUNT_SETS, JSON.stringify(defaults));
  return defaults;
}

export async function saveAccountSet(set: AccountSet): Promise<void> {
  const sets = await getAccountSets();
  const idx = sets.findIndex(s => s.id === set.id);
  if (idx >= 0) {
    sets[idx] = set;
  } else {
    sets.push(set);
  }
  await AsyncStorage.setItem(KEYS.ACCOUNT_SETS, JSON.stringify(sets));
}

export async function deleteAccountSet(id: string): Promise<void> {
  const sets = await getAccountSets();
  const updated = sets.filter(s => s.id !== id);
  await AsyncStorage.setItem(KEYS.ACCOUNT_SETS, JSON.stringify(updated));
}

export async function getActiveAccountId(): Promise<string> {
  const raw = await AsyncStorage.getItem(KEYS.ACTIVE_ACCOUNT);
  if (raw) return raw;
  const sets = await getAccountSets();
  const def = sets.find(s => s.is_default);
  return def?.id ?? sets[0]?.id ?? 'default';
}

export async function setActiveAccountId(id: string): Promise<void> {
  await AsyncStorage.setItem(KEYS.ACTIVE_ACCOUNT, id);
}
