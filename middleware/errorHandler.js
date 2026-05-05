const logger = require('../utils/logger');

const errorHandler = (err, req, res, next) => {
  logger.error('Error occurred:', {
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
  });

  let statusCode = 500;
  let message = 'Internal server error';

  // Handle specific errors
  if (err.message === 'Payment not found') {
    statusCode = 404;
    message = err.message;
  } else if (err.message === 'Payment is already being processed') {
    statusCode = 409;
    message = err.message;
  } else if (err.message.includes('Cannot process payment')) {
    statusCode = 400;
    message = err.message;
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation error: ' + err.message;
  } else if (err.message === 'GATEWAY_TIMEOUT') {
    statusCode = 504;
    message = 'Gateway timeout';
  } else if (err.message === 'Payment cannot be retried') {
    statusCode = 400;
    message = err.message;
  }

  res.status(statusCode).json({
    success: false,
    error: {
      message,
      ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
    },
  });
};

module.exports = errorHandler;
