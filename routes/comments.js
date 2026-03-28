const express = require('express');
const router = express.Router();
const commentController = require('../controllers/commentController');
const authMiddleware = require('../middlewares/auth');

// GET /comments/:productId
router.get('/:productId', commentController.getByProductId);

// POST /comments
router.post('/', authMiddleware, commentController.create);

// DELETE /comments/:id
router.delete('/:id', authMiddleware, commentController.delete);

module.exports = router;
