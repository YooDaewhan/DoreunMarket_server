const pool = require('../config/db');

const User = {
  // 회원가입 — 주소 포함
  async create({ username, email, password, name, phone, address, address_detail, zipcode }) {
    const [result] = await pool.query(
      `INSERT INTO users
         (username, email, password, name, phone, address, address_detail, zipcode)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        username,
        email,
        password,
        name,
        phone        || null,
        address      || null,
        address_detail || null,
        zipcode      || null,
      ]
    );
    return result;
  },

  async findByEmail(email) {
    const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    return rows[0] || null;
  },

  async findByUsername(username) {
    const [rows] = await pool.query('SELECT * FROM users WHERE username = ?', [username]);
    return rows[0] || null;
  },

  async findById(id) {
    const [rows] = await pool.query(
      `SELECT id, username, email, name, phone,
              address, address_detail, zipcode,
              role, created_at
       FROM users WHERE id = ?`,
      [id]
    );
    return rows[0] || null;
  },

  // 주소 업데이트 (마이페이지 배송지 수정)
  async updateAddress(id, { address, address_detail, zipcode }) {
    const [result] = await pool.query(
      `UPDATE users
       SET address = ?, address_detail = ?, zipcode = ?
       WHERE id = ?`,
      [address, address_detail || null, zipcode || null, id]
    );
    return result;
  },

  // 관리자 - 전체 회원 목록 (페이지네이션 + 이름 검색)
  async findAllAdmin({ page = 1, limit = 10, search = '' } = {}) {
    const offset = (Number(page) - 1) * Number(limit);
    const like = `%${search}%`;
    const [rows] = await pool.query(
      `SELECT id, username, email, name, phone, address, role, created_at
       FROM users
       WHERE name LIKE ? OR username LIKE ? OR email LIKE ?
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`,
      [like, like, like, Number(limit), offset]
    );
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) as total FROM users
       WHERE name LIKE ? OR username LIKE ? OR email LIKE ?`,
      [like, like, like]
    );
    return { users: rows, total };
  },

  // 관리자 - 특정 회원 구매 로그
  async findOrdersByUserId(userId) {
    const [orders] = await pool.query(
      `SELECT o.order_id, o.total_amount, o.status, o.address, o.created_at
       FROM orders o
       WHERE o.user_id = ?
       ORDER BY o.created_at DESC`,
      [userId]
    );
    for (const order of orders) {
      const [items] = await pool.query(
        `SELECT oi.quantity, oi.price, p.title, p.category, p.subcategory
         FROM order_items oi
         JOIN products p ON oi.product_id = p.id
         WHERE oi.order_id = ?`,
        [order.order_id]
      );
      order.items = items;
    }
    return orders;
  },

  // 연락처 업데이트
  async updatePhone(id, phone) {
    const [result] = await pool.query(
      'UPDATE users SET phone = ? WHERE id = ?',
      [phone || null, id]
    );
    return result;
  },
};

module.exports = User;
