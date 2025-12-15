const express = require('express');
const router = express.Router();
const aiController = require('../controllers/aiController');

// Map URL paths to Controller functions
router.post('/generate-desc', aiController.generateDescription);

module.exports = router;