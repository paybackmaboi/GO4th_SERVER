const express = require('express');
const router = express.Router();
const propertyController = require('../controllers/propertyController');

router.get('/listed', propertyController.getListedProperties);
router.get('/mine', propertyController.getMyProperties);
router.get('/', propertyController.getAllProperties);
router.get('/:id', propertyController.getPropertyById);
router.get('/:id/availability', propertyController.getPropertyAvailability);


router.post('/', propertyController.upload.single('image'), propertyController.createProperty);
router.put('/:id', propertyController.upload.single('image'), propertyController.updateProperty);

router.delete('/:id', propertyController.deleteProperty);

module.exports = router;