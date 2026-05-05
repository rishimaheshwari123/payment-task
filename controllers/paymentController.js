const paymentService = require('../services/paymentService');
const logger = require('../utils/logger');

// Create new payment
const createPayment = async (req, res, next) => {
  try {
    const { amount, currency, metadata } = req.body;

    // Validation
    if (!amount || amount <= 0) {
      return res.status(400).json({
        success: false,
        error: 'Invalid amount',
      });
    }

    const idempotencyKey = req.idempotencyKey;

    const result = await paymentService.createPayment(
      { amount, currency, metadata },
      idempotencyKey
    );

    // If payment already exists, return 200 (idempotent)
    const statusCode = result.isNew ? 201 : 200;

    res.status(statusCode).json({
      success: true,
      data: {
        paymentId: result.payment.paymentId,
        amount: result.payment.amount,
        currency: result.payment.currency,
        status: result.payment.status,
        createdAt: result.payment.createdAt,
        isNew: result.isNew,
      },
    });

  } catch (error) {
    logger.error('Error creating payment:', error);
    next(error);
  }
};

// Process payment
const processPayment = async (req, res, next) => {
  try {
    const { paymentId } = req.params;

    const payment = await paymentService.processPayment(paymentId);

    res.json({
      success: true,
      data: {
        paymentId: payment.paymentId,
        status: payment.status,
        amount: payment.amount,
        currency: payment.currency,
        retryCount: payment.retryCount,
        gatewayResponse: payment.gatewayResponse,
      },
    });

  } catch (error) {
    logger.error('Error processing payment:', error);
    next(error);
  }
};

// Get payment status
const getPaymentStatus = async (req, res, next) => {
  try {
    const { paymentId } = req.params;

    const payment = await paymentService.getPaymentStatus(paymentId);

    res.json({
      success: true,
      data: {
        paymentId: payment.paymentId,
        status: payment.status,
        amount: payment.amount,
        currency: payment.currency,
        retryCount: payment.retryCount,
        nextRetryAt: payment.nextRetryAt,
        errorMessage: payment.errorMessage,
        gatewayResponse: payment.gatewayResponse,
        statusHistory: payment.statusHistory,
        createdAt: payment.createdAt,
        updatedAt: payment.updatedAt,
      },
    });

  } catch (error) {
    logger.error('Error getting payment status:', error);
    next(error);
  }
};

// Retry payment
const retryPayment = async (req, res, next) => {
  try {
    const { paymentId } = req.params;

    const payment = await paymentService.retryPayment(paymentId);

    res.json({
      success: true,
      data: {
        paymentId: payment.paymentId,
        status: payment.status,
        retryCount: payment.retryCount,
      },
    });

  } catch (error) {
    logger.error('Error retrying payment:', error);
    next(error);
  }
};

module.exports = {
  createPayment,
  processPayment,
  getPaymentStatus,
  retryPayment,
};
