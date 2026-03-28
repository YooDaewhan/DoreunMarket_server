const pool = require('./db');
const fs = require('fs');
const path = require('path');

const initDatabase = async () => {
  try {
    const schemaPath = path.join(__dirname, 'schema.sql');
    const sql = fs.readFileSync(schemaPath, 'utf8');

    const statements = sql
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0 && !s.startsWith('--'));

    const conn = await pool.getConnection();

    for (const statement of statements) {
      try {
        await conn.query(statement);
      } catch (err) {
        if (err.code !== 'ER_TABLE_EXISTS_ERROR' && err.code !== 'ER_DB_CREATE_EXISTS') {
          console.log(`⚠️ SQL 실행 참고: ${err.message.substring(0, 80)}`);
        }
      }
    }

    // products status ENUM에 pending 추가 (없으면 무시)
    try {
      await conn.query(`ALTER TABLE products MODIFY COLUMN status ENUM('active', 'soldout', 'deleted', 'pending') DEFAULT 'active'`);
    } catch(e) { /* 이미 있으면 무시 */ }

    // 카테고리 초기 데이터 삽입 (없을 때만)
    await seedCategories(conn);

    conn.release();
    console.log('✅ 데이터베이스 테이블 초기화 완료');
  } catch (error) {
    console.error('❌ 데이터베이스 초기화 실패:', error.message);
  }
};

async function seedCategories(conn) {
  try {
    const [existing] = await conn.query('SELECT COUNT(*) as cnt FROM categories');
    if (existing[0].cnt > 0) return; // 이미 데이터 있으면 스킵

    console.log('📦 카테고리 초기 데이터 삽입 중...');

    // 최상위 카테고리
    const [agri] = await conn.query(
      "INSERT INTO categories (parent_id, key_name, label, icon, sort_order) VALUES (NULL, 'agriculture', '농산물', '🌾', 1)"
    );
    const [fish] = await conn.query(
      "INSERT INTO categories (parent_id, key_name, label, icon, sort_order) VALUES (NULL, 'fishery', '수산물', '🐟', 2)"
    );

    const agriId = agri.insertId;
    const fishId = fish.insertId;

    // 농산물 서브카테고리
    const agriSubs = ['딸기','사과','배','감귤','포도','복숭아','토마토','감자','고구마','양파','마늘','쌀','기타'];
    for (let i = 0; i < agriSubs.length; i++) {
      await conn.query(
        'INSERT INTO categories (parent_id, key_name, label, icon, sort_order) VALUES (?, NULL, ?, NULL, ?)',
        [agriId, agriSubs[i], i + 1]
      );
    }

    // 수산물 서브카테고리
    const fishSubs = ['굴','새우','게','조개','오징어','고등어','광어','연어','전복','미역','김','멸치','기타'];
    for (let i = 0; i < fishSubs.length; i++) {
      await conn.query(
        'INSERT INTO categories (parent_id, key_name, label, icon, sort_order) VALUES (?, NULL, ?, NULL, ?)',
        [fishId, fishSubs[i], i + 1]
      );
    }

    console.log('✅ 카테고리 초기 데이터 삽입 완료');
  } catch (err) {
    console.log('⚠️ 카테고리 시드 실패:', err.message);
  }
}

module.exports = initDatabase;
