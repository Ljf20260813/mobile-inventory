
-- 启用 uuid 扩展
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 盘点记录表（供未来云端同步使用）
CREATE TABLE IF NOT EXISTS inventory_records (
  id TEXT PRIMARY KEY,
  barcode TEXT NOT NULL,
  product_name TEXT NOT NULL,
  spec TEXT,
  unit TEXT,
  book_stock INTEGER NOT NULL DEFAULT 0,
  actual_stock INTEGER NOT NULL DEFAULT 0,
  difference INTEGER NOT NULL DEFAULT 0,
  note TEXT,
  device_id TEXT NOT NULL DEFAULT 'default',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 查询历史表
CREATE TABLE IF NOT EXISTS query_history (
  id TEXT PRIMARY KEY,
  barcode TEXT NOT NULL,
  product_name TEXT NOT NULL,
  device_id TEXT NOT NULL DEFAULT 'default',
  queried_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 帐套配置表（管理员配置，不直接暴露密码）
CREATE TABLE IF NOT EXISTS account_sets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  host TEXT NOT NULL,
  port INTEGER NOT NULL DEFAULT 1433,
  db_name TEXT NOT NULL,
  username TEXT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 启用 RLS
ALTER TABLE inventory_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE query_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_sets ENABLE ROW LEVEL SECURITY;

-- inventory_records：匿名用户可全量读写（局域网设备，无需登录）
CREATE POLICY "anon_select_inventory" ON inventory_records FOR SELECT TO anon USING (true);
CREATE POLICY "anon_insert_inventory" ON inventory_records FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "anon_update_inventory" ON inventory_records FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "anon_delete_inventory" ON inventory_records FOR DELETE TO anon USING (true);

-- query_history：匿名用户可全量读写
CREATE POLICY "anon_select_history" ON query_history FOR SELECT TO anon USING (true);
CREATE POLICY "anon_insert_history" ON query_history FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "anon_delete_history" ON query_history FOR DELETE TO anon USING (true);

-- account_sets：仅读（配置通过 Edge Function 管理）
CREATE POLICY "anon_select_accounts" ON account_sets FOR SELECT TO anon USING (true);
