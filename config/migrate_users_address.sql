-- ════════════════════════════════════════════════════════
-- DoreunMarket DB 마이그레이션
-- users 테이블에 주소/연락처 컬럼이 없는 경우 추가
-- 이미 컬럼이 있으면 IF NOT EXISTS 덕분에 에러 없이 스킵됨
-- 실행: mysql -u [user] -p doreun_market < migrate_users_address.sql
-- ════════════════════════════════════════════════════════

USE doreun_market;

-- phone 컬럼 추가 (없으면)
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS phone VARCHAR(20) DEFAULT NULL AFTER name;

-- zipcode 컬럼 추가 (없으면)
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS zipcode VARCHAR(10) DEFAULT NULL AFTER phone;

-- address 컬럼 추가 (없으면)
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS address VARCHAR(500) DEFAULT NULL AFTER zipcode;

-- address_detail 컬럼 추가 (없으면)
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS address_detail VARCHAR(200) DEFAULT NULL AFTER address;

-- 확인
SELECT
  COLUMN_NAME,
  DATA_TYPE,
  CHARACTER_MAXIMUM_LENGTH,
  IS_NULLABLE,
  COLUMN_DEFAULT
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = 'doreun_market'
  AND TABLE_NAME   = 'users'
ORDER BY ORDINAL_POSITION;
