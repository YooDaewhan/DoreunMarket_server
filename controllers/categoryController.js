const Category = require('../models/Category');

const categoryController = {
  // GET /categories
  async getAll(req, res, next) {
    try {
      const categories = await Category.findAll();
      res.json({ success: true, data: categories });
    } catch (e) { next(e); }
  },

  // GET /categories/:id
  async getOne(req, res, next) {
    try {
      const cat = await Category.findById(req.params.id);
      if (!cat) return res.status(404).json({ success: false, message: '카테고리를 찾을 수 없습니다.' });
      res.json({ success: true, data: cat });
    } catch (e) { next(e); }
  },

  // POST /categories  - 최상위 카테고리 생성
  async create(req, res, next) {
    try {
      const { key, label, icon, sort_order } = req.body;
      if (!key || !label) return res.status(400).json({ success: false, message: 'key와 label은 필수입니다.' });
      const id = await Category.create({ key, label, icon, sort_order });
      const created = await Category.findById(id);
      res.status(201).json({ success: true, data: created });
    } catch (e) { next(e); }
  },

  // PUT /categories/:id  - 카테고리 수정
  async update(req, res, next) {
    try {
      const cat = await Category.findById(req.params.id);
      if (!cat) return res.status(404).json({ success: false, message: '카테고리를 찾을 수 없습니다.' });
      const { key, label, icon, sort_order } = req.body;
      await Category.update(req.params.id, { key, label, icon, sort_order });
      const updated = await Category.findById(req.params.id);
      res.json({ success: true, data: updated });
    } catch (e) { next(e); }
  },

  // DELETE /categories/:id  - 카테고리 삭제
  async delete(req, res, next) {
    try {
      const cat = await Category.findById(req.params.id);
      if (!cat) return res.status(404).json({ success: false, message: '카테고리를 찾을 수 없습니다.' });
      await Category.delete(req.params.id);
      res.json({ success: true, message: '삭제되었습니다.' });
    } catch (e) { next(e); }
  },

  // POST /categories/:id/subcategories  - 서브카테고리 생성
  async createSub(req, res, next) {
    try {
      const cat = await Category.findById(req.params.id);
      if (!cat) return res.status(404).json({ success: false, message: '카테고리를 찾을 수 없습니다.' });
      const { name, sort_order } = req.body;
      if (!name) return res.status(400).json({ success: false, message: 'name은 필수입니다.' });
      const subId = await Category.createSub({ category_id: cat.id, name, sort_order });
      const sub = await Category.findSubById(subId);
      res.status(201).json({ success: true, data: sub });
    } catch (e) { next(e); }
  },

  // PUT /categories/subs/:subId  - 서브카테고리 수정
  async updateSub(req, res, next) {
    try {
      const sub = await Category.findSubById(req.params.subId);
      if (!sub) return res.status(404).json({ success: false, message: '서브카테고리를 찾을 수 없습니다.' });
      const { name, sort_order } = req.body;
      await Category.updateSub(req.params.subId, { name, sort_order });
      const updated = await Category.findSubById(req.params.subId);
      res.json({ success: true, data: updated });
    } catch (e) { next(e); }
  },

  // DELETE /categories/subs/:subId  - 서브카테고리 삭제
  async deleteSub(req, res, next) {
    try {
      const sub = await Category.findSubById(req.params.subId);
      if (!sub) return res.status(404).json({ success: false, message: '서브카테고리를 찾을 수 없습니다.' });
      await Category.deleteSub(req.params.subId);
      res.json({ success: true, message: '삭제되었습니다.' });
    } catch (e) { next(e); }
  },
};

module.exports = categoryController;
