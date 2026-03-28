const express = require('express');
const router = express.Router();
const adminUserController    = require('../controllers/adminUserController');
const adminProductController = require('../controllers/adminProductController');
const authMiddleware = require('../middlewares/auth');
const adminMiddleware = require('../middlewares/admin');

const adminOnly = [authMiddleware, adminMiddleware];

// 회원 관리
router.get('/users',              ...adminOnly, adminUserController.getUsers);
router.get('/users/:id',          ...adminOnly, adminUserController.getUser);
router.get('/users/:id/orders',   ...adminOnly, adminUserController.getUserOrders);

// 상품 관리
router.get('/products',              ...adminOnly, adminProductController.getProducts);
router.get('/products/:id',          ...adminOnly, adminProductController.getProduct);
router.patch('/products/:id/status', ...adminOnly, adminProductController.updateStatus);

module.exports = router;
