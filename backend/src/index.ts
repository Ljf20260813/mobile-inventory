import express from 'express';
import cors from 'cors';
import { pool } from './db';
import inventoryRoutes from './routes/inventory';

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// 注册路由
app.use('/api', inventoryRoutes);

// 健康检查
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date() });
});

// 启动服务器
async function start() {
  try {
    await pool.connect();
    console.log('✅ SQL Server 连接成功');
    app.listen(port, () => {
      console.log(`🚀 服务器运行在 http://localhost:${port}`);
    });
  } catch (error) {
    console.error('❌ 数据库连接失败:', error);
    process.exit(1);
  }
}

start();