const { v4: uuidv4 } = require('uuid');
const axios = require('axios');
const Order = require('../models/Order');
const Payment = require('../models/Payment');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const pool = require('../config/db');
require('dotenv').config();

const TOSS_SECRET_KEY = process.env.TOSS_SECRET_KEY;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:3000';
const IS_TEST = (process.env.TOSS_SECRET_KEY || '').startsWith('test_');

// ── 공통: 결제 성공 후 DB 처리 (재고차감 + 주문완료 + 장바구니비우기) ──
async function processPaymentSuccess(orderId, paymentKey, paymentMethod) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // 1. 이미 처리된 주문인지 확인 (중복 처리 방지)
    const [orderCheck] = await conn.query(
      'SELECT status FROM orders WHERE order_id = ?',
      [orderId]
    );
    if (orderCheck[0]?.status === 'paid') {
      await conn.rollback();
      console.log(`[Payment] 이미 처리된 주문: ${orderId}`);
      return { alreadyPaid: true };
    }

    // 2. 주문 아이템 조회
    const [orderItems] = await conn.query(
      'SELECT product_id, quantity FROM order_items WHERE order_id = ?',
      [orderId]
    );
    console.log(`[Payment] 주문 아이템:`, orderItems);

    if (orderItems.length === 0) {
      throw new Error('주문 아이템을 찾을 수 없습니다.');
    }

    // 3. 재고 차감
    await Product.decreaseStock(conn, orderItems);
    console.log(`[Payment] 재고 차감 완료`);

    // 4. 주문 상태 → paid
    await conn.query(
      'UPDATE orders SET payment_key = ?, payment_method = ?, status = "paid" WHERE order_id = ?',
      [paymentKey, paymentMethod || 'card', orderId]
    );

    // 5. 장바구니 비우기
    const [orderRows] = await conn.query(
      'SELECT user_id FROM orders WHERE order_id = ?',
      [orderId]
    );
    if (orderRows[0]) {
      await conn.query('DELETE FROM cart WHERE user_id = ?', [orderRows[0].user_id]);
    }

    await conn.commit();
    console.log(`[Payment] DB 처리 완료: ${orderId}`);
    return { alreadyPaid: false };
  } catch (err) {
    await conn.rollback();
    console.error(`[Payment] DB 처리 실패:`, err.message);
    throw err;
  } finally {
    conn.release();
  }
}

