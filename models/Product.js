const pool = require('../config/db');

// ISO → MariaDB DATETIME 포맷
const toMySQL = (iso) => {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth()+1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
};

const Product = {
  // ── 상품 등록 (images: string[] 추가) ────────────────────────
  async create({ user_id, title, description, price, category, subcategory, image, stock, images }) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      // 대표 이미지 (첫 번째 또는 단일)
      const mainImage = images && images.length > 0 ? images[0] : (image || null);

      const [result] = await conn.query(
        `INSERT INTO products (user_id, title, description, price, category, subcategory, image, stock)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [user_id, title, description || null, price, category, subcategory, mainImage, stock || 0]
      );

      const productId = result.insertId;

      // product_images 에 전체 이미지 저장
      if (images && images.length > 0) {
        const imgValues = images.map((url, idx) => [productId, url, idx]);
        await conn.query(
          'INSERT INTO product_images (product_id, image_url, sort_order) VALUES ?',
          [imgValues]
        );
      }

      await conn.commit();
      return result;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  // ── 상품 목록 ────────────────────────────────────────────────
  async findAll({ category, subcategory, page = 1, limit = 20 }) {
    let query = `
      SELECT p.*, u.username as seller_name
      FROM products p
      JOIN users u ON p.user_id = u.id
      WHERE p.status IN ('active', 'soldout')
    `;
    const params = [];

    if (category) { query += ' AND p.category = ?'; params.push(category); }
    if (subcategory) { query += ' AND p.subcategory = ?'; params.push(subcategory); }

    query += ' ORDER BY p.created_at DESC LIMIT ? OFFSET ?';
    params.push(Number(limit), (Number(page) - 1) * Number(limit));

    const [rows] = await pool.query(query, params);

    let countQuery = 'SELECT COUNT(*) as total FROM products WHERE status IN ("active", "soldout")';
    const countParams = [];
    if (category) { countQuery += ' AND category = ?'; countParams.push(category); }
    if (subcategory) { countQuery += ' AND subcategory = ?'; countParams.push(subcategory); }
    const [countRows] = await pool.query(countQuery, countParams);

    return { products: rows, total: countRows[0].total, page: Number(page), limit: Number(limit) };
  },

  // ── 상품 상세 (다중 이미지 포함) ─────────────────────────────
  async findById(id) {
    const [rows] = await pool.query(
      `SELECT p.*, u.username as seller_name, u.name as seller_real_name
       FROM products p
       JOIN users u ON p.user_id = u.id
       WHERE p.id = ?`,
      [id]
    );
    if (!rows[0]) return null;

    const product = rows[0];

    // 다중 이미지 조회
    const [imgRows] = await pool.query(
      'SELECT image_url FROM product_images WHERE product_id = ? ORDER BY sort_order ASC',
      [id]
    );

    if (imgRows.length > 0) {
      product.images = imgRows.map(r => r.image_url);
    } else if (product.image) {
      // 기존 단일 이미지 폴백
      product.images = [product.image];
    } else {
      product.images = [];
    }

    return product;
  },

  async update(id, fields) {
    // 날짜 필드 ISO → MySQL 포맷 변환
    if (fields.discount_start !== undefined) fields.discount_start = toMySQL(fields.discount_start);
    if (fields.discount_end   !== undefined) fields.discount_end   = toMySQL(fields.discount_end);
    const keys = Object.keys(fields);
    const values = Object.values(fields);
    const setClause = keys.map(k => `${k} = ?`).join(', ');
    const [result] = await pool.query(
      `UPDATE products SET ${setClause} WHERE id = ?`,
      [...values, id]
    );
    return result;
  },

  // 다중 이미지 교체
  async replaceImages(productId, images) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query('DELETE FROM product_images WHERE product_id = ?', [productId]);
      if (images.length > 0) {
        const imgValues = images.map((url, idx) => [productId, url, idx]);
        await conn.query(
          'INSERT INTO product_images (product_id, image_url, sort_order) VALUES ?',
          [imgValues]
        );
        // 대표 이미지 업데이트
        await conn.query('UPDATE products SET image = ? WHERE id = ?', [images[0], productId]);
      }
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  // ── 재고 차감 (결제 완료 시 호출, 트랜잭션 conn 필수) ────────
  // items: [{ product_id, quantity }]
  // 재고가 부족한 상품이 있으면 에러를 throw → 호출부에서 rollback
  async decreaseStock(conn, items) {
    for (const item of items) {
      // FOR UPDATE 로 동시성 문제 방지
      const [rows] = await conn.query(
        'SELECT id, stock, status FROM products WHERE id = ? FOR UPDATE',
        [item.product_id]
      );
      if (!rows[0]) continue;

      const product = rows[0];

      if (product.stock < item.quantity) {
        throw new Error(`재고 부족: 상품 ID ${item.product_id} (남은 재고: ${product.stock}개)`);
      }

      const newStock = product.stock - item.quantity;
      const newStatus = newStock <= 0 ? 'soldout' : product.status === 'soldout' ? 'active' : product.status;

      await conn.query(
        'UPDATE products SET stock = ?, status = ? WHERE id = ?',
        [newStock, newStatus, item.product_id]
      );
    }
  },

  // 내 판매상품 목록 (user_id 기준, deleted 제외, 검색 지원)
  async findByUserId(userId, { page = 1, limit = 20, search = '' } = {}) {
    const offset = (Number(page) - 1) * Number(limit);
    const like = `%${search}%`;
    const [rows] = await pool.query(
      `SELECT id, title, price, category, subcategory, image, stock, status, created_at
       FROM products
       WHERE user_id = ? AND status != 'deleted' AND title LIKE ?
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`,
      [userId, like, Number(limit), offset]
    );
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) as total FROM products WHERE user_id = ? AND status != 'deleted' AND title LIKE ?`,
      [userId, like]
    );
    return { products: rows, total, page: Number(page), limit: Number(limit) };
  },

  async delete(id) {
    const [result] = await pool.query(
      'UPDATE products SET status = "deleted" WHERE id = ?',
      [id]
    );
    return result;
  },

  // 관리자 - 전체 상품 목록 (모든 status, 페이지네이션 + 검색)
  async findAllAdmin({ page = 1, limit = 20, search = '' } = {}) {
    const offset = (Number(page) - 1) * Number(limit);
    const like = `%${search}%`;
    const [rows] = await pool.query(
      `SELECT p.id, p.title, p.price, p.category, p.subcategory,
              p.stock, p.status, p.image, p.created_at,
              u.name as seller_name, u.username as seller_username
       FROM products p
       JOIN users u ON p.user_id = u.id
       WHERE p.title LIKE ? OR u.name LIKE ?
       ORDER BY p.created_at DESC
       LIMIT ? OFFSET ?`,
      [like, like, Number(limit), offset]
    );
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) as total FROM products p
       JOIN users u ON p.user_id = u.id
       WHERE p.title LIKE ? OR u.name LIKE ?`,
      [like, like]
    );
    return { products: rows, total };
  },

  // 관리자 - status 변경
  async updateStatus(id, status) {
    const [result] = await pool.query(
      'UPDATE products SET status = ? WHERE id = ?',
      [status, id]
    );
    return result;
  },
};

module.exports = Product;
