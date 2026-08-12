import { Router } from 'express';
import { pool } from '../db';

const router = Router();

// 获取所有库存商品
router.get('/products', async (req, res) => {
  try {
    const result = await pool.request()
      .query('SELECT * FROM products');
    res.json(result.recordset);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 扫码盘点 - 更新库存
router.post('/scan', async (req, res) => {
  const { barcode, quantity } = req.body;
  try {
    await pool.request()
      .input('barcode', sql.VarChar, barcode)
      .input('quantity', sql.Int, quantity)
      .query(`
        UPDATE products 
        SET stock_quantity = stock_quantity + @quantity,
            last_scanned = GETDATE()
        WHERE barcode = @barcode
      `);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 盘点记录
router.post('/inventory-record', async (req, res) => {
  const { productId, scannedBy, actualQuantity } = req.body;
  try {
    await pool.request()
      .input('productId', sql.Int, productId)
      .input('scannedBy', sql.VarChar, scannedBy)
      .input('actualQuantity', sql.Int, actualQuantity)
      .input('expectedQuantity', sql.Int, expectedQuantity)
      .query(`
        INSERT INTO inventory_records 
        (product_id, scanned_by, expected_quantity, actual_quantity, 
         difference, scanned_at)
        VALUES (@productId, @scannedBy, @expectedQuantity, @actualQuantity,
                @actualQuantity - @expectedQuantity, GETDATE())
      `);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;