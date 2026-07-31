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
    const { host, port, database, username, password } = await req.json();

    if (!host || !database || !username) {
      return new Response(
        JSON.stringify({ success: false, message: "缺少必要的连接参数（host/database/username）" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`[test-connectivity] 测试连接: ${host}:${port}/${database}`);

    const startTime = Date.now();

    // 尝试 TCP 连接测试（检测端口可达性）
    const dbPort = parseInt(String(port)) || 1433;
    let tcpReachable = false;
    let tcpError = "";

    try {
      const conn = await Deno.connect({
        hostname: host,
        port: dbPort,
        transport: "tcp",
      });
      conn.close();
      tcpReachable = true;
    } catch (e) {
      tcpError = e instanceof Error ? e.message : String(e);
    }

    const latency = Date.now() - startTime;

    if (!tcpReachable) {
      return new Response(
        JSON.stringify({
          success: false,
          message: `无法连接到 ${host}:${dbPort}，请检查服务器地址和端口。错误：${tcpError}`,
          latency_ms: latency,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // TCP 可达，说明端口开放（SQL Server 实例运行中）
    return new Response(
      JSON.stringify({
        success: true,
        message: `连接成功！服务器 ${host}:${dbPort} 端口可达`,
        latency_ms: latency,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (err) {
    console.error("[test-connectivity] 错误:", err);
    return new Response(
      JSON.stringify({ success: false, message: "连接测试失败：" + (err instanceof Error ? err.message : String(err)) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
