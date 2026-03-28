const express = require('express');
const router = express.Router();
const categoryController = require('../controllers/categoryController');
const authMiddleware = require('../middlewares/auth');
const adminMiddleware = require('../middlewares/admin');

const adminOnly = [authMiddleware, adminMiddleware];

// 고정 경로를 동적 경로보다 반드시 위에 선언
// PUT/DELETE /categories/subs/:subId 가 /:id 보다 먼저 와야 충돌 없음

// 공개 - 전체 목록
router.get('/', categoryController.getAll);

// 관리자 - 서브카테고리 수정/삭제 (고정 경로 먼저!)
router.put('/subs/:subId',    ...adminOnly, categoryController.updateSub);
router.delete('/subs/:subId', ...adminOnly, categoryController.deleteSub);

// 관리자 - 최상위 카테고리 생성
router.post('/', ...adminOnly, categoryController.create);

// 관리자 - 서브카테고리 생성
router.post('/:id/subcategories', ...adminOnly, categoryController.createSub);

// 관리자 - 최상위 카테고리 수정/삭제 (동적 경로 나중에)
router.put('/:id',    ...adminOnly, categoryController.update);
router.delete('/:id', ...adminOnly, categoryController.delete);

// 공개 - 단건 조회 (동적 경로 맨 마지막)
router.get('/:id', categoryController.getOne);

module.exports = router;
