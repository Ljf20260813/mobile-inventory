import { supabase } from '@/client/supabase';
import type { Product, AccountSet, ConnectivityResult } from '@/types/types';

/**
 * 通过条码查询商品信息（通过 Supabase Edge Function 代理）
 */
export async function queryProductByBarcode(
  barcode: string,
  accountId: string,
): Promise<Product | null> {
  const { data, error } = await supabase.functions.invoke('query-product', {
    body: { barcode, accountId },
    method: 'POST',
  });
  if (error) {
    const msg = await error?.context?.text?.();
    throw new Error(msg || error.message);
  }
  return data?.product ?? null;
}

/**
 * 测试帐套数据库连通性
 */
export async function testAccountConnectivity(
  account: AccountSet,
): Promise<ConnectivityResult> {
  const { data, error } = await supabase.functions.invoke('test-connectivity', {
    body: {
      host: account.host,
      port: account.port,
      database: account.database,
      username: account.username,
      password: account.password,
    },
    method: 'POST',
  });
  if (error) {
    const msg = await error?.context?.text?.();
    return { success: false, message: msg || error.message };
  }
  return data as ConnectivityResult;
}
