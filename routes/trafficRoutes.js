const express = require('express');
const router = express.Router();
const trafficController = require('../controllers/trafficController');

router.get('/status', trafficController.checkTrafficStatus);

module.exports = router;
