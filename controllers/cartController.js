const Cart = require('../models/Cart');

const cartController = {
  // 장바구니 조회
  async getCart(req, res, next) {
    try {
      const items = await Cart.findByUserId(req.user.id);

      const totalAmount = items.reduce((sum, item) => {
        return sum + (item.price * item.quantity);
      }, 0);

      res.json({
        success: true,
        data: { items, totalAmount, itemCount: items.length }
      });
    } catch (error) {
      next(error);
    }
  },

  // 장바구니 추가
  async addItem(req, res, next) {
    try {
      const { product_id, quantity } = req.body;

      if (!product_id) {
        return res.status(400).json({ success: false, message: '상품 ID를 입력해주세요.' });
      }

      await Cart.addItem({
        user_id: req.user.id,
        product_id,
        quantity: quantity || 1
      });

      res.status(201).json({ success: true, message: '장바구니에 추가되었습니다.' });
    } catch (error) {
      next(error);
    }
  },

  // 수량 수정
  async updateQuantity(req, res, next) {
    try {
      const { quantity } = req.body;
      if (!quantity || quantity < 1)
        return res.status(400).json({ success: false, message: '수량은 1 이상이어야 합니다.' });
      const result = await Cart.updateQuantity(req.params.id, req.user.id, Number(quantity));
      if (result.affectedRows === 0)
        return res.status(404).json({ success: false, message: '항목을 찾을 수 없습니다.' });
      res.json({ success: true, message: '수량이 수정되었습니다.' });
    } catch (error) { next(error); }
  },

  // 장바구니 삭제
  async removeItem(req, res, next) {
    try {
      const result = await Cart.removeItem(req.params.id, req.user.id);

      if (result.affectedRows === 0) {
        return res.status(404).json({ success: false, message: '장바구니 항목을 찾을 수 없습니다.' });
      }

      res.json({ success: true, message: '장바구니에서 삭제되었습니다.' });
    } catch (error) {
      next(error);
    }
  }
};

module.exports = cartController;
