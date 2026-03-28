-- products 테이블 status ENUM에 'pending' 추가
-- MariaDB / MySQL 에서 직접 실행하세요

ALTER TABLE products
  MODIFY COLUMN status ENUM('active', 'soldout', 'deleted', 'pending') DEFAULT 'active';
