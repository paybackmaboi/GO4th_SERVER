const express = require('express');
const router = express.Router();
const verificationController = require('../controllers/verificationController');
const { upload } = require('../controllers/verificationController');

// Upload Government ID and Selfie
router.post('/upload-id',
    upload.fields([
        { name: 'idDocument', maxCount: 1 },
        { name: 'selfie', maxCount: 1 }
    ]),
    verificationController.uploadIdAndSelfie
);

// Verify face match between ID and selfie
router.post('/verify-face', verificationController.verifyFaceMatch);

// Upload ownership proof document
router.post('/upload-ownership',
    upload.single('document'),
    verificationController.uploadOwnershipProof
);

// Upload liveness video for property
router.post('/upload-video',
    upload.single('video'),
    verificationController.uploadLivenessVideo
);

// Verify address using geocoding
router.post('/verify-address', verificationController.verifyAddress);

// Complete property verification (Tier 3 upgrade)
router.post('/complete-property', verificationController.completePropertyVerification);

// Get verification status for a user
router.get('/status/:userId', verificationController.getVerificationStatus);

module.exports = router;
