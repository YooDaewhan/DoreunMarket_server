const Comment = require('../models/Comment');

const commentController = {
  // 상품 댓글 조회
  async getByProductId(req, res, next) {
    try {
      const { page, limit } = req.query;
      const data = await Comment.findByProductId(req.params.productId, { page, limit });

      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  // 댓글 작성
  async create(req, res, next) {
    try {
      const { product_id, content } = req.body;

      if (!product_id || !content) {
        return res.status(400).json({
          success: false,
          message: '상품 ID와 댓글 내용을 입력해주세요.'
        });
      }

      const result = await Comment.create({
        product_id,
        user_id: req.user.id,
        content
      });

      res.status(201).json({
        success: true,
        message: '댓글이 작성되었습니다.',
        data: { commentId: result.insertId }
      });
    } catch (error) {
      next(error);
    }
  },

  // 댓글 삭제
  async delete(req, res, next) {
    try {
      const comment = await Comment.findById(req.params.id);
      if (!comment) {
        return res.status(404).json({ success: false, message: '댓글을 찾을 수 없습니다.' });
      }

      if (comment.user_id !== req.user.id && req.user.role !== 'admin') {
        return res.status(403).json({ success: false, message: '삭제 권한이 없습니다.' });
      }

      await Comment.delete(req.params.id);

      res.json({ success: true, message: '댓글이 삭제되었습니다.' });
    } catch (error) {
      next(error);
    }
  }
};

module.exports = commentController;
