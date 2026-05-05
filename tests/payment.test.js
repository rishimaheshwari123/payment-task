const request = require('supertest');
const app = require('../index');
const { Payment } = require('../models/Payment');

describe('Payment Processing System', () => {
  
  describe('POST /api/payments', () => {
    it('should create a new payment', async () => {
      const response = await request(app)
        .post('/api/payments')
        .set('Idempotency-Key', 'test-key-001')
        .send({
          amount: 100,
          currency: 'USD',
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('paymentId');
      expect(response.body.data.amount).toBe(100);
    });

    it('should return existing payment for duplicate idempotency key', async () => {
      const idempotencyKey = 'test-key-duplicate';
      
      // First request
      const response1 = await request(app)
        .post('/api/payments')
        .set('Idempotency-Key', idempotencyKey)
        .send({
          amount: 100,
          currency: 'USD',
        });

      // Second request with same key
      const response2 = await request(app)
        .post('/api/payments')
        .set('Idempotency-Key', idempotencyKey)
        .send({
          amount: 100,
          currency: 'USD',
        });

      expect(response2.status).toBe(200);
      expect(response2.body.data.isNew).toBe(false);
      expect(response2.body.data.paymentId).toBe(response1.body.data.paymentId);
    });

    it('should reject invalid amount', async () => {
      const response = await request(app)
        .post('/api/payments')
        .set('Idempotency-Key', 'test-key-invalid')
        .send({
          amount: -50,
          currency: 'USD',
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/payments/:paymentId', () => {
    it('should get payment status', async () => {
      // Create payment first
      const createResponse = await request(app)
        .post('/api/payments')
        .set('Idempotency-Key', 'test-key-status')
        .send({
          amount: 100,
          currency: 'USD',
        });

      const paymentId = createResponse.body.data.paymentId;

      // Get status
      const response = await request(app)
        .get(`/api/payments/${paymentId}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.paymentId).toBe(paymentId);
    });

    it('should return 404 for non-existent payment', async () => {
      const response = await request(app)
        .get('/api/payments/PAY_nonexistent');

      expect(response.status).toBe(404);
    });
  });

  describe('POST /api/payments/:paymentId/process', () => {
    it('should process payment', async () => {
      // Create payment
      const createResponse = await request(app)
        .post('/api/payments')
        .set('Idempotency-Key', 'test-key-process')
        .send({
          amount: 100,
          currency: 'USD',
        });

      const paymentId = createResponse.body.data.paymentId;

      // Process payment
      const response = await request(app)
        .post(`/api/payments/${paymentId}/process`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(['success', 'failed']).toContain(response.body.data.status);
    });
  });

  describe('POST /api/webhooks/callback', () => {
    it('should handle webhook callback', async () => {
      // Create payment
      const createResponse = await request(app)
        .post('/api/payments')
        .set('Idempotency-Key', 'test-key-webhook')
        .send({
          amount: 100,
          currency: 'USD',
        });

      const paymentId = createResponse.body.data.paymentId;

      // Send webhook
      const response = await request(app)
        .post('/api/webhooks/callback')
        .send({
          paymentId,
          status: 'success',
          transactionId: 'TXN_test_123',
          timestamp: new Date().toISOString(),
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });

  describe('GET /health', () => {
    it('should return health status', async () => {
      const response = await request(app).get('/health');

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('ok');
    });
  });
});
