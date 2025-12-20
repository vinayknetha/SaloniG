import express from 'express';
import cors from 'cors';
import { Pool } from 'pg';

const app = express();
const port = 3001;

app.use(cors());
app.use(express.json());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

app.get('/api/stores', async (req, res) => {
  try {
    const result = await pool.query('SELECT id, name, address, phone, is_active as "isActive", manager_name as "managerName" FROM stores ORDER BY name');
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching stores:', error);
    res.status(500).json({ error: 'Failed to fetch stores' });
  }
});

app.post('/api/stores', async (req, res) => {
  try {
    const { name, address, phone, isActive, managerName } = req.body;
    
    if (!name || !address) {
      return res.status(400).json({ error: 'Name and address are required' });
    }
    
    const storeId = `st${Date.now()}`;
    const result = await pool.query(
      'INSERT INTO stores (id, name, address, phone, is_active, manager_name) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, name, address, phone, is_active as "isActive", manager_name as "managerName"',
      [storeId, name, address, phone || '', isActive ?? true, managerName || '']
    );
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error creating store:', error);
    res.status(500).json({ error: 'Failed to create store' });
  }
});

app.put('/api/stores/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, address, phone, isActive, managerName } = req.body;
    
    if (!name || !address) {
      return res.status(400).json({ error: 'Name and address are required' });
    }
    
    const result = await pool.query(
      'UPDATE stores SET name = $1, address = $2, phone = $3, is_active = $4, manager_name = $5, updated_at = CURRENT_TIMESTAMP WHERE id = $6 RETURNING id, name, address, phone, is_active as "isActive", manager_name as "managerName"',
      [name, address, phone || '', isActive, managerName || '', id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Store not found' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating store:', error);
    res.status(500).json({ error: 'Failed to update store' });
  }
});

app.delete('/api/stores/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM stores WHERE id = $1', [id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting store:', error);
    res.status(500).json({ error: 'Failed to delete store' });
  }
});

app.listen(port, '0.0.0.0', () => {
  console.log(`Server running on port ${port}`);
});
