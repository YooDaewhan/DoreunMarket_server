const Product = require('../models/Product');

const productController = {
  // ── 상품 등록 ─────────────────────────────────────────────────
  async create(req, res, next) {
    try {
      const { title, description, price, category, subcategory, stock } = req.body;

      if (!title || !price || !category || !subcategory) {
        return res.status(400).json({
          success: false,
          message: '필수 항목을 입력해주세요. (title, price, category, subcategory)'
        });
      }

      if (!['agriculture', 'fishery'].includes(category)) {
        return res.status(400).json({
          success: false,
          message: 'category는 agriculture 또는 fishery만 가능합니다.'
        });
      }

      // 다중 이미지 처리 (req.files) + 단일 폴백 (req.file)
      let images = [];
      if (req.files && req.files.length > 0) {
        images = req.files.map(f => `/uploads/${f.filename}`);
      } else if (req.file) {
        images = [`/uploads/${req.file.filename}`];
      }

      const result = await Product.create({
        user_id: req.user.id,
        title,
        description,
        price: Number(price),
        category,
        subcategory,
        image: images[0] || null,
        stock: Number(stock) || 0,
        images,
      });

      res.status(201).json({
        success: true,
        message: '상품이 등록되었습니다.',
        data: { productId: result.insertId }
      });
    } catch (error) {
      next(error);
    }
  },

  // ── 내 판매상품 목록 ────────────────────────────────────────────
  async getMyProducts(req, res, next) {
    try {
      const { page, limit, search } = req.query;
      const data = await Product.findByUserId(req.user.id, { page, limit, search });
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  // ── 상품 목록 ─────────────────────────────────────────────────
  async getAll(req, res, next) {
    try {
      const { category, subcategory, page, limit } = req.query;
      const data = await Product.findAll({ category, subcategory, page, limit });
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  // ── 상품 상세 (images 배열 포함) ──────────────────────────────
  async getById(req, res, next) {
    try {
      const product = await Product.findById(req.params.id);
      if (!product || product.status === 'deleted') {
        return res.status(404).json({ success: false, message: '상품을 찾을 수 없습니다.' });
      }
      res.json({ success: true, data: product });
    } catch (error) {
      next(error);
    }
  },

  // ── 상품 수정 ─────────────────────────────────────────────────
  async update(req, res, next) {
    try {
      const product = await Product.findById(req.params.id);
      if (!product) {
        return res.status(404).json({ success: false, message: '상품을 찾을 수 없습니다.' });
      }

      if (product.user_id !== req.user.id && req.user.role !== 'admin') {
        return res.status(403).json({ success: false, message: '수정 권한이 없습니다.' });
      }

      const fields = {};
      const allowedFields = ['title', 'description', 'price', 'category', 'subcategory', 'stock', 'status', 'discount_rate', 'discount_start', 'discount_end'];
      allowedFields.forEach(field => {
        if (req.body[field] !== undefined) fields[field] = req.body[field];
      });

      // 새 이미지가 업로드된 경우
      if (req.files && req.files.length > 0) {
        const images = req.files.map(f => `/uploads/${f.filename}`);
        fields.image = images[0];
        await Product.replaceImages(product.id, images);
      } else if (req.file) {
        fields.image = `/uploads/${req.file.filename}`;
        await Product.replaceImages(product.id, [fields.image]);
      }

      if (Object.keys(fields).length > 0) {
        await Product.update(req.params.id, fields);
      }

      res.json({ success: true, message: '상품이 수정되었습니다.' });
    } catch (error) {
      next(error);
    }
  },

  // ── 상품 삭제 ─────────────────────────────────────────────────
  async delete(req, res, next) {
    try {
      const product = await Product.findById(req.params.id);
      if (!product) {
        return res.status(404).json({ success: false, message: '상품을 찾을 수 없습니다.' });
      }

      if (product.user_id !== req.user.id && req.user.role !== 'admin') {
        return res.status(403).json({ success: false, message: '삭제 권한이 없습니다.' });
      }

      await Product.delete(req.params.id);
      res.json({ success: true, message: '상품이 삭제되었습니다.' });
    } catch (error) {
      next(error);
    }
  }
};

module.exports = productController;
