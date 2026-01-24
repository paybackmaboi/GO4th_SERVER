const express = require('express');
const router = express.Router();
const superAdminController = require('../controllers/superAdminController');

// In a real production app, apply 'auth' and 'admin' middleware here.
// router.use(authMiddleware); 
// router.use(adminMiddleware);

router.get('/stats', superAdminController.getSystemStats);
router.get('/analysis', superAdminController.getAnalysisData);
router.get('/growth', superAdminController.getGrowthAnalytics);

router.get('/top-owners', superAdminController.getTopOwners);
router.post('/reports', superAdminController.createReport);
router.get('/reports', superAdminController.getReports);

module.exports = router;
