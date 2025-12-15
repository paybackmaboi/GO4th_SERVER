const express = require('express');
const router = express.Router();
const propertyController = require('../controllers/propertyController');

// Map URL paths to Controller functions
router.get('/', propertyController.getAllProperties);
router.post('/', propertyController.createProperty);

module.exports = router;