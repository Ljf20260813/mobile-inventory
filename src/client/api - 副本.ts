// client/api.ts
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEYS = {
  API_CONFIG: '@api_config',
  AUTH_TOKEN: '@auth_token',
};

async function getApiConfig(): Promise<{ baseUrl: string; timeout: number }> {
  try {
    const data = await AsyncStorage.getItem(STORAGE_KEYS.API_CONFIG);
    if (data) return JSON.parse(data);
  } catch {
    // 忽略错误
  }
  return { baseUrl: 'http://192.168.0.7:5049', timeout: 30000 };
}

async function getToken(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
  } catch {
    return null;
  }
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const config = await getApiConfig();
  const token = await getToken();

  // ============================================================
  // ⭐ 方案3：防缓存机制
  // ============================================================

  // 1️⃣ URL 添加时间戳，每次请求 URL 不同
  const separator = endpoint.includes('?') ? '&' : '?';
  const url = `${config.baseUrl}${endpoint}${separator}_t=${Date.now()}`;

  // 2️⃣ HTTP 头禁用缓存
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    'Pragma': 'no-cache',
    'Expires': '0',
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // 3️⃣ 合并请求头
  const mergedHeaders = {
    ...headers,
    ...(options.headers || {}),
  };

  // 4️⃣ 超时控制
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), config.timeout || 30000);

  try {
    const response = await fetch(url, {
      headers: mergedHeaders,
      signal: controller.signal,
      ...options,
    });

    clearTimeout(timeoutId);

    // 5️⃣ 401 处理：Token 过期
    if (response.status === 401) {
      throw new Error('登录已过期，请重新登录');
    }

    // 6️⃣ 非 2xx 状态码处理
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`API Error (${response.status}): ${errorText || response.statusText}`);
    }

    // 7️⃣ 204 No Content
    if (response.status === 204) {
      return {} as T;
    }

    // 8️⃣ 解析 JSON
    return await response.json();
  } catch (error) {
    clearTimeout(timeoutId);

    // 9️⃣ 超时错误
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('请求超时，请检查网络连接');
    }

    throw error;
  }
}