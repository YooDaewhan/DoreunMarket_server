const pool = require('../config/db');

const Cart = {
  async findByUserId(userId) {
    const [rows] = await pool.query(
      `SELECT c.*, p.title, p.price, p.image, p.category, p.subcategory,
              p.status as product_status,
              p.user_id as seller_id,
              p.discount_rate, p.discount_start, p.discount_end
       FROM cart c
       JOIN products p ON c.product_id = p.id
       WHERE c.user_id = ?
       ORDER BY c.created_at DESC`,
      [userId]
    );
    return rows;
  },

  async addItem({ user_id, product_id, quantity }) {
    const [existing] = await pool.query(
      'SELECT id, quantity FROM cart WHERE user_id = ? AND product_id = ?',
      [user_id, product_id]
    );
    if (existing.length > 0) {
      const [result] = await pool.query(
        'UPDATE cart SET quantity = quantity + ? WHERE id = ?',
        [quantity || 1, existing[0].id]
      );
      return result;
    }
    const [result] = await pool.query(
      'INSERT INTO cart (user_id, product_id, quantity) VALUES (?, ?, ?)',
      [user_id, product_id, quantity || 1]
    );
    return result;
  },

  // 수량 수정
  async updateQuantity(id, userId, quantity) {
    if (quantity < 1) quantity = 1;
    const [result] = await pool.query(
      'UPDATE cart SET quantity = ? WHERE id = ? AND user_id = ?',
      [quantity, id, userId]
    );
    return result;
  },

  async removeItem(id, userId) {
    const [result] = await pool.query(
      'DELETE FROM cart WHERE id = ? AND user_id = ?',
      [id, userId]
    );
    return result;
  },

  async clearByUserId(userId) {
    const [result] = await pool.query('DELETE FROM cart WHERE user_id = ?', [userId]);
    return result;
  }
};

module.exports = Cart;
