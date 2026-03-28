const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const authMiddleware = require('../middlewares/auth');
const upload = require('../middlewares/upload');

// POST /products — 다중 이미지 (최대 5장)
router.post('/', authMiddleware, upload.array('images', 5), productController.create);

// GET /products/my — 내 판매상품 목록 (인증 필요, /:id 보다 먼저 등록)
router.get('/my', authMiddleware, productController.getMyProducts);

// GET /products
router.get('/', productController.getAll);

// GET /products/:id
router.get('/:id', productController.getById);

// PUT /products/:id — 다중 이미지
router.put('/:id', authMiddleware, upload.array('images', 5), productController.update);

// DELETE /products/:id
router.delete('/:id', authMiddleware, productController.delete);

module.exports = router;
