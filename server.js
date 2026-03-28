const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

require('./config/db');
const initDatabase = require('./config/initDb');

const app = express();
const PORT = process.env.PORT || 4000;

// ============ Middleware ============
app.use(cors({
  origin: true,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ============ Routes ============
const authRoutes       = require('./routes/auth');
const userRoutes       = require('./routes/user');
const productRoutes    = require('./routes/products');
const cartRoutes       = require('./routes/cart');
const orderRoutes      = require('./routes/orders');
const commentRoutes    = require('./routes/comments');
const paymentRoutes    = require('./routes/payments');
const categoryRoutes   = require('./routes/categories');
const adminRoutes      = require('./routes/admin');
const couponRoutes     = require('./routes/coupons');
const postcodeRoutes   = require('./routes/postcode');

app.use('/auth',        authRoutes);
app.use('/user',        userRoutes);
app.use('/products',    productRoutes);
app.use('/cart',        cartRoutes);
app.use('/orders',      orderRoutes);
app.use('/comments',    commentRoutes);
app.use('/payments',    paymentRoutes);
app.use('/categories',  categoryRoutes);
app.use('/admin',       adminRoutes);
app.use('/coupons',     couponRoutes);
app.use('/postcode',    postcodeRoutes);

// 헬스체크
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: '🚀 DoreunMarket API Server is running!',
    version: '1.0.0',
    endpoints: {
      auth:       '/auth (register, login, logout)',
      user:       '/user (me, address)',
      products:   '/products (CRUD)',
      cart:       '/cart (조회, 추가, 삭제)',
      orders:     '/orders (생성, 목록, 상세)',
      comments:   '/comments (조회, 작성, 삭제)',
      payments:   '/payments (ready, confirm)',
      categories: '/categories (공개 조회 / 관리자 CRUD)',
    }
  });
});

// 404
app.use((req, res) => {
  res.status(404).json({ success: false, message: `${req.method} ${req.originalUrl} 경로를 찾을 수 없습니다.` });
});

const errorHandler = require('./middlewares/errorHandler');
app.use(errorHandler);

// ============ Server Start ============
const startServer = async () => {
  await initDatabase();
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n🚀 DoreunMarket API Server`);
    console.log(`📡 http://localhost:${PORT}`);
    console.log(`📁 Environment: ${process.env.NODE_ENV || 'development'}\n`);
  });
};

startServer();

module.exports = app;
