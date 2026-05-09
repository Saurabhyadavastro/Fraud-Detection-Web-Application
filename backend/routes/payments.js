const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const { protect, authorize } = require('../middleware/auth');

// All payment routes require authentication
router.use(protect);

// Process a new payment (Any authenticated user)
router.post('/process', paymentController.processPayment);

// Admin-only routes
router.get('/transactions', authorize('admin', 'superadmin'), paymentController.getTransactions);
router.get('/stats', authorize('admin', 'superadmin'), paymentController.getDashboardStats);
router.patch('/:id/review', authorize('admin', 'superadmin'), paymentController.reviewTransaction);

module.exports = router;
