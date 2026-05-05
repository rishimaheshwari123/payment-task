const paymentService = require('../services/paymentService');
const logger = require('../utils/logger');

// Handle webhook callback
const handleWebhook = async (req, res, next) => {
  try {
    const { paymentId, status, transactionId, timestamp } = req.body;

    // Validation
    if (!paymentId || !status) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields',
      });
    }

    logger.info(`Webhook received: ${JSON.stringify(req.body)}`);

    const payment = await paymentService.handleWebhook({
      paymentId,
      status,
      transactionId,
      timestamp: timestamp || new Date(),
    });

    res.json({
      success: true,
      data: {
        paymentId: payment.paymentId,
        status: payment.status,
        processed: true,
      },
    });

  } catch (error) {
    logger.error('Error handling webhook:', error);
    next(error);
  }
};

module.exports = {
  handleWebhook,
};
