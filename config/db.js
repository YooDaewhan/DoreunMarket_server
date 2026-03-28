const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: 'dbtmddyd2!',
  database: 'doreun_market',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4'
});

// 연결 테스트
pool.getConnection()
  .then((conn) => {
    console.log('✅ MariaDB 연결 성공');
    conn.release();
  })
  .catch((err) => {
    console.error('❌ MariaDB 연결 실패:', err.message);
  });

module.exports = pool;
