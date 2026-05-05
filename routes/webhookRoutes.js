const express = require('express');
const router = express.Router();
const webhookController = require('../controllers/webhookController');

// Webhook callback endpoint
router.post('/callback', webhookController.handleWebhook);

module.exports = router;
