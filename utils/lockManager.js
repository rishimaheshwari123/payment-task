const logger = require('./logger');

// In-memory lock for preventing concurrent payment processing
// In production, use Redis distributed lock
class LockManager {
  constructor() {
    this.locks = new Map();
  }

  async acquireLock(paymentId, timeout = 30000) {
    const lockKey = `payment:${paymentId}`;
    
    if (this.locks.has(lockKey)) {
      const existingLock = this.locks.get(lockKey);
      if (Date.now() < existingLock.expiresAt) {
        logger.warn(`Lock already held for payment ${paymentId}`);
        return false;
      }
      this.locks.delete(lockKey);
    }

    this.locks.set(lockKey, {
      acquiredAt: Date.now(),
      expiresAt: Date.now() + timeout,
    });

    logger.debug(`Lock acquired for payment ${paymentId}`);
    return true;
  }

  releaseLock(paymentId) {
    const lockKey = `payment:${paymentId}`;
    const released = this.locks.delete(lockKey);
    
    if (released) {
      logger.debug(`Lock released for payment ${paymentId}`);
    }
    
    return released;
  }

  isLocked(paymentId) {
    const lockKey = `payment:${paymentId}`;
    if (!this.locks.has(lockKey)) {
      return false;
    }

    const lock = this.locks.get(lockKey);
    if (Date.now() >= lock.expiresAt) {
      this.locks.delete(lockKey);
      return false;
    }

    return true;
  }

  cleanupExpiredLocks() {
    const now = Date.now();
    for (const [key, lock] of this.locks.entries()) {
      if (now >= lock.expiresAt) {
        this.locks.delete(key);
        logger.debug(`Cleaned up expired lock: ${key}`);
      }
    }
  }
}

const lockManager = new LockManager();

// Cleanup every 60 seconds
setInterval(() => {
  lockManager.cleanupExpiredLocks();
}, 60000);

module.exports = lockManager;
