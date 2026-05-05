const { v4: uuidv4 } = require('uuid');
const { Payment, PaymentStates } = require('../models/Payment');
const gatewaySimulator = require('./gatewaySimulator');
const retryService = require('./retryService');
const lockManager = require('../utils/lockManager');
const logger = require('../utils/logger');
const { canTransition } = require('../utils/stateMachine');

class PaymentService {
  // Create payment with idempotency check
  async createPayment(paymentData, idempotencyKey) {
    logger.info(`Creating payment with idempotency key: ${idempotencyKey}`);

    // Check for duplicate
    const existingPayment = await Payment.findByIdempotencyKey(idempotencyKey);
    
    if (existingPayment) {
      logger.info(`Payment already exists for idempotency key: ${idempotencyKey}`);
      return {
        payment: existingPayment,
        isNew: false,
      };
    }

    // Create new payment
    const payment = new Payment({
      paymentId: `PAY_${uuidv4()}`,
      idempotencyKey,
      amount: paymentData.amount,
      currency: paymentData.currency || 'USD',
      status: PaymentStates.PENDING,
      metadata: paymentData.metadata || {},
    });

    await payment.save();
    logger.info(`Payment created: ${payment.paymentId}`);

    return {
      payment,
      isNew: true,
    };
  }

  // Process payment with concurrency control
  async processPayment(paymentId) {
    logger.info(`Processing payment: ${paymentId}`);

    // Acquire lock
    const lockAcquired = await lockManager.acquireLock(paymentId);
    
    if (!lockAcquired) {
      logger.warn(`Could not acquire lock for payment ${paymentId}`);
      throw new Error('Payment is already being processed');
    }

    try {
      const payment = await Payment.findOne({ paymentId });
      
      if (!payment) {
        throw new Error('Payment not found');
      }

      // Check if already successful
      if (payment.status === PaymentStates.SUCCESS) {
        logger.info(`Payment ${paymentId} already successful`);
        return payment;
      }

      // Validate state transition
      if (!canTransition(payment.status, PaymentStates.PROCESSING)) {
        throw new Error(`Cannot process payment in ${payment.status} state`);
      }

      // Update to processing
      payment.status = PaymentStates.PROCESSING;
      payment.lastProcessedAt = new Date();
      payment.retryCount += 1;
      await payment.save();

      // Call gateway
      try {
        const gatewayResponse = await gatewaySimulator.processPayment({
          paymentId: payment.paymentId,
          amount: payment.amount,
          currency: payment.currency,
        });

        payment.gatewayResponse = gatewayResponse;

        if (gatewayResponse.success) {
          payment.status = PaymentStates.SUCCESS;
          payment.errorMessage = null;
          logger.info(`Payment ${paymentId} processed successfully`);
        } else {
          payment.status = PaymentStates.FAILED;
          payment.errorMessage = gatewayResponse.errorMessage;
          logger.warn(`Payment ${paymentId} failed: ${gatewayResponse.errorMessage}`);
          
          // Schedule retry
          await retryService.scheduleRetry(payment);
        }

        await payment.save();
        return payment;

      } catch (error) {
        logger.error(`Gateway error for payment ${paymentId}:`, error.message);
        
        payment.status = PaymentStates.FAILED;
        payment.errorMessage = error.message;
        await payment.save();

        // Schedule retry or mark as permanently failed
        if (retryService.shouldRetry(payment)) {
          await retryService.scheduleRetry(payment);
        } else {
          await retryService.markAsPermanentlyFailed(payment, error.message);
        }

        throw error;
      }

    } finally {
      lockManager.releaseLock(paymentId);
    }
  }

  // Get payment status
  async getPaymentStatus(paymentId) {
    const payment = await Payment.findOne({ paymentId });
    
    if (!payment) {
      throw new Error('Payment not found');
    }

    return payment;
  }

  // Handle webhook callback
  async handleWebhook(webhookData) {
    const { paymentId, status, transactionId, timestamp } = webhookData;
    
    logger.info(`Webhook received for payment ${paymentId}: ${status}`);

    const payment = await Payment.findOne({ paymentId });
    
    if (!payment) {
      logger.error(`Webhook received for unknown payment: ${paymentId}`);
      throw new Error('Payment not found');
    }

    // Prevent duplicate webhook
    if (payment.status === PaymentStates.SUCCESS && status === 'success') {
      logger.info(`Duplicate success webhook for payment ${paymentId}`);
      return payment;
    }

    // Handle conflicting states using timestamp
    if (payment.gatewayResponse && payment.gatewayResponse.timestamp) {
      const existingTimestamp = new Date(payment.gatewayResponse.timestamp);
      const newTimestamp = new Date(timestamp);
      
      if (newTimestamp < existingTimestamp) {
        logger.warn(`Ignoring older webhook for payment ${paymentId}`);
        return payment;
      }
    }

    // Update payment
    const newStatus = status === 'success' ? PaymentStates.SUCCESS : PaymentStates.FAILED;
    
    if (canTransition(payment.status, newStatus)) {
      payment.status = newStatus;
      payment.gatewayResponse = {
        ...payment.gatewayResponse,
        transactionId,
        timestamp,
        source: 'webhook',
      };
      await payment.save();
      
      logger.info(`Payment ${paymentId} updated via webhook to ${newStatus}`);
    } else {
      logger.warn(`Invalid webhook state transition for ${paymentId}: ${payment.status} -> ${newStatus}`);
    }

    return payment;
  }

  // Manual retry
  async retryPayment(paymentId) {
    logger.info(`Manual retry for payment ${paymentId}`);
    
    const payment = await Payment.findOne({ paymentId });
    
    if (!payment) {
      throw new Error('Payment not found');
    }

    if (!retryService.shouldRetry(payment)) {
      throw new Error('Payment cannot be retried');
    }

    return await this.processPayment(paymentId);
  }
}

module.exports = new PaymentService();
