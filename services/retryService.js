const config = require('../config/config');
const logger = require('../utils/logger');
const { Payment, PaymentStates } = require('../models/Payment');

class RetryService {
  constructor() {
    this.maxAttempts = config.retry.maxAttempts;
    this.initialDelay = config.retry.initialDelay;
    this.backoffMultiplier = config.retry.backoffMultiplier;
  }

  // Exponential backoff calculation
  calculateBackoffDelay(attemptNumber) {
    const delay = this.initialDelay * Math.pow(this.backoffMultiplier, attemptNumber);
    logger.debug(`Backoff delay for attempt ${attemptNumber}: ${delay}ms`);
    return delay;
  }

  shouldRetry(payment) {
    if (payment.status === PaymentStates.SUCCESS) {
      return false;
    }

    if (payment.retryCount >= this.maxAttempts) {
      logger.info(`Payment ${payment.paymentId} exceeded max retry attempts`);
      return false;
    }

    return true;
  }

  async scheduleRetry(payment) {
    if (!this.shouldRetry(payment)) {
      logger.info(`Payment ${payment.paymentId} cannot be retried`);
      return null;
    }

    const delay = this.calculateBackoffDelay(payment.retryCount);
    const nextRetryAt = new Date(Date.now() + delay);

    payment.nextRetryAt = nextRetryAt;
    payment.status = PaymentStates.PENDING;
    await payment.save();

    logger.info(`Retry scheduled for payment ${payment.paymentId} at ${nextRetryAt}`);
    
    return {
      nextRetryAt,
      retryCount: payment.retryCount,
      delay,
    };
  }

  async getPaymentsForRetry() {
    const now = new Date();
    
    const payments = await Payment.find({
      status: PaymentStates.PENDING,
      nextRetryAt: { $lte: now },
      retryCount: { $lt: this.maxAttempts },
    }).limit(10);

    logger.info(`Found ${payments.length} payments ready for retry`);
    return payments;
  }

  async markAsPermanentlyFailed(payment, reason) {
    payment.status = PaymentStates.FAILED;
    payment.errorMessage = reason || 'Max retry attempts exceeded';
    payment.nextRetryAt = null;
    await payment.save();

    logger.error(`Payment ${payment.paymentId} permanently failed: ${reason}`);
  }
}

module.exports = new RetryService();
