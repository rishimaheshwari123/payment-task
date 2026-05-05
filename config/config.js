require('dotenv').config();

module.exports = {
  port: process.env.PORT || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGODB_URI,
  
  retry: {
    maxAttempts: parseInt(process.env.MAX_RETRY_ATTEMPTS) || 3,
    initialDelay: parseInt(process.env.INITIAL_RETRY_DELAY) || 1000,
    backoffMultiplier: parseInt(process.env.BACKOFF_MULTIPLIER) || 2,
  },
  
  gateway: {
    successRate: parseFloat(process.env.GATEWAY_SUCCESS_RATE) || 0.7,
    failureRate: parseFloat(process.env.GATEWAY_FAILURE_RATE) || 0.2,
    timeoutRate: parseFloat(process.env.GATEWAY_TIMEOUT_RATE) || 0.1,
    minDelay: parseInt(process.env.GATEWAY_MIN_DELAY) || 500,
    maxDelay: parseInt(process.env.GATEWAY_MAX_DELAY) || 3000,
  },
};
