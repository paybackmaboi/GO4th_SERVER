const express = require('express');
const router = express.Router();
const aiController = require('../controllers/aiController');

// Map URL paths to Controller functions
router.post('/chat', aiController.chatWithAI);
router.post('/traffic-insight', aiController.generateTrafficInsight);

module.exports = router;
