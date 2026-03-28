const User = require('../models/User');

const adminUserController = {
  // GET /admin/users?page=1&limit=10&search=
  async getUsers(req, res, next) {
    try {
      const { page = 1, limit = 10, search = '' } = req.query;
      const result = await User.findAllAdmin({ page, limit, search });
      res.json({ success: true, data: result });
    } catch (e) { next(e); }
  },

  // GET /admin/users/:id
  async getUser(req, res, next) {
    try {
      const user = await User.findById(req.params.id);
      if (!user) return res.status(404).json({ success: false, message: '회원을 찾을 수 없습니다.' });
      res.json({ success: true, data: user });
    } catch (e) { next(e); }
  },

  // GET /admin/users/:id/orders
  async getUserOrders(req, res, next) {
    try {
      const user = await User.findById(req.params.id);
      if (!user) return res.status(404).json({ success: false, message: '회원을 찾을 수 없습니다.' });
      const orders = await User.findOrdersByUserId(req.params.id);
      res.json({ success: true, data: orders });
    } catch (e) { next(e); }
  },
};

module.exports = adminUserController;
