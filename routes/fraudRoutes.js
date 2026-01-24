const express = require('express');
const router = express.Router();
const fraudController = require('../controllers/fraudDetectionController');

// Analyze property description for scam indicators
router.post('/analyze-description', fraudController.analyzeDescription);

// Analyze property price against market average
router.post('/analyze-price', fraudController.analyzePrice);

// Analyze property image for AI-generated content
router.post('/analyze-image', fraudController.analyzeImage);

// Get all flagged properties (Admin)
router.get('/flagged-properties', fraudController.getFlaggedProperties);

// Review and resolve a fraud alert (Admin)
router.put('/alerts/:alertId/review', fraudController.reviewFraudAlert);

module.exports = router;
