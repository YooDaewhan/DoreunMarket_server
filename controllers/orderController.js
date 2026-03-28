const { v4: uuidv4 } = require('uuid');
const Cart = require('../models/Cart');
const Order = require('../models/Order');
const User = require('../models/User');

const orderController = {
  // 주문 생성 (장바구니 기반)
  async create(req, res, next) {
    try {
      const { address, address_detail, zipcode } = req.body;

      const cartItems = await Cart.findByUserId(req.user.id);
      if (cartItems.length === 0) {
        return res.status(400).json({ success: false, message: '장바구니가 비어있습니다.' });
      }

      const validItems = cartItems.filter(item => item.product_status === 'active');
      if (validItems.length === 0) {
        return res.status(400).json({ success: false, message: '주문 가능한 상품이 없습니다.' });
      }

      const totalAmount = validItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
      const orderId = uuidv4();

      let orderAddress = address;
      let orderAddressDetail = address_detail;
      let orderZipcode = zipcode;

      if (!orderAddress) {
        const user = await User.findById(req.user.id);
        orderAddress = user?.address;
        orderAddressDetail = user?.address_detail;
        orderZipcode = user?.zipcode;
      }

      await Order.create({
        order_id: orderId,
        user_id: req.user.id,
        total_amount: totalAmount,
        address: orderAddress,
        address_detail: orderAddressDetail,
        zipcode: orderZipcode,
      });

      const orderItems = validItems.map(item => ({
        product_id: item.product_id,
        quantity: item.quantity,
        price: item.price,
      }));
      await Order.createOrderItems(orderId, orderItems);

      res.status(201).json({
        success: true,
        message: '주문이 생성되었습니다. 결제를 진행해주세요.',
        data: { orderId, totalAmount, itemCount: validItems.length },
      });
    } catch (error) {
      next(error);
    }
  },

  // 내 주문 목록 조회 (페이지네이션, 기본 5개)
  async getMyOrders(req, res, next) {
    try {
      const { page = 1, limit = 5 } = req.query;
      const data = await Order.findByUserId(req.user.id, { page, limit });
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  },

  // 주문 상세 조회
  async getOrderDetail(req, res, next) {
    try {
      const { orderId } = req.params;
      const order = await Order.findByOrderId(orderId);

      if (!order) {
        return res.status(404).json({ success: false, message: '주문을 찾을 수 없습니다.' });
      }

      if (order.user_id !== req.user.id && req.user.role !== 'admin') {
        return res.status(403).json({ success: false, message: '권한이 없습니다.' });
      }

      res.json({ success: true, data: { order } });
    } catch (error) {
      next(error);
    }
  },
};

module.exports = orderController;
