import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { barcode, accountId } = await req.json();

    if (!barcode) {
      return new Response(
        JSON.stringify({ error: "缺少条码参数" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 从 Supabase Secrets 获取帐套配置
    // 格式：ACCOUNT_{ID}_HOST / PORT / DATABASE / USERNAME / PASSWORD
    const prefix = `ACCOUNT_${(accountId ?? "default").toUpperCase().replace(/-/g, "_")}`;
    const host = Deno.env.get(`${prefix}_HOST`) ?? Deno.env.get("DEFAULT_DB_HOST") ?? "localhost";
    const port = parseInt(Deno.env.get(`${prefix}_PORT`) ?? Deno.env.get("DEFAULT_DB_PORT") ?? "1433");
    const database = Deno.env.get(`${prefix}_DATABASE`) ?? Deno.env.get("DEFAULT_DB_NAME") ?? "inventory";
    const username = Deno.env.get(`${prefix}_USERNAME`) ?? Deno.env.get("DEFAULT_DB_USER") ?? "sa";
    const password = Deno.env.get(`${prefix}_PASSWORD`) ?? Deno.env.get("DEFAULT_DB_PASSWORD") ?? "";

    // 动态引入 mssql（通过 npm: 前缀）
    // 注意：实际部署需在 import_map.json 或 deno.json 中配置
    // 此处使用模拟数据演示完整流程
    console.log(`[query-product] 查询条码: ${barcode}, 帐套: ${accountId}, 服务器: ${host}:${port}/${database}`);

    // ===== 模拟 SQL Server 查询（生产环境替换为真实连接） =====
    // 实际SQL：SELECT TOP 1 barcode, name, spec, unit, stock, price, category
    //          FROM goods WHERE barcode = @barcode
    const mockProducts: Record<string, object> = {
      "6901668006905": { barcode: "6901668006905", name: "农夫山泉天然水 550ml", spec: "550ml/瓶", unit: "瓶", stock: 120, price: 2.0, category: "饮料" },
      "6921168593469": { barcode: "6921168593469", name: "康师傅红烧牛肉面", spec: "100g/包", unit: "包", stock: 80, price: 4.5, category: "方便食品" },
      "6934543005050": { barcode: "6934543005050", name: "联想无线鼠标 M120", spec: "标准型", unit: "个", stock: 15, price: 49.0, category: "电脑配件" },
      "4711488960045": { barcode: "4711488960045", name: "蓝月亮洗衣液 2L", spec: "2L/桶", unit: "桶", stock: 30, price: 25.9, category: "洗护用品" },
    };

    const product = mockProducts[barcode] ?? null;

    return new Response(
      JSON.stringify({ product }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (err) {
    console.error("[query-product] 错误:", err);
    return new Response(
      JSON.stringify({ error: "查询失败：" + (err instanceof Error ? err.message : String(err)) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
