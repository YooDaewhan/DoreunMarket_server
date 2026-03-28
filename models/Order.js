const pool = require('../config/db');

const Order = {
  async create({ order_id, user_id, total_amount, address, address_detail, zipcode }) {
    const [result] = await pool.query(
      `INSERT INTO orders (order_id, user_id, total_amount, address, address_detail, zipcode)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [order_id, user_id, total_amount, address || null, address_detail || null, zipcode || null]
    );
    return result;
  },

  async createOrderItems(order_id, items) {
    const values = items.map(item => [order_id, item.product_id, item.quantity, item.price]);
    const [result] = await pool.query(
      'INSERT INTO order_items (order_id, product_id, quantity, price) VALUES ?',
      [values]
    );
    return result;
  },

  async findByUserId(userId, { page = 1, limit = 20 } = {}) {
    const [rows] = await pool.query(
      `SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [userId, Number(limit), (Number(page) - 1) * Number(limit)]
    );

    // 각 주문의 아이템 조회
    for (const order of rows) {
      const [items] = await pool.query(
        `SELECT oi.*, p.title, p.image, p.category, p.subcategory
         FROM order_items oi
         JOIN products p ON oi.product_id = p.id
         WHERE oi.order_id = ?`,
        [order.order_id]
      );
      order.items = items;
    }

    const [countRows] = await pool.query(
      'SELECT COUNT(*) as total FROM orders WHERE user_id = ?',
      [userId]
    );

    return { orders: rows, total: countRows[0].total };
  },

  async findByOrderId(orderId) {
    const [rows] = await pool.query('SELECT * FROM orders WHERE order_id = ?', [orderId]);
    if (!rows[0]) return null;

    const [items] = await pool.query(
      `SELECT oi.*, p.title, p.image, p.category, p.subcategory
       FROM order_items oi
       JOIN products p ON oi.product_id = p.id
       WHERE oi.order_id = ?`,
      [orderId]
    );
    rows[0].items = items;
    return rows[0];
  },

  async updateStatus(orderId, status) {
    const [result] = await pool.query(
      'UPDATE orders SET status = ? WHERE order_id = ?',
      [status, orderId]
    );
    return result;
  },

  async updatePayment(orderId, { payment_key, payment_method, status }) {
    const [result] = await pool.query(
      'UPDATE orders SET payment_key = ?, payment_method = ?, status = ? WHERE order_id = ?',
      [payment_key, payment_method || null, status, orderId]
    );
    return result;
  }
};

module.exports = Order;
