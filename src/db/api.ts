// db/api.ts
import { apiRequest } from '@/client/api';
import type { Product, StockInfo, BatchScanRequest, InventoryRecord, AccountSet } from '@/types/types';

// ===== 测试连接（新增函数） =====
export async function testAccountConnectivity(account: AccountSet): Promise<{ success: boolean; message?: string }> {
  console.log('🔍 [testAccountConnectivity] ===== 开始测试连接 =====');
  console.log('📋 [testAccountConnectivity] 帐套信息:', {
    name: account.name,
    host: account.host,
    port: account.port,
    database: account.database,
  });
  
  try {
    const url = `http://${account.host}:${account.port}/api/health`;
    console.log('🌐 [testAccountConnectivity] 请求地址:', url);
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    
    console.log('📤 [testAccountConnectivity] 发送请求...');
    const startTime = Date.now();
    
    const response = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
      },
    });
    
    clearTimeout(timeoutId);
    const endTime = Date.now();
    
    console.log(`⏱️ [testAccountConnectivity] 请求耗时: ${endTime - startTime}ms`);
    console.log('📥 [testAccountConnectivity] 响应状态:', response.status);
    console.log('📥 [testAccountConnectivity] 响应状态文本:', response.statusText);
    
    if (response.ok) {
      const data = await response.json();
      console.log('✅ [testAccountConnectivity] 连接成功！');
      console.log('📦 [testAccountConnectivity] 响应数据:', data);
      console.log('🏁 [testAccountConnectivity] ===== 测试结束 =====');
      return { success: true, message: '连接成功' };
    } else {
      const errorText = await response.text();
      console.log('❌ [testAccountConnectivity] 服务返回错误:', response.status, errorText);
      console.log('🏁 [testAccountConnectivity] ===== 测试结束 =====');
      return { success: false, message: `服务异常 (${response.status}): ${errorText}` };
    }
    
  } catch (error) {
    console.log('❌ [testAccountConnectivity] 连接异常:', error);
    
    if (error instanceof Error) {
      if (error.name === 'AbortError') {
        console.log('⏰ [testAccountConnectivity] 请求超时');
        console.log('🏁 [testAccountConnectivity] ===== 测试结束 =====');
        return { success: false, message: '连接超时，请检查网络' };
      }
      console.log('❌ [testAccountConnectivity] 错误详情:', error.message);
    }
    
    console.log('🏁 [testAccountConnectivity] ===== 测试结束 =====');
    return { success: false, message: error instanceof Error ? error.message : '网络请求失败' };
  }
}

// ===== 商品查询 =====
export async function queryProductByBarcode(barcode: string): Promise<Product | null> {
  console.log('🔍 [queryProductByBarcode] 查询条码:', barcode);
  try {
    const data = await apiRequest<any>(`/api/products/barcode/${barcode}`);
    if (!data) {
      console.log('⚠️ [queryProductByBarcode] 未找到商品');
      return null;
    }

    let batchList: StockInfo[] = [];
    if (data.goodsCode) {
      try {
        batchList = await getStockByGoodsCode(data.goodsCode);
      } catch (e) {
        console.log('⚠️ [queryProductByBarcode] 无批号库存或查询失败');
      }
    }

    const result = {
      goodsCode: data.goodsCode || '',
      barcode: data.barcode || barcode,
      name: data.goodsName || data.name || '未知商品',
      spec: data.spec || '',
      unit: data.unit || '',
      warrant: data.warrant || '',
      origin: data.origin || '',
      price: data.price || 0,
      stock: data.totalStock || 0,
      batchList: batchList,
    };
    console.log('✅ [queryProductByBarcode] 查询成功:', result);
    return result;
  } catch (error) {
    console.error('❌ [queryProductByBarcode] 查询商品失败:', error);
    return null;
  }
}

// ===== 查询批号库存 =====
export async function getStockByGoodsCode(goodsCode: string): Promise<StockInfo[]> {
  console.log('🔍 [getStockByGoodsCode] 查询批号库存:', goodsCode);
  try {
    const result = await apiRequest<StockInfo[]>(`/api/products/stock/${goodsCode}`);
    console.log('✅ [getStockByGoodsCode] 查询成功，批次数量:', result.length);
    return result;
  } catch (error) {
    console.error('❌ [getStockByGoodsCode] 查询批号库存失败:', error);
    return [];
  }
}

// ===== 提交批号盘点 =====
export async function submitBatchScan(request: BatchScanRequest): Promise<any> {
  console.log('📤 [submitBatchScan] 提交盘点数据:', request);
  try {
    const result = await apiRequest('/api/scans/batch', {
      method: 'POST',
      body: JSON.stringify(request),
    });
    console.log('✅ [submitBatchScan] 提交成功');
    return result;
  } catch (error) {
    console.error('❌ [submitBatchScan] 提交失败:', error);
    throw error;
  }
}

// ===== 盘点单管理 =====
export async function getInventoryList(): Promise<InventoryRecord[]> {
  console.log('🔍 [getInventoryList] 获取盘点单列表');
  try {
    const result = await apiRequest<InventoryRecord[]>('/api/inventory');
    console.log('✅ [getInventoryList] 获取成功，数量:', result.length);
    return result;
  } catch (error) {
    console.error('❌ [getInventoryList] 获取失败:', error);
    return [];
  }
}

export async function getUnfinishedInventoryList(): Promise<InventoryRecord[]> {
  console.log('🔍 [getUnfinishedInventoryList] 获取未完成盘点单');
  try {
    const result = await apiRequest<InventoryRecord[]>('/api/inventory/unfinished');
    console.log('✅ [getUnfinishedInventoryList] 获取成功，数量:', result.length);
    return result;
  } catch (error) {
    console.error('❌ [getUnfinishedInventoryList] 获取失败:', error);
    return [];
  }
}

export async function createNewSheet(editor?: string, remarks?: string): Promise<{ success: boolean; sheetId: string }> {
  console.log('📤 [createNewSheet] 创建盘点单:', { editor, remarks });
  try {
    const result = await apiRequest<{ success: boolean; sheetId: string }>('/api/scans/create-sheet', {
      method: 'POST',
      body: JSON.stringify({ editor, remarks }),
    });
    console.log('✅ [createNewSheet] 创建成功，单号:', result.sheetId);
    return result;
  } catch (error) {
    console.error('❌ [createNewSheet] 创建失败:', error);
    throw error;
  }
}

export async function getInventoryDetail(id: string): Promise<any> {
  console.log('🔍 [getInventoryDetail] 获取盘点单详情:', id);
  try {
    const result = await apiRequest<any>(`/api/inventory/${id}`);
    console.log('✅ [getInventoryDetail] 获取成功');
    return result;
  } catch (error) {
    console.error('❌ [getInventoryDetail] 获取失败:', error);
    throw error;
  }
}

export async function createInventory(data: any): Promise<any> {
  console.log('📤 [createInventory] 创建盘点单数据:', data);
  try {
    const result = await apiRequest<any>('/api/inventory', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    console.log('✅ [createInventory] 创建成功');
    return result;
  } catch (error) {
    console.error('❌ [createInventory] 创建失败:', error);
    throw error;
  }
}

export async function updateInventory(id: string, data: any): Promise<any> {
  console.log('📤 [updateInventory] 更新盘点单:', id, data);
  try {
    const result = await apiRequest<any>(`/api/inventory/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    console.log('✅ [updateInventory] 更新成功');
    return result;
  } catch (error) {
    console.error('❌ [updateInventory] 更新失败:', error);
    throw error;
  }
}

export async function deleteInventory(id: string): Promise<void> {
  console.log('🗑️ [deleteInventory] 删除盘点单:', id);
  try {
    await apiRequest<void>(`/api/inventory/${id}`, {
      method: 'DELETE',
    });
    console.log('✅ [deleteInventory] 删除成功');
  } catch (error) {
    console.error('❌ [deleteInventory] 删除失败:', error);
    throw error;
  }
}

export async function recordScan(data: any): Promise<any> {
  console.log('📤 [recordScan] 记录扫描:', data);
  try {
    const result = await apiRequest<any>('/api/scans', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    console.log('✅ [recordScan] 记录成功');
    return result;
  } catch (error) {
    console.error('❌ [recordScan] 记录失败:', error);
    throw error;
  }
}