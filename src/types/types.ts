// 商品信息
export interface Product {
  barcode: string;
  name: string;
  spec?: string;
  unit?: string;
  stock?: number;
  price?: number;
  category?: string;
}

// 盘点记录
export interface InventoryRecord {
  id: string;
  barcode: string;
  product_name: string;
  spec?: string;
  unit?: string;
  book_stock: number;     // 账面库存
  actual_stock: number;   // 实盘数量
  difference: number;     // 差异数量
  created_at: string;
  note?: string;
}

// 查询历史
export interface QueryHistory {
  id: string;
  barcode: string;
  product_name: string;
  queried_at: string;
}

// 帐套配置
export interface AccountSet {
  id: string;
  name: string;
  host: string;
  port: number;
  database: string;
  username: string;
  password?: string;
  is_default: boolean;
  status?: 'connected' | 'disconnected' | 'testing' | 'unknown';
}

// 帐套连通性测试结果
export interface ConnectivityResult {
  success: boolean;
  message: string;
  latency_ms?: number;
}
