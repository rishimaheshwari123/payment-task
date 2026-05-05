const mongoose = require('mongoose');

const PaymentStates = {
  PENDING: 'pending',
  PROCESSING: 'processing',
  SUCCESS: 'success',
  FAILED: 'failed',
};

const paymentSchema = new mongoose.Schema({
  paymentId: {
    type: String,
    required: true,
    unique: true,
    index: true,
  },
  idempotencyKey: {
    type: String,
    required: true,
    unique: true,
    index: true,
  },
  amount: {
    type: Number,
    required: true,
    min: 0,
  },
  currency: {
    type: String,
    required: true,
    default: 'USD',
    uppercase: true,
  },
  status: {
    type: String,
    enum: Object.values(PaymentStates),
    default: PaymentStates.PENDING,
    index: true,
  },
  retryCount: {
    type: Number,
    default: 0,
  },
  gatewayResponse: {
    type: mongoose.Schema.Types.Mixed,
    default: null,
  },
  errorMessage: {
    type: String,
    default: null,
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {},
  },
  statusHistory: [{
    status: String,
    timestamp: Date,
    reason: String,
  }],
  lastProcessedAt: {
    type: Date,
    default: null,
  },
  nextRetryAt: {
    type: Date,
    default: null,
    index: true,
  },
}, {
  timestamps: true,
});

// Track status changes
paymentSchema.pre('save', function(next) {
  if (this.isModified('status')) {
    this.statusHistory.push({
      status: this.status,
      timestamp: new Date(),
      reason: this.errorMessage || 'Status updated',
    });
  }
  next();
});

// Check if payment can be retried
paymentSchema.methods.canRetry = function(maxAttempts) {
  return this.retryCount < maxAttempts && 
         (this.status === PaymentStates.FAILED || this.status === PaymentStates.PENDING);
};

// Find by idempotency key
paymentSchema.statics.findByIdempotencyKey = function(key) {
  return this.findOne({ idempotencyKey: key });
};

const Payment = mongoose.model('Payment', paymentSchema);

module.exports = { Payment, PaymentStates };
