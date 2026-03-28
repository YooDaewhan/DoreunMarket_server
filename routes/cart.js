const express = require('express');
const router = express.Router();
const cartController = require('../controllers/cartController');
const authMiddleware = require('../middlewares/auth');

// GET /cart
router.get('/', authMiddleware, cartController.getCart);

// POST /cart
router.post('/', authMiddleware, cartController.addItem);

// PUT /cart/:id — 수량 수정
router.put('/:id', authMiddleware, cartController.updateQuantity);

// DELETE /cart/:id
router.delete('/:id', authMiddleware, cartController.removeItem);

module.exports = router;
