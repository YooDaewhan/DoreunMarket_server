const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const authMiddleware = require('../middlewares/auth');

// GET  /user/me           — 내 정보 조회
router.get('/me', authMiddleware, userController.getMe);

// GET  /user/products     — 내 판매상품 목록
router.get('/products', authMiddleware, userController.getMyProducts);

// PUT  /user/address      — 주소 저장
router.put('/address', authMiddleware, userController.updateAddress);

// PUT  /user/phone        — 연락처 저장
router.put('/phone', authMiddleware, userController.updatePhone);

module.exports = router;
