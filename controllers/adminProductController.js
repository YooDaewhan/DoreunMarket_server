const Product = require('../models/Product');

const VALID_STATUSES = ['active', 'soldout', 'deleted', 'pending'];

const adminProductController = {
  // GET /admin/products?page=1&limit=20&search=
  async getProducts(req, res, next) {
    try {
      const { page = 1, limit = 20, search = '' } = req.query;
      const result = await Product.findAllAdmin({ page, limit, search });
      res.json({ success: true, data: result });
    } catch (e) { next(e); }
  },

  // GET /admin/products/:id
  async getProduct(req, res, next) {
    try {
      const product = await Product.findById(req.params.id);
      if (!product) return res.status(404).json({ success: false, message: '상품을 찾을 수 없습니다.' });
      res.json({ success: true, data: product });
    } catch (e) { next(e); }
  },

  // PATCH /admin/products/:id/status
  async updateStatus(req, res, next) {
    try {
      const { status } = req.body;
      if (!VALID_STATUSES.includes(status)) {
        return res.status(400).json({ success: false, message: `유효하지 않은 status입니다. (${VALID_STATUSES.join(', ')})` });
      }
      const product = await Product.findById(req.params.id);
      if (!product) return res.status(404).json({ success: false, message: '상품을 찾을 수 없습니다.' });
      await Product.updateStatus(req.params.id, status);
      const updated = await Product.findById(req.params.id);
      res.json({ success: true, data: updated });
    } catch (e) { next(e); }
  },
};

module.exports = adminProductController;
