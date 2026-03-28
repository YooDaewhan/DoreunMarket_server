const User = require('../models/User');
const Product = require('../models/Product');

const userController = {
  // 내 정보 조회
  async getMe(req, res, next) {
    try {
      const user = await User.findById(req.user.id);
      if (!user) {
        return res.status(404).json({ success: false, message: '사용자를 찾을 수 없습니다.' });
      }
      res.json({ success: true, data: user });
    } catch (error) {
      next(error);
    }
  },

  // 주소 저장
  async updateAddress(req, res, next) {
    try {
      const { address, address_detail, zipcode } = req.body;
      if (!address) {
        return res.status(400).json({ success: false, message: '주소를 입력해주세요.' });
      }
      await User.updateAddress(req.user.id, {
        address,
        address_detail: address_detail || null,
        zipcode:        zipcode        || null,
      });
      const updated = await User.findById(req.user.id);
      res.json({ success: true, message: '주소가 저장되었습니다.', data: updated });
    } catch (error) {
      next(error);
    }
  },

  // 연락처 저장
  async updatePhone(req, res, next) {
    try {
      const { phone } = req.body;
      if (!phone) {
        return res.status(400).json({ success: false, message: '연락처를 입력해주세요.' });
      }
      await User.updatePhone(req.user.id, phone);
      const updated = await User.findById(req.user.id);
      res.json({ success: true, message: '연락처가 저장되었습니다.', data: updated });
    } catch (error) {
      next(error);
    }
  },

  // 내 판매상품 목록 — GET /user/products
  async getMyProducts(req, res, next) {
    try {
      const { page, limit, search } = req.query;
      const data = await Product.findByUserId(req.user.id, { page, limit, search });
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },
};

module.exports = userController;
