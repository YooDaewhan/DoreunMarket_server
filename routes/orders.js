const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const authMiddleware = require('../middlewares/auth');

// POST /orders - 주문 생성
router.post('/', authMiddleware, orderController.create);

// GET /orders - 내 주문 목록 (페이지네이션)
router.get('/', authMiddleware, orderController.getMyOrders);

// GET /orders/:orderId - 주문 상세 조회
router.get('/:orderId', authMiddleware, orderController.getOrderDetail);

module.exports = router;
