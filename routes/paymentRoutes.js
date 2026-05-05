const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const idempotencyMiddleware = require('../middleware/idempotency');

// Create payment
router.post('/', idempotencyMiddleware, paymentController.createPayment);

// Process payment
router.post('/:paymentId/process', paymentController.processPayment);

// Get payment status
router.get('/:paymentId', paymentController.getPaymentStatus);

// Retry payment
router.post('/:paymentId/retry', paymentController.retryPayment);

module.exports = router;
