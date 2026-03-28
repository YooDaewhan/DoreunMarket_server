const express = require('express');
const router  = express.Router();
const couponController = require('../controllers/couponController');
const authMiddleware   = require('../middlewares/auth');

// ── 고정 경로 (/:id 보다 먼저) ────────────────────────────────

// 내 쿠폰 목록 (발행한 쿠폰)
router.get('/my', authMiddleware, couponController.getMy);

// 내가 등록한 쿠폰 목록
router.get('/my-claims', authMiddleware, couponController.getMyClaims);

// 쿠폰 등록 (claim)
router.post('/claim', authMiddleware, couponController.claim);

// 쿠폰 코드로 조회 (공개 — 딥링크용)
router.get('/code/:code', couponController.getByCode);

// 상품에 사용가능한 쿠폰 목록 (인증 필요)
router.get('/usable/:productId', authMiddleware, couponController.getUsableForProduct);

// 쿠폰 발행
router.post('/', authMiddleware, couponController.create);

// ── 동적 경로 ─────────────────────────────────────────────────

// 발급 현황 (/:id/claims — /:id 보다 먼저)
router.get('/:id/claims', authMiddleware, couponController.getClaims);

// 쿠폰 상세
router.get('/:id', authMiddleware, couponController.getById);

// 쿠폰 수정
router.put('/:id', authMiddleware, couponController.update);

// 쿠폰 삭제
router.delete('/:id', authMiddleware, couponController.delete);

module.exports = router;
