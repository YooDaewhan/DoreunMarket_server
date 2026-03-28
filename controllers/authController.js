const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const pool = require('../config/db');
require('dotenv').config();

const authController = {
  // 회원가입
  async register(req, res, next) {
    try {
      const { username, email, password, name, phone, address, address_detail, zipcode } = req.body;

      if (!username || !email || !password || !name) {
        return res.status(400).json({
          success: false,
          message: '필수 항목을 모두 입력해주세요. (username, email, password, name)'
        });
      }

      // 이메일 중복 확인
      const existingEmail = await User.findByEmail(email);
      if (existingEmail) {
        return res.status(409).json({ success: false, message: '이미 사용 중인 이메일입니다.' });
      }

      // 사용자명 중복 확인
      const existingUsername = await User.findByUsername(username);
      if (existingUsername) {
        return res.status(409).json({ success: false, message: '이미 사용 중인 사용자명입니다.' });
      }

      // 비밀번호 암호화
      const hashedPassword = await bcrypt.hash(password, 10);

      const result = await User.create({
        username,
        email,
        password: hashedPassword,
        name,
        phone:          phone          || null,
        address:        address        || null,
        address_detail: address_detail || null,
        zipcode:        zipcode        || null,
      });

      res.status(201).json({
        success: true,
        message: '회원가입이 완료되었습니다.',
        data: { userId: result.insertId }
      });
    } catch (error) {
      next(error);
    }
  },

  // 로그인
  async login(req, res, next) {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({
          success: false,
          message: '이메일과 비밀번호를 입력해주세요.'
        });
      }

      const user = await User.findByEmail(email);
      if (!user) {
        return res.status(401).json({ success: false, message: '이메일 또는 비밀번호가 올바르지 않습니다.' });
      }

      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        return res.status(401).json({ success: false, message: '이메일 또는 비밀번호가 올바르지 않습니다.' });
      }

      const token = jwt.sign(
        { id: user.id, username: user.username, email: user.email, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: '24h' }
      );

      res.json({
        success: true,
        message: '로그인 성공',
        data: {
          token,
          user: {
            id:             user.id,
            username:       user.username,
            email:          user.email,
            name:           user.name,
            role:           user.role,
            phone:          user.phone          || null,
            address:        user.address        || null,
            address_detail: user.address_detail || null,
            zipcode:        user.zipcode        || null,
          }
        }
      });
    } catch (error) {
      next(error);
    }
  },

  // 로그아웃
  async logout(req, res, next) {
    try {
      const token = req.token;
      const decoded = jwt.decode(token);
      const expiredAt = new Date(decoded.exp * 1000);

      await pool.query(
        'INSERT INTO token_blacklist (token, expired_at) VALUES (?, ?)',
        [token, expiredAt]
      );

      res.json({ success: true, message: '로그아웃 되었습니다.' });
    } catch (error) {
      next(error);
    }
  }
};

module.exports = authController;
