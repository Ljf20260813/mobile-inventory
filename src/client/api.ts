console.log('🔥🔥🔥 client/api.ts 已加载！');// client/api.ts
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEYS = {
  API_CONFIG: '@api_config',
  AUTH_TOKEN: '@auth_token',
};

async function getApiConfig(): Promise<{ baseUrl: string; timeout: number }> {
  try {
    const data = await AsyncStorage.getItem(STORAGE_KEYS.API_CONFIG);
    console.log('📦 [getApiConfig] AsyncStorage 原始数据:', data);
    if (data) {
      const parsed = JSON.parse(data);
      console.log('✅ [getApiConfig] 解析后的配置:', parsed);
      return parsed;
    }
  } catch (e) {
    console.log('❌ [getApiConfig] 读取配置失败:', e);
  }
  console.log('⚠️ [getApiConfig] 使用默认地址: http://192.168.0.7:5049');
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
  console.log('🚀 [apiRequest] ===== 开始请求 =====');
  console.log('📡 [apiRequest] 请求端点:', endpoint);
  
  const config = await getApiConfig();
  const token = await getToken();
  
  console.log('🌐 [apiRequest] 使用的 baseUrl:', config.baseUrl);
  console.log('🌐 [apiRequest] 超时设置:', config.timeout, 'ms');

  // 1️⃣ URL 添加时间戳
  const separator = endpoint.includes('?') ? '&' : '?';
  const url = `${config.baseUrl}${endpoint}${separator}_t=${Date.now()}`;
  console.log('🔗 [apiRequest] 完整请求 URL:', url);

  // 2️⃣ HTTP 头
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    'Pragma': 'no-cache',
    'Expires': '0',
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
    console.log('🔑 [apiRequest] 使用 Token:', token.substring(0, 10) + '...');
  }

  const mergedHeaders = {
    ...headers,
    ...(options.headers || {}),
  };

  // 3️⃣ 超时控制
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), config.timeout || 30000);

  try {
    console.log('📤 [apiRequest] 发送请求...');
    const startTime = Date.now();
    
    const response = await fetch(url, {
      headers: mergedHeaders,
      signal: controller.signal,
      ...options,
    });

    const endTime = Date.now();
    console.log(`⏱️ [apiRequest] 请求耗时: ${endTime - startTime}ms`);
    console.log('📥 [apiRequest] 响应状态码:', response.status);
    console.log('📥 [apiRequest] 响应状态文本:', response.statusText);

    clearTimeout(timeoutId);

    if (response.status === 401) {
      console.log('❌ [apiRequest] 401 - Token 过期');
      throw new Error('登录已过期，请重新登录');
    }

    if (!response.ok) {
      const errorText = await response.text();
      console.log('❌ [apiRequest] HTTP 错误:', response.status, errorText);
      throw new Error(`API Error (${response.status}): ${errorText || response.statusText}`);
    }

    if (response.status === 204) {
      console.log('✅ [apiRequest] 204 - 无内容返回');
      return {} as T;
    }

    const data = await response.json();
    console.log('✅ [apiRequest] 请求成功，响应数据:', data);
    console.log('🏁 [apiRequest] ===== 请求结束 =====');
    return data;
    
  } catch (error) {
    clearTimeout(timeoutId);
    console.log('❌ [apiRequest] 请求失败:', error);
    
    if (error instanceof Error) {
      if (error.name === 'AbortError') {
        console.log('⏰ [apiRequest] 请求超时');
        throw new Error('请求超时，请检查网络连接');
      }
      console.log('❌ [apiRequest] 错误详情:', error.message);
    }
    
    console.log('🏁 [apiRequest] ===== 请求失败结束 =====');
    throw error;
  }
}