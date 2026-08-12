import { apiRequest } from '@/client/api';
import type { Product, StockInfo, BatchScanRequest, InventoryRecord } from '@/types/types';

// ===== 商品查询 =====
export async function queryProductByBarcode(barcode: string): Promise<Product | null> {
  try {
    const data = await apiRequest<any>(`/api/products/barcode/${barcode}`);
    if (!data) return null;

    let batchList: StockInfo[] = [];
    if (data.goodsCode) {
      try {
        batchList = await getStockByGoodsCode(data.goodsCode);
      } catch (e) {
        console.log('无批号库存或查询失败');
      }
    }

    return {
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
  } catch (error) {
    console.error('查询商品失败:', error);
    return null;
  }
}

// ===== 查询批号库存 =====
export async function getStockByGoodsCode(goodsCode: string): Promise<StockInfo[]> {
  try {
    return await apiRequest<StockInfo[]>(`/api/products/stock/${goodsCode}`);
  } catch (error) {
    console.error('查询批号库存失败:', error);
    return [];
  }
}

// ===== 提交批号盘点 =====
export async function submitBatchScan(request: BatchScanRequest): Promise<any> {
  return apiRequest('/api/scans/batch', {
    method: 'POST',
    body: JSON.stringify(request),
  });
}

// ===== 盘点单管理 =====
export async function getInventoryList(): Promise<InventoryRecord[]> {
  return apiRequest<InventoryRecord[]>('/api/inventory');
}

// ⭐ 新增：获取未完成的盘点单列表
export async function getUnfinishedInventoryList(): Promise<InventoryRecord[]> {
  return apiRequest<InventoryRecord[]>('/api/inventory/unfinished');
}

// ⭐ 新增：创建新的盘点单
export async function createNewSheet(editor?: string, remarks?: string): Promise<{ success: boolean; sheetId: string }> {
  return apiRequest<{ success: boolean; sheetId: string }>('/api/scans/create-sheet', {
    method: 'POST',
    body: JSON.stringify({ editor, remarks }),
  });
}

export async function getInventoryDetail(id: string): Promise<any> {
  return apiRequest<any>(`/api/inventory/${id}`);
}

export async function createInventory(data: any): Promise<any> {
  return apiRequest<any>('/api/inventory', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateInventory(id: string, data: any): Promise<any> {
  return apiRequest<any>(`/api/inventory/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function deleteInventory(id: string): Promise<void> {
  return apiRequest<void>(`/api/inventory/${id}`, {
    method: 'DELETE',
  });
}

// ===== 扫描记录 =====
export async function recordScan(data: any): Promise<any> {
  return apiRequest<any>('/api/scans', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}