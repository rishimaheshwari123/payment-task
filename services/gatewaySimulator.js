const config = require('../config/config');
const logger = require('../utils/logger');

class GatewaySimulator {
  constructor() {
    this.successRate = config.gateway.successRate;
    this.failureRate = config.gateway.failureRate;
    this.timeoutRate = config.gateway.timeoutRate;
    this.minDelay = config.gateway.minDelay;
    this.maxDelay = config.gateway.maxDelay;
  }

  getRandomDelay() {
    return Math.floor(Math.random() * (this.maxDelay - this.minDelay + 1)) + this.minDelay;
  }

  determineOutcome() {
    const random = Math.random();
    
    if (random < this.successRate) {
      return 'success';
    } else if (random < this.successRate + this.failureRate) {
      return 'failure';
    } else {
      return 'timeout';
    }
  }

  async processPayment(paymentData) {
    const { paymentId, amount, currency } = paymentData;
    const delay = this.getRandomDelay();
    const outcome = this.determineOutcome();

    logger.info(`Gateway processing payment ${paymentId} - Expected: ${outcome}, Delay: ${delay}ms`);

    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, delay));

    if (outcome === 'timeout') {
      logger.warn(`Gateway timeout for payment ${paymentId}`);
      throw new Error('GATEWAY_TIMEOUT');
    }

    if (outcome === 'failure') {
      logger.warn(`Gateway failure for payment ${paymentId}`);
      return {
        success: false,
        transactionId: null,
        errorCode: 'INSUFFICIENT_FUNDS',
        errorMessage: 'Payment declined by gateway',
        timestamp: new Date(),
      };
    }

    // Success
    logger.info(`Gateway success for payment ${paymentId}`);
    return {
      success: true,
      transactionId: `TXN_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      amount,
      currency,
      timestamp: new Date(),
    };
  }

  async triggerWebhook(paymentId, status) {
    // Simulate webhook callback
    logger.info(`Webhook triggered for payment ${paymentId} with status ${status}`);
    
    return {
      webhookSent: true,
      paymentId,
      status,
      timestamp: new Date(),
    };
  }
}

module.exports = new GatewaySimulator();
