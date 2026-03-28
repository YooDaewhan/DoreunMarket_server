-- ════════════════════════════════════════════════════════
-- 다중 이미지 테이블 추가
-- 실행: mysql -u root -p doreun_market < config/migrate_product_images.sql
-- ════════════════════════════════════════════════════════

USE doreun_market;

-- 상품 다중 이미지 테이블
CREATE TABLE IF NOT EXISTS product_images (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  product_id INT NOT NULL,
  image_url  VARCHAR(500) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 확인
SELECT 'product_images 테이블 생성 완료' AS result;
