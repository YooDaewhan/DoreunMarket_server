const jwt = require('jsonwebtoken');
const pool = require('../config/db');
require('dotenv').config();

const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: '인증 토큰이 필요합니다.' });
    }

    const token = authHeader.split(' ')[1];

    // 블랙리스트 확인
    const [blacklisted] = await pool.query(
      'SELECT id FROM token_blacklist WHERE token = ?',
      [token]
    );

    if (blacklisted.length > 0) {
      return res.status(401).json({ success: false, message: '만료된 토큰입니다. 다시 로그인해주세요.' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    req.token = token;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: '토큰이 만료되었습니다.' });
    }
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ success: false, message: '유효하지 않은 토큰입니다.' });
    }
    return res.status(500).json({ success: false, message: '인증 처리 중 오류가 발생했습니다.' });
  }
};

module.exports = authMiddleware;
