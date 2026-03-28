const pool = require('../config/db');

const Comment = {
  async create({ product_id, user_id, content }) {
    const [result] = await pool.query(
      'INSERT INTO comments (product_id, user_id, content) VALUES (?, ?, ?)',
      [product_id, user_id, content]
    );
    return result;
  },

  // 댓글 목록 (최신순, 페이지네이션)
  async findByProductId(productId, { page = 1, limit = 4 } = {}) {
    const offset = (Number(page) - 1) * Number(limit);

    const [rows] = await pool.query(
      `SELECT c.*, u.username, u.name as user_name
       FROM comments c
       JOIN users u ON c.user_id = u.id
       WHERE c.product_id = ?
       ORDER BY c.created_at DESC
       LIMIT ? OFFSET ?`,
      [productId, Number(limit), offset]
    );

    const [countRows] = await pool.query(
      'SELECT COUNT(*) as total FROM comments WHERE product_id = ?',
      [productId]
    );

    const total = countRows[0].total;
    const totalPages = Math.ceil(total / Number(limit));

    return {
      comments: rows,
      total,
      page: Number(page),
      limit: Number(limit),
      totalPages,
      hasMore: Number(page) < totalPages,
    };
  },

  async findById(id) {
    const [rows] = await pool.query('SELECT * FROM comments WHERE id = ?', [id]);
    return rows[0] || null;
  },

  async delete(id) {
    const [result] = await pool.query('DELETE FROM comments WHERE id = ?', [id]);
    return result;
  }
};

module.exports = Comment;
