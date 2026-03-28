const pool = require('../config/db');

const Payment = {
  async createLog({ order_id, user_id, amount, status }) {
    const [result] = await pool.query(
      'INSERT INTO payment_logs (order_id, user_id, amount, status) VALUES (?, ?, ?, ?)',
      [order_id, user_id, amount, status || 'ready']
    );
    return result;
  },

  async updateLog(orderId, { payment_key, status, error_message, raw_response }) {
    const [result] = await pool.query(
      `UPDATE payment_logs SET payment_key = ?, status = ?, error_message = ?, raw_response = ?
       WHERE order_id = ? ORDER BY created_at DESC LIMIT 1`,
      [payment_key || null, status, error_message || null, raw_response || null, orderId]
    );
    return result;
  },

  async findLogsByOrderId(orderId) {
    const [rows] = await pool.query(
      'SELECT * FROM payment_logs WHERE order_id = ? ORDER BY created_at DESC',
      [orderId]
    );
    return rows;
  }
};

module.exports = Payment;
