# DoreunMarket Server Project Overview

## 1. 프로젝트 개요

이 프로젝트는 `Express`와 `MariaDB/MySQL` 기반의 DoreunMarket 백엔드 API 서버입니다.  
주요 기능은 회원 인증, 사용자 정보 조회/주소 수정, 상품 CRUD, 장바구니, 주문 생성, 댓글, Toss Payments 결제 확인입니다.

- 런타임: Node.js
- 서버 프레임워크: Express
- DB: MariaDB / MySQL
- 인증: JWT Bearer Token
- 파일 업로드: Multer
- 결제 연동: Toss Payments

진입점은 `server.js`입니다.

## 2. 디렉터리 구조

```text
.
|-- config/
|   |-- db.js
|   |-- initDb.js
|   `-- schema.sql
|-- controllers/
|   |-- authController.js
|   |-- userController.js
|   |-- productController.js
|   |-- cartController.js
|   |-- orderController.js
|   |-- commentController.js
|   `-- paymentController.js
|-- middlewares/
|   |-- auth.js
|   |-- upload.js
|   `-- errorHandler.js
|-- models/
|   |-- User.js
|   |-- Product.js
|   |-- Cart.js
|   |-- Order.js
|   |-- Comment.js
|   `-- Payment.js
|-- routes/
|   |-- auth.js
|   |-- user.js
|   |-- products.js
|   |-- cart.js
|   |-- orders.js
|   |-- comments.js
|   `-- payments.js
|-- uploads/
|-- package.json
`-- server.js
```

## 3. 서버 동작 방식

### 시작 순서

1. `server.js`에서 `.env`를 로드합니다.
2. `config/db.js`가 MariaDB 연결 풀을 생성합니다.
3. `config/initDb.js`가 `schema.sql`을 읽어 DB/테이블을 초기화합니다.
4. CORS, JSON 파싱, URL-encoded 파싱, 정적 파일(`/uploads`) 미들웨어를 등록합니다.
5. 라우트를 `/auth`, `/user`, `/products`, `/cart`, `/orders`, `/comments`, `/payments`에 연결합니다.
6. 404 처리 후 공통 에러 핸들러를 실행합니다.

### 인증 방식

- 로그인 성공 시 JWT를 발급합니다.
- 인증이 필요한 API는 `Authorization: Bearer <token>` 헤더가 필요합니다.
- 로그아웃 시 토큰을 `token_blacklist` 테이블에 저장해 재사용을 막습니다.

## 4. 주요 기능

### 4.1 인증

- `POST /auth/register`
  - 회원가입
  - `username`, `email`, `password`, `name` 필수
- `POST /auth/login`
  - 로그인
  - JWT 토큰 반환
- `POST /auth/logout`
  - 인증 필요
  - 현재 토큰을 블랙리스트 처리

### 4.2 사용자

- `GET /user/me`
  - 인증된 사용자 정보 조회
- `PUT /user/address`
  - 인증 필요
  - 배송지 주소 수정

### 4.3 상품

- `POST /products`
  - 인증 필요
  - 이미지 업로드 가능 (`image`)
- `GET /products`
  - 상품 목록 조회
  - `category`, `subcategory`, `page`, `limit` 쿼리 지원
- `GET /products/:id`
  - 상품 상세 조회
- `PUT /products/:id`
  - 인증 필요
  - 작성자 또는 관리자만 수정 가능
- `DELETE /products/:id`
  - 인증 필요
  - 실제 삭제가 아니라 `status = deleted`로 소프트 삭제

### 4.4 장바구니

- `GET /cart`
  - 인증 필요
  - 장바구니 목록과 총액 반환
- `POST /cart`
  - 인증 필요
  - 이미 담긴 상품이면 수량 증가
- `DELETE /cart/:id`
  - 인증 필요
  - 장바구니 항목 제거

### 4.5 주문

- `POST /orders`
  - 인증 필요
  - 장바구니 기준으로 주문 생성
  - 활성 상태 상품만 주문 대상
  - 주문 생성 후 장바구니 비움
