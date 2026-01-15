const express = require('express');
const router = express.Router();
const propertyController = require('../controllers/propertyController');

// Map URL paths to Controller functions
router.get('/', propertyController.getAllProperties);
router.get('/mine', propertyController.getMyProperties); // Get owner's properties
router.get('/:id', propertyController.getPropertyById);

// POST and PUT routes with file upload middleware
router.post('/', propertyController.upload.single('image'), propertyController.createProperty);
router.put('/:id', propertyController.upload.single('image'), propertyController.updateProperty);

router.delete('/:id', propertyController.deleteProperty);

module.exports = router;