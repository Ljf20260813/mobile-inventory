// lib/store.ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ApiConfig } from '@/types/types';

const STORAGE_KEYS = {
  API_CONFIG: '@api_config',
  AUTH_TOKEN: '@auth_token',
};

// ===== API 配置 =====
export async function getApiConfig(): Promise<ApiConfig | null> {
  try {
    const data = await AsyncStorage.getItem(STORAGE_KEYS.API_CONFIG);
    return data ? JSON.parse(data) : null;
  } catch {
    return null;
  }
}

export async function saveApiConfig(config: ApiConfig): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.API_CONFIG, JSON.stringify(config));
}

// ===== 测试 API 连接 =====
export async function testApiConnection(baseUrl: string): Promise<{ success: boolean; message: string }> {
  try {
    const startTime = Date.now();
    const response = await fetch(`${baseUrl}/api/health`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    });
    const elapsed = Date.now() - startTime;

    if (response.ok) {
      return {
        success: true,
        message: `连接成功 (${elapsed}ms)`,
      };
    } else {
      return {
        success: false,
        message: `HTTP ${response.status}: ${response.statusText}`,
      };
    }
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : '连接失败，请检查地址和网络',
    };
  }
}

// ===== Token 管理 =====
export async function saveToken(token: string): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, token);
}

export async function getToken(): Promise<string | null> {
  return await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
}

export async function clearToken(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
}

// ===== 盘点记录 =====
export async function saveInventoryRecord(record: any): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem('@inventory_records');
    const records = raw ? JSON.parse(raw) : [];
    records.unshift(record);
    await AsyncStorage.setItem('@inventory_records', JSON.stringify(records));
  } catch (error) {
    console.error('保存盘点记录失败:', error);
  }
}

// ===== 查询历史 =====
const HISTORY_KEY = '@query_history';

export async function getQueryHistory(): Promise<any[]> {
  try {
    const raw = await AsyncStorage.getItem(HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function addQueryHistory(item: any): Promise<void> {
  try {
    const history = await getQueryHistory();
    const filtered = history.filter((h: any) => h.barcode !== item.barcode);
    const updated = [item, ...filtered].slice(0, 50);
    await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  } catch (error) {
    console.error('保存查询历史失败:', error);
  }
}

export async function clearQueryHistory(): Promise<void> {
  try {
    await AsyncStorage.removeItem(HISTORY_KEY);
  } catch (error) {
    console.error('清除查询历史失败:', error);
  }
}

// ============================================================
// ⭐ 当前盘点单管理
// ============================================================

const CURRENT_SHEET_KEY = '@current_sheet';

export async function getCurrentSheetId(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(CURRENT_SHEET_KEY);
  } catch {
    return null;
  }
}

export async function setCurrentSheetId(sheetId: string): Promise<void> {
  await AsyncStorage.setItem(CURRENT_SHEET_KEY, sheetId);
}

export async function clearCurrentSheetId(): Promise<void> {
  await AsyncStorage.removeItem(CURRENT_SHEET_KEY);
}