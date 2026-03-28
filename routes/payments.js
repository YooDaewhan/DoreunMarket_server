const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const authMiddleware = require('../middlewares/auth');

// POST /payments/ready
router.post('/ready', authMiddleware, paymentController.ready);

// POST /payments/confirm  (토스 API 승인 → 재고차감)
router.post('/confirm', authMiddleware, paymentController.confirm);

// POST /payments/test-complete  (테스트 전용: orderId만으로 재고차감 + 주문완료)
router.post('/test-complete', authMiddleware, paymentController.testComplete);

module.exports = router;
