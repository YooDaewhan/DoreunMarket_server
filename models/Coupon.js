const pool = require('../config/db');

// 고유 쿠폰 코드 생성 (예: DRM-A3K7P2)
const generateCouponCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 혼동 문자 제외
  let code = 'DRM-';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
};

// ISO → MariaDB DATETIME 포맷 (YYYY-MM-DD HH:MM:SS)
const toMySQL = (iso) => {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth()+1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
};

const Coupon = {
  // 쿠폰 발행 (coupon_code 자동 생성, 충돌 시 재시도)
  async create({ user_id, name, description, discount_type, discount_value, apply_type, apply_target, start_at, end_at, max_count }) {
    let coupon_code;
    let attempts = 0;
    while (attempts < 10) {
      coupon_code = generateCouponCode();
      const [exists] = await pool.query('SELECT id FROM coupons WHERE coupon_code = ?', [coupon_code]);
      if (!exists.length) break;
      attempts++;
    }
    const [result] = await pool.query(
      `INSERT INTO coupons
        (user_id, name, description, discount_type, discount_value, apply_type, apply_target, start_at, end_at, max_count, coupon_code)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [user_id, name, description || null, discount_type, discount_value, apply_type,
       apply_target || null, toMySQL(start_at), toMySQL(end_at), max_count || null, coupon_code]
    );
    result.coupon_code = coupon_code;
    return result;
  },

  // 내 쿠폰 목록 (검색 + 페이지네이션)
  async findByUserId(userId, { page = 1, limit = 20, search = '' } = {}) {
    const offset = (Number(page) - 1) * Number(limit);
    const like = `%${search}%`;
    const [rows] = await pool.query(
      `SELECT * FROM coupons
       WHERE user_id = ? AND (name LIKE ? OR description LIKE ?)
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`,
      [userId, like, like, Number(limit), offset]
    );
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) as total FROM coupons
       WHERE user_id = ? AND (name LIKE ? OR description LIKE ?)`,
      [userId, like, like]
    );
    return { coupons: rows, total, page: Number(page), limit: Number(limit) };
  },

  // 쿠폰 상세
  async findById(id) {
    const [rows] = await pool.query('SELECT * FROM coupons WHERE id = ?', [id]);
    return rows[0] || null;
  },

  // 쿠폰 수정
  async update(id, fields) {
    // 날짜 필드 ISO → MySQL 포맷 변환
    if (fields.start_at !== undefined) fields.start_at = toMySQL(fields.start_at);
    if (fields.end_at   !== undefined) fields.end_at   = toMySQL(fields.end_at);
    const keys   = Object.keys(fields);
    const values = Object.values(fields);
    const setClause = keys.map(k => `${k} = ?`).join(', ');
    const [result] = await pool.query(
      `UPDATE coupons SET ${setClause} WHERE id = ?`,
      [...values, id]
    );
    return result;
  },

  // 특정 상품에 사용가능한 유저 쿠폰 목록
  // - 쿠폰 발행자 === 상품 판매자
  // - 적용 범위(all / category / subcategory / product) 매칭
  // - 유저가 claim한 쿠폰 + status=available
  async findUsableForProduct(userId, productId, sellerId, category, subcategory) {
    const [rows] = await pool.query(
      `SELECT c.*, uc.id as claim_id, uc.status as claim_status
       FROM user_coupons uc
       JOIN coupons c ON uc.coupon_id = c.id
       WHERE uc.user_id = ?
         AND uc.status = 'available'
         AND c.status = 'active'
         AND c.user_id = ?
         AND (c.end_at IS NULL OR c.end_at > NOW())
         AND (c.start_at IS NULL OR c.start_at <= NOW())
         AND (
           c.apply_type = 'all'
           OR (c.apply_type = 'category'    AND c.apply_target = ? COLLATE utf8mb4_general_ci)
           OR (c.apply_type = 'subcategory' AND c.apply_target = ? COLLATE utf8mb4_general_ci)
           OR (c.apply_type = 'product'     AND c.apply_target = CAST(? AS CHAR) COLLATE utf8mb4_general_ci)
         )
       ORDER BY c.discount_value DESC`,
      [userId, sellerId, category, subcategory, productId]
    );
    return rows;
  },

  // 쿠폰 코드로 조회 (공개, 잔여 수량 + userId 전달 시 해당 유저 상태 포함)
  async findByCode(code, userId = null) {
    const [rows] = await pool.query('SELECT * FROM coupons WHERE coupon_code = ?', [code]);
    if (!rows[0]) return null;
    const coupon = rows[0];

    // 잔여 수량 계산
    coupon.remaining = coupon.max_count !== null
      ? Math.max(0, coupon.max_count - coupon.used_count)
      : null; // null = 무제한

    // 로그인된 사용자가 이미 수령했는지 확인
    if (userId) {
      const [uc] = await pool.query(
        'SELECT status FROM user_coupons WHERE coupon_id = ? AND user_id = ?',
        [coupon.id, userId]
      );
      coupon.user_claim_status = uc[0]?.status || null; // null=미수령, available, used
    } else {
      coupon.user_claim_status = null;
    }

    return coupon;
  },

  // 사용자 쿠폰 등록 (claim)
  async claim(couponId, userId) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      // 쿠폰 존재 + 상태 확인
      const [[coupon]] = await conn.query(
        'SELECT * FROM coupons WHERE id = ? FOR UPDATE', [couponId]
      );
      if (!coupon) throw new Error('쿠폰을 찾을 수 없습니다.');
      if (coupon.status === 'inactive') throw new Error('비활성화된 쿠폰입니다.');

      // 기간 확인
      const now = new Date();
      if (coupon.start_at && new Date(coupon.start_at) > now)
        throw new Error('아직 사용 기간이 아닙니다.');
      if (coupon.end_at && new Date(coupon.end_at) < now)
        throw new Error('만료된 쿠폰입니다.');

      // 최대 발행 수 확인
      if (coupon.max_count !== null && coupon.used_count >= coupon.max_count)
        throw new Error('쿠폰 발급 한도에 도달했습니다.');

      // 중복 등록 확인 (상태별 메시지 분리)
      const [dup] = await conn.query(
        'SELECT id, status FROM user_coupons WHERE coupon_id = ? AND user_id = ?', [couponId, userId]
      );
      if (dup.length > 0) {
        if (dup[0].status === 'used') throw new Error('이미 사용한 쿠폰입니다.');
        throw new Error('이미 등록된 쿠폰입니다.');
      }

      // 등록
      await conn.query(
        'INSERT INTO user_coupons (coupon_id, user_id) VALUES (?, ?)', [couponId, userId]
      );
      // used_count 증가
      await conn.query(
        'UPDATE coupons SET used_count = used_count + 1 WHERE id = ?', [couponId]
      );

      await conn.commit();
      return { coupon };
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  // 내가 등록한 쿠폰 목록
  async getUserCoupons(userId) {
    const [rows] = await pool.query(
      `SELECT uc.id as claim_id, uc.claimed_at, uc.used_at, uc.status as claim_status,
              c.*
       FROM user_coupons uc
       JOIN coupons c ON uc.coupon_id = c.id
       WHERE uc.user_id = ?
       ORDER BY uc.claimed_at DESC`,
      [userId]
    );
    return rows;
  },

  // 발급 현황 (판매자용) — 누가 언제 받았는지
  async getCouponClaims(couponId, { page = 1, limit = 20 } = {}) {
    const offset = (Number(page) - 1) * Number(limit);
    const [rows] = await pool.query(
      `SELECT uc.id, uc.claimed_at, uc.used_at, uc.status as claim_status,
              u.id as user_id, u.name as user_name, u.username, u.email
       FROM user_coupons uc
       JOIN users u ON uc.user_id = u.id
       WHERE uc.coupon_id = ?
       ORDER BY uc.claimed_at DESC
       LIMIT ? OFFSET ?`,
      [couponId, Number(limit), offset]
    );
    const [[{ total }]] = await pool.query(
      'SELECT COUNT(*) as total FROM user_coupons WHERE coupon_id = ?', [couponId]
    );
    return { claims: rows, total, page: Number(page) };
  },

  // 쿠폰 삭제
  async delete(id) {
    const [result] = await pool.query('DELETE FROM coupons WHERE id = ?', [id]);
    return result;
  },
};

module.exports = Coupon;