const paymentController = {
  // ── 결제 요청 준비 ────────────────────────────────────────────
  async ready(req, res, next) {
    try {
      const { amount, orderName, orderId } = req.body;

      if (!amount || !orderName) {
        return res.status(400).json({
          success: false,
          message: 'amount와 orderName을 입력해주세요.'
        });
      }

      const finalOrderId = orderId || uuidv4();

      await Payment.createLog({
        order_id: finalOrderId,
        user_id: req.user.id,
        amount: Number(amount),
        status: 'ready'
      });

      res.json({
        success: true,
        data: {
          orderId: finalOrderId,
          amount: Number(amount),
          orderName,
          customerName: req.user.username,
          successUrl: `${CLIENT_URL}/payments/success`,
          failUrl: `${CLIENT_URL}/payments/fail`,
          clientKey: process.env.TOSS_CLIENT_KEY
        }
      });
    } catch (error) {
      next(error);
    }
  },

  // ── 결제 승인 (토스 API → DB 처리) ───────────────────────────
  async confirm(req, res, next) {
    try {
      const { paymentKey, orderId, amount } = req.body;
      console.log(`[Payment] confirm 요청 - orderId: ${orderId}, amount: ${amount}, paymentKey: ${paymentKey?.slice(0,20)}...`);

      if (!paymentKey || !orderId || !amount) {
        return res.status(400).json({
          success: false,
          message: 'paymentKey, orderId, amount를 모두 입력해주세요.'
        });
      }

      // ── 토스 API 승인 ──────────────────────────────────────
      const secretKeyBase64 = Buffer.from(`${TOSS_SECRET_KEY}:`).toString('base64');
      let tossResponse;

      try {
        tossResponse = await axios.post(
          'https://api.tosspayments.com/v1/payments/confirm',
          { paymentKey, orderId, amount: Number(amount) },
          {
            headers: {
              'Authorization': `Basic ${secretKeyBase64}`,
              'Content-Type': 'application/json'
            },
            timeout: 10000
          }
        );
        console.log(`[Payment] 토스 승인 성공 - method: ${tossResponse.data.method}`);
      } catch (tossError) {
        const errorData = tossError.response?.data || {};
        console.error(`[Payment] 토스 승인 실패:`, errorData);

        await Payment.updateLog(orderId, {
          payment_key: paymentKey,
          status: 'fail',
          error_message: errorData.message || '결제 승인 실패',
          raw_response: JSON.stringify(errorData)
        }).catch(() => {});

        return res.status(400).json({
          success: false,
          message: errorData.message || '결제 승인에 실패했습니다.',
          data: { code: errorData.code }
        });
      }

      const paymentData = tossResponse.data;

      // ── DB 처리 ────────────────────────────────────────────
      try {
        const result = await processPaymentSuccess(
          orderId,
          paymentKey,
          paymentData.method || 'card'
        );

        if (!result.alreadyPaid) {
          await Payment.updateLog(orderId, {
            payment_key: paymentKey,
            status: 'success',
            raw_response: JSON.stringify(paymentData)
          }).catch(() => {});
        }
      } catch (dbError) {
        await Payment.updateLog(orderId, {
          payment_key: paymentKey,
          status: 'fail',
          error_message: dbError.message,
          raw_response: JSON.stringify(paymentData)
        }).catch(() => {});

        return res.status(400).json({
          success: false,
          message: dbError.message
        });
      }

      res.json({
        success: true,
        message: '결제가 완료되었습니다.',
        data: {
          orderId,
          paymentKey,
          amount: paymentData.totalAmount,
          method: paymentData.method,
          approvedAt: paymentData.approvedAt
        }
      });
    } catch (error) {
      next(error);
    }
  },

  // ── 테스트 결제 완료 처리 ─────────────────────────────────────
  // 토스 테스트 환경에서 WebView redirect 후 paymentKey 없이 호출되는 경우를 위한
  // 별도 엔드포인트: orderId만으로 재고차감 + 주문완료 처리
  async testComplete(req, res, next) {
    try {
      if (!IS_TEST) {
        return res.status(403).json({
          success: false,
          message: '테스트 환경에서만 사용 가능합니다.'
        });
      }

      const { orderId, amount } = req.body;
      console.log(`[Payment] testComplete 요청 - orderId: ${orderId}`);

      if (!orderId) {
        return res.status(400).json({ success: false, message: 'orderId가 필요합니다.' });
      }

      // 주문이 존재하고 현재 사용자 것인지 확인
      const [orderRows] = await pool.query(
        'SELECT * FROM orders WHERE order_id = ? AND user_id = ?',
        [orderId, req.user.id]
      );
      if (!orderRows[0]) {
        return res.status(404).json({ success: false, message: '주문을 찾을 수 없습니다.' });
      }

      const fakePaymentKey = `test_pay_${Date.now()}`;

      // 결제 로그 생성 (없으면)
      try {
        await Payment.createLog({
          order_id: orderId,
          user_id: req.user.id,
          amount: Number(amount || orderRows[0].total_amount),
          status: 'ready'
        });
      } catch (_) {}

      // DB 처리 (재고 차감 + 주문완료 + 장바구니 비우기)
      try {
        const result = await processPaymentSuccess(orderId, fakePaymentKey, '테스트결제');

        await Payment.updateLog(orderId, {
          payment_key: fakePaymentKey,
          status: 'success',
          raw_response: JSON.stringify({ test: true, orderId })
        }).catch(() => {});

        res.json({
          success: true,
          message: '테스트 결제가 완료되었습니다.',
          data: {
            orderId,
            paymentKey: fakePaymentKey,
            amount: orderRows[0].total_amount,
            method: '테스트결제',
            approvedAt: new Date().toISOString(),
            alreadyPaid: result.alreadyPaid
          }
        });
      } catch (dbError) {
        return res.status(400).json({
          success: false,
          message: dbError.message
        });
      }
    } catch (error) {
      next(error);
    }
  }
};

module.exports = paymentController;
