const pool = require('../config/db');

const Category = {
  // 전체 조회 - categories + subcategories 조인
  async findAll() {
    const [cats] = await pool.query(
      'SELECT * FROM categories ORDER BY sort_order ASC, id ASC'
    );
    for (const cat of cats) {
      const [subs] = await pool.query(
        'SELECT * FROM subcategories WHERE category_id = ? ORDER BY sort_order ASC, id ASC',
        [cat.id]
      );
      cat.subcategories = subs;
    }
    return cats;
  },

  // 카테고리 단건
  async findById(id) {
    const [rows] = await pool.query('SELECT * FROM categories WHERE id = ?', [id]);
    if (!rows[0]) return null;
    const [subs] = await pool.query(
      'SELECT * FROM subcategories WHERE category_id = ? ORDER BY sort_order ASC, id ASC',
      [id]
    );
    rows[0].subcategories = subs;
    return rows[0];
  },

  // 서브카테고리 단건
  async findSubById(id) {
    const [rows] = await pool.query('SELECT * FROM subcategories WHERE id = ?', [id]);
    return rows[0] || null;
  },

  // 최상위 카테고리 생성
  async create({ key, label, icon = '', sort_order = 0 }) {
    const [result] = await pool.query(
      'INSERT INTO categories (key_name, label, icon, sort_order) VALUES (?, ?, ?, ?)',
      [key, label, icon, sort_order]
    );
    return result.insertId;
  },

  // 카테고리 수정
  async update(id, { key, label, icon, sort_order }) {
    const fields = [];
    const values = [];
    if (key        !== undefined) { fields.push('key_name = ?');   values.push(key); }
    if (label      !== undefined) { fields.push('label = ?');      values.push(label); }
    if (icon       !== undefined) { fields.push('icon = ?');       values.push(icon); }
    if (sort_order !== undefined) { fields.push('sort_order = ?'); values.push(sort_order); }
    if (!fields.length) return;
    values.push(id);
    await pool.query(`UPDATE categories SET ${fields.join(', ')} WHERE id = ?`, values);
  },

  // 카테고리 삭제 (subcategories는 FK CASCADE로 자동 삭제)
  async delete(id) {
    await pool.query('DELETE FROM categories WHERE id = ?', [id]);
  },

  // 서브카테고리 생성
  async createSub({ category_id, name, sort_order = 0 }) {
    const [result] = await pool.query(
      'INSERT INTO subcategories (category_id, name, sort_order) VALUES (?, ?, ?)',
      [category_id, name, sort_order]
    );
    return result.insertId;
  },

  // 서브카테고리 수정
  async updateSub(id, { name, sort_order }) {
    const fields = [];
    const values = [];
    if (name       !== undefined) { fields.push('name = ?');       values.push(name); }
    if (sort_order !== undefined) { fields.push('sort_order = ?'); values.push(sort_order); }
    if (!fields.length) return;
    values.push(id);
    await pool.query(`UPDATE subcategories SET ${fields.join(', ')} WHERE id = ?`, values);
  },

  // 서브카테고리 삭제
  async deleteSub(id) {
    await pool.query('DELETE FROM subcategories WHERE id = ?', [id]);
  },
};

module.exports = Category;