- `GET /orders`
  - 인증 필요
  - 내 주문 목록 조회

### 4.6 댓글

- `GET /comments/:productId`
  - 상품별 댓글 목록 조회
- `POST /comments`
  - 인증 필요
  - 댓글 작성
- `DELETE /comments/:id`
  - 인증 필요
  - 작성자 또는 관리자만 삭제 가능

### 4.7 결제

- `POST /payments/ready`
  - 인증 필요
  - 결제 요청 전 필요한 클라이언트 데이터를 반환
  - `payment_logs`에 `ready` 상태 저장
- `POST /payments/confirm`
  - 인증 필요
  - Toss Payments 결제 승인 API 호출
  - 성공 시 주문 상태를 `paid`로 갱신
  - 실패 시 `payment_logs`에 실패 원인 저장

## 5. DB 스키마 요약

`config/schema.sql` 기준으로 다음 테이블을 사용합니다.

- `users`
  - 회원 기본 정보, 주소, 권한(`user`, `admin`)
- `products`
  - 판매 상품 정보
- `comments`
  - 상품 댓글
- `cart`
  - 사용자 장바구니
- `orders`
  - 주문 헤더
- `order_items`
  - 주문 상세 항목
- `payment_logs`
  - 결제 요청/응답 로그
- `token_blacklist`
  - 로그아웃 처리된 JWT 저장

관계 요약:

- 한 명의 사용자는 여러 상품을 등록할 수 있습니다.
- 한 상품에는 여러 댓글이 달릴 수 있습니다.
- 한 사용자는 여러 장바구니 항목과 여러 주문을 가질 수 있습니다.
- 한 주문은 여러 `order_items`를 가집니다.

## 6. 환경 변수

프로젝트에서 사용하는 환경 변수는 아래와 같습니다.

```env
PORT=4000
JWT_SECRET=your_jwt_secret
TOSS_CLIENT_KEY=your_toss_client_key
TOSS_SECRET_KEY=your_toss_secret_key
CLIENT_URL=http://localhost:3000
```

주의:

- 현재 DB 연결 정보는 `config/db.js`에 하드코딩되어 있습니다.
- 실제 운영 환경에서는 DB 계정/비밀번호도 `.env`로 분리하는 것이 안전합니다.

## 7. 실행 방법

### 패키지 설치

```bash
npm install
```

### 개발 서버 실행

```bash
npm run dev
```

### 일반 실행

```bash
npm start
```

서버 기본 포트는 `4000`이며, 루트 헬스 체크는 `/`입니다.

## 8. 업로드 정책

- 업로드 경로: `uploads/`
- 접근 경로: `/uploads/<filename>`
- 허용 확장자 MIME:
  - `image/jpeg`
  - `image/jpg`
  - `image/png`
  - `image/gif`
  - `image/webp`
- 최대 파일 크기: 5MB

## 9. 에러 처리

공통 에러 처리는 `middlewares/errorHandler.js`에서 담당합니다.

- Multer 파일 크기 초과 처리
- 잘못된 업로드 필드 처리
- MySQL 중복키 처리
- 외래키 참조 오류 처리
- 개발 환경에서는 스택 트레이스 포함 가능

## 10. 현재 코드 기준 참고 사항

- `config/db.js`에 DB 접속 정보가 코드에 직접 들어 있습니다.
- `.env`에 Toss 테스트 키와 JWT 시크릿이 들어 있으므로 저장소 공개 시 보안 정리가 필요합니다.
- 테스트 코드와 API 문서(Swagger/OpenAPI)는 아직 없습니다.
- 일부 한글 주석/문자열이 인코딩 문제로 깨져 보일 수 있습니다.

## 11. 추천 개선 사항

우선순위가 높은 개선은 아래와 같습니다.

1. DB 설정을 `.env`로 분리
2. 입력값 검증 라이브러리 도입 (`zod`, `joi`, `express-validator` 등)
3. API 명세서 작성
4. 테스트 코드 추가
5. 주문 생성과 결제 확인에 트랜잭션 적용
6. 상품 재고 차감 로직 추가
7. 로그/모니터링 체계 추가

