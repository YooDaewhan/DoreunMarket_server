const Coupon = require('../models/Coupon');

const ALLOWED_FIELDS = [
  'name', 'description', 'discount_type', 'discount_value',
  'apply_type', 'apply_target', 'start_at', 'end_at', 'max_count', 'status',
];

const couponController = {
  // 내 쿠폰 목록 — GET /coupons/my
  async getMy(req, res, next) {
    try {
      const { page, limit, search } = req.query;
      const data = await Coupon.findByUserId(req.user.id, { page, limit, search });
      res.json({ success: true, data });
    } catch (e) { next(e); }
  },

  // 쿠폰 발행 — POST /coupons
  async create(req, res, next) {
    try {
      const { name, discount_type, discount_value, apply_type } = req.body;
      if (!name)           return res.status(400).json({ success: false, message: '쿠폰 이름을 입력해주세요.' });
      if (!discount_value) return res.status(400).json({ success: false, message: '할인값을 입력해주세요.' });
      if (discount_type === 'rate' && (Number(discount_value) < 1 || Number(discount_value) > 100))
        return res.status(400).json({ success: false, message: '할인율은 1~100 사이여야 합니다.' });

      const result = await Coupon.create({
        user_id:        req.user.id,
        name:           name.trim(),
        description:    req.body.description || null,
        discount_type:  discount_type || 'rate',
        discount_value: Number(discount_value),
        apply_type:     apply_type || 'all',
        apply_target:   req.body.apply_target || null,
        start_at:       req.body.start_at || null,
        end_at:         req.body.end_at   || null,
        max_count:      req.body.max_count ? Number(req.body.max_count) : null,
      });
      res.status(201).json({ success: true, message: '쿠폰이 발행되었습니다.', data: { couponId: result.insertId, coupon_code: result.coupon_code } });
    } catch (e) { next(e); }
  },

  // 쿠폰 상세 — GET /coupons/:id
  async getById(req, res, next) {
    try {
      const coupon = await Coupon.findById(req.params.id);
      if (!coupon) return res.status(404).json({ success: false, message: '쿠폰을 찾을 수 없습니다.' });
      if (coupon.user_id !== req.user.id)
        return res.status(403).json({ success: false, message: '접근 권한이 없습니다.' });
      res.json({ success: true, data: coupon });
    } catch (e) { next(e); }
  },

  // 쿠폰 수정 — PUT /coupons/:id
  async update(req, res, next) {
    try {
      const coupon = await Coupon.findById(req.params.id);
      if (!coupon) return res.status(404).json({ success: false, message: '쿠폰을 찾을 수 없습니다.' });
      if (coupon.user_id !== req.user.id)
        return res.status(403).json({ success: false, message: '수정 권한이 없습니다.' });

      const fields = {};
      ALLOWED_FIELDS.forEach(f => {
        if (req.body[f] !== undefined) fields[f] = req.body[f];
      });
      if (Object.keys(fields).length > 0) await Coupon.update(req.params.id, fields);
      res.json({ success: true, message: '쿠폰이 수정되었습니다.' });
    } catch (e) { next(e); }
  },

  // 상품에 사용 가능한 쿠폰 목록 — GET /coupons/usable/:productId
  async getUsableForProduct(req, res, next) {
    try {
      const pool = require('../config/db');
      const productId = Number(req.params.productId);

      // 상품 정보 조회 (seller, category, subcategory)
      const [[product]] = await pool.query(
        'SELECT id, user_id, category, subcategory FROM products WHERE id = ? AND status != "deleted"',
        [productId]
      );
      if (!product) return res.status(404).json({ success: false, message: '상품을 찾을 수 없습니다.' });

      const coupons = await Coupon.findUsableForProduct(
        req.user.id,
        productId,
        product.user_id,
        product.category,
        product.subcategory
      );
      res.json({ success: true, data: coupons });
    } catch (e) { next(e); }
  },

  // 쿠폰 코드로 조회 (공개) — GET /coupons/code/:code
  // Authorization 헤더가 있으면 사용자별 수령 상태도 포함
  async getByCode(req, res, next) {
    try {
      // 로그인 여부와 관계없이 쿠폰 정보 제공
      // JWT가 있으면 userId 추적, 없으면 null
      let userId = null;
      const auth = req.headers.authorization;
      if (auth && auth.startsWith('Bearer ')) {
        try {
          const jwt = require('jsonwebtoken');
          const decoded = jwt.verify(auth.split(' ')[1], process.env.JWT_SECRET);
          userId = decoded.id;
        } catch {}
      }
      const coupon = await Coupon.findByCode(req.params.code, userId);
      if (!coupon) return res.status(404).json({ success: false, message: '쿠폰을 찾을 수 없습니다.' });
      res.json({ success: true, data: coupon });
    } catch (e) { next(e); }
  },

  // 쿠폰 등록 (claim) — POST /coupons/claim
  async claim(req, res, next) {
    try {
      const { coupon_code } = req.body;
      if (!coupon_code) return res.status(400).json({ success: false, message: '쿠폰 코드를 입력해주세요.' });

      const coupon = await Coupon.findByCode(coupon_code.trim().toUpperCase());
      if (!coupon) return res.status(404).json({ success: false, message: '없는 쿠폰 코드입니다.' });

      const result = await Coupon.claim(coupon.id, req.user.id);
      res.json({ success: true, message: '쿠폰이 등록되었습니다!', data: { coupon: result.coupon } });
    } catch (e) {
      // 메시지별 HTTP 상태코드 분리
      let status = 400;
      if (e.message === '이미 등록된 쿠폰입니다.'  ) status = 409;
      if (e.message === '이미 사용한 쿠폰입니다.'   ) status = 409;
      if (e.message === '쿠폰 발급 한도에 도달했습니다.') status = 410; // Gone
      if (e.message === '만료된 쿠폰입니다.'           ) status = 410;
      res.status(status).json({ success: false, message: e.message });
    }
  },

  // 내가 등록한 쿠폰 목록 — GET /coupons/my-claims
  async getMyClaims(req, res, next) {
    try {
      const coupons = await Coupon.getUserCoupons(req.user.id);
      res.json({ success: true, data: coupons });
    } catch (e) { next(e); }
  },

  // 발급 현황 (판매자) — GET /coupons/:id/claims
  async getClaims(req, res, next) {
    try {
      const coupon = await Coupon.findById(req.params.id);
      if (!coupon) return res.status(404).json({ success: false, message: '쿠폰을 찾을 수 없습니다.' });
      if (coupon.user_id !== req.user.id)
        return res.status(403).json({ success: false, message: '접근 권한이 없습니다.' });
      const { page, limit } = req.query;
      const data = await Coupon.getCouponClaims(req.params.id, { page, limit });
      res.json({ success: true, data });
    } catch (e) { next(e); }
  },

  // 쿠폰 삭제 — DELETE /coupons/:id
  async delete(req, res, next) {
    try {
      const coupon = await Coupon.findById(req.params.id);
      if (!coupon) return res.status(404).json({ success: false, message: '쿠폰을 찾을 수 없습니다.' });
      if (coupon.user_id !== req.user.id)
        return res.status(403).json({ success: false, message: '삭제 권한이 없습니다.' });
      await Coupon.delete(req.params.id);
      res.json({ success: true, message: '쿠폰이 삭제되었습니다.' });
    } catch (e) { next(e); }
  },
};

module.exports = couponController;
