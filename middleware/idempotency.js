const crypto = require('crypto');
const logger = require('../utils/logger');

const generateIdempotencyKey = (req) => {
  const idempotencyKey = req.headers['idempotency-key'];
  
  if (idempotencyKey) {
    return idempotencyKey;
  }

  // Generate from request body
  const requestData = JSON.stringify({
    body: req.body,
    path: req.path,
  });

  return crypto
    .createHash('sha256')
    .update(requestData)
    .digest('hex');
};

const idempotencyMiddleware = (req, res, next) => {
  if (req.method === 'POST') {
    const idempotencyKey = generateIdempotencyKey(req);
    req.idempotencyKey = idempotencyKey;
    
    logger.debug(`Idempotency key: ${idempotencyKey}`);
  }
  
  next();
};

module.exports = idempotencyMiddleware;
