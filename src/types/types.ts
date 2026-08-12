// types/types.ts

// ===== API 配置 =====
export interface ApiConfig {
  baseUrl: string;
  timeout: number;
}

// ===== 商品信息 =====
export interface Product {
  barcode: string;
  goodsCode: string;
  name: string;
  spec?: string;
  unit?: string;
  warrant?: string;
  origin?: string;
  price?: number;
  stock?: number;
  batchList?: StockInfo[];
}

// ===== 盘点记录（本地存储用） =====
export interface InventoryRecord {
  id: string;
  name: string;           // 盘点单名称
  status: number;         // 0=草稿, 1=已审核, 2=已完成
  createdBy: string;
  createdAt: string;
  totalItems?: number;    // 已录商品数
}

// ===== 盘点单（列表用） =====
export interface InventoryItem {
  id: string;
  name: string;
  status: 'draft' | 'ongoing' | 'completed' | 'cancelled';
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  totalItems?: number;
  scannedItems?: number;
}

// ===== 盘点单详情 =====
export interface InventoryDetail extends InventoryItem {
  products: InventoryProduct[];
}

export interface InventoryProduct {
  id: string;
  productId: string;
  productName: string;
  barcode: string;
  expectedQty: number;
  actualQty: number;
  scannedAt?: string;
  status: 'pending' | 'scanned' | 'verified';
}

// ===== 扫描记录 =====
export interface ScanRecord {
  id: string;
  inventoryId: string;
  productId: string;
  barcode: string;
  scannedAt: string;
  scannedBy: string;
  qty: number;
}

// ===== 批号库存信息 =====
export interface StockInfo {
  goodsCode: string;
  batchNo: string;
  currentQty: number;
  tempQty?: number;
  uDate?: string;
  mfgDate?: string;
  shelf?: string;         // 仓号
}

// ===== 批号盘点提交请求 =====
export interface BatchScanRequest {
  sheetId: string;
  goodsCode: string;
  batchNo: string;
  stockId: string;
  quantity: number;
}

// ===== 查询历史 =====
export interface QueryHistory {
  id: string;
  barcode: string;
  product_name: string;
  queried_at: string;
}