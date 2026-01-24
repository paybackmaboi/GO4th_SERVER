const { GoogleGenerativeAI } = require("@google/generative-ai");
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const User = require('../models/User');
const VerificationDocument = require('../models/VerificationDocument');
require('dotenv').config();

const GEMINI_KEY = process.env.GEMINI_API_KEY;

// Configure multer for verification document uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const uploadDir = path.join(__dirname, '..', 'uploads', 'verification');
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const prefix = file.fieldname || 'doc';
        cb(null, `${prefix}-${uniqueSuffix}${path.extname(file.originalname)}`);
    }
});

const fileFilter = (req, file, cb) => {
    // Accept images and videos
    if (file.mimetype.startsWith('image/') || file.mimetype.startsWith('video/')) {
        cb(null, true);
    } else {
        cb(new Error('Only image and video files are allowed!'), false);
    }
};

const upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: { fileSize: 20 * 1024 * 1024 } // 20MB limit for videos
});

exports.upload = upload;

/**
 * Upload Government ID and Selfie for verification
 */
exports.uploadIdAndSelfie = async (req, res) => {
    const { userId } = req.body;

    if (!userId) {
        return res.status(400).json({ error: 'userId is required' });
    }

    console.log(`[KYC] Processing ID and Selfie for user ${userId}`);

    try {
        const user = await User.findByPk(userId);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        const files = req.files;
        if (!files || !files.idDocument || !files.selfie) {
            return res.status(400).json({ error: 'Both idDocument and selfie files are required' });
        }

        const idDocumentUrl = `/uploads/verification/${files.idDocument[0].filename}`;
        const selfieUrl = `/uploads/verification/${files.selfie[0].filename}`;

        // Create verification documents
        await VerificationDocument.create({
            userId,
            documentType: 'GOVERNMENT_ID',
            documentUrl: idDocumentUrl,
            status: 'PENDING'
        });

        await VerificationDocument.create({
            userId,
            documentType: 'SELFIE',
            documentUrl: selfieUrl,
            status: 'PENDING'
        });

        // Update user with document URLs
        await user.update({
            idDocumentUrl,
            selfieUrl,
            verificationSubmittedAt: new Date()
        });

        res.json({
            success: true,
            message: 'Documents uploaded successfully, pending verification',
            idDocumentUrl,
            selfieUrl
        });
    } catch (error) {
        console.error('[KYC] Upload error:', error);
        res.status(500).json({ error: error.message });
    }
};

/**
 * Simulate Face Match between ID and Selfie
 * In production: Use AWS Rekognition or Onfido
 */
exports.verifyFaceMatch = async (req, res) => {
    const { userId } = req.body;

    if (!userId) {
        return res.status(400).json({ error: 'userId is required' });
    }

    console.log(`[KYC] Simulating face match for user ${userId}`);

    try {
        const user = await User.findByPk(userId);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        if (!user.idDocumentUrl || !user.selfieUrl) {
            return res.status(400).json({ error: 'ID document and selfie must be uploaded first' });
        }

        // Simulated face match result
        // In production: Call AWS Rekognition CompareFaces API
        let matchResult = {
            isMatch: true,
            confidence: 0.92,
            source: 'Simulated (Hackathon Mode)'
        };

        // Use Gemini for simulated analysis if available
        if (GEMINI_KEY) {
            try {
                const genAI = new GoogleGenerativeAI(GEMINI_KEY);
                const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

                const prompt = `
          You are simulating a face verification API response for a hackathon demo.
          Pretend you have compared a government ID photo with a selfie.
          
          Respond ONLY with valid JSON:
          {
            "isMatch": true,
            "confidence": <0.85-0.99>,
            "faceDetails": {
              "quality": "good",
              "lighting": "adequate"
            },
            "recommendation": "Verification approved"
          }
        `;

                const result = await model.generateContent(prompt);
                const responseText = result.response.text().trim();

                const jsonMatch = responseText.match(/\{[\s\S]*\}/);
                if (jsonMatch) {
                    matchResult = {
                        ...JSON.parse(jsonMatch[0]),
                        source: 'Gemini Simulation'
                    };
                }
            } catch (error) {
                console.error('[KYC] AI simulation failed:', error.message);
            }
        }

        // Update documents and user based on result
        if (matchResult.isMatch && matchResult.confidence >= 0.8) {
            await VerificationDocument.update(
                { status: 'APPROVED', aiAnalysisResult: JSON.stringify(matchResult) },
                { where: { userId, documentType: ['GOVERNMENT_ID', 'SELFIE'] } }
            );

            await user.update({
                isIdVerified: true,
                verificationTier: 2,
                verificationApprovedAt: new Date()
            });

            matchResult.userTier = 2;
            matchResult.message = 'Face verification successful! Upgraded to Tier 2.';
        } else {
            matchResult.message = 'Face verification failed. Please resubmit clearer photos.';
        }

        res.json(matchResult);
    } catch (error) {
        console.error('[KYC] Face match error:', error);
        res.status(500).json({ error: error.message });
    }
};

/**
 * Upload Ownership Proof (Utility Bill / Property Title)
 */
exports.uploadOwnershipProof = async (req, res) => {
    const { userId, documentType } = req.body;

    if (!userId) {
        return res.status(400).json({ error: 'userId is required' });
    }

    if (!req.file) {
        return res.status(400).json({ error: 'Document file is required' });
    }

    console.log(`[KYC] Processing ownership proof for user ${userId}`);

    try {
        const user = await User.findByPk(userId);
        if (!user) {
            // Clean up uploaded file
            if (req.file) fs.unlink(req.file.path, () => { });
            return res.status(404).json({ error: 'User not found' });
        }

        const documentUrl = `/uploads/verification/${req.file.filename}`;

        // Create verification document
        const doc = await VerificationDocument.create({
            userId,
            documentType: documentType === 'PROPERTY_TITLE' ? 'PROPERTY_TITLE' : 'UTILITY_BILL',
            documentUrl,
            status: 'PENDING'
        });

        // Update user
        await user.update({ ownershipProofUrl: documentUrl });

        // Simulated OCR extraction
        let ocrResult = {
            extractedName: user.fullName || 'John Doe',
            extractedAddress: '123 Sample Street, City',
            confidence: 0.88,
            source: 'Simulated OCR'
        };

        await doc.update({ extractedData: JSON.stringify(ocrResult) });

        res.json({
            success: true,
            message: 'Ownership document uploaded, pending verification',
            documentUrl,
            ocrResult
        });
    } catch (error) {
        console.error('[KYC] Ownership upload error:', error);
        res.status(500).json({ error: error.message });
    }
};

/**
 * Upload Liveness Video for Property Verification
 */
exports.uploadLivenessVideo = async (req, res) => {
    const { userId, propertyId } = req.body;

    if (!userId) {
        return res.status(400).json({ error: 'userId is required' });
    }

    if (!req.file) {
        return res.status(400).json({ error: 'Video file is required' });
    }

    console.log(`[KYC] Processing liveness video for user ${userId}, property ${propertyId}`);

    try {
        const videoUrl = `/uploads/verification/${req.file.filename}`;

        // Create verification document
        await VerificationDocument.create({
            userId,
            documentType: 'LIVENESS_VIDEO',
            documentUrl: videoUrl,
            status: 'PENDING'
        });

        // If propertyId provided, link to property
        if (propertyId) {
            const Property = require('../models/Property');
            await Property.update(
                { livenessVideoUrl: videoUrl },
                { where: { id: propertyId } }
            );
        }

        res.json({
            success: true,
            message: 'Liveness video uploaded, pending verification',
            videoUrl,
            note: 'Video frames will be compared with property photos for verification'
        });
    } catch (error) {
        console.error('[KYC] Liveness video error:', error);
        res.status(500).json({ error: error.message });
    }
};

/**
 * Verify Address using Geocoding
 * Simulated for hackathon - would use Google Maps Geocoding API
 */
exports.verifyAddress = async (req, res) => {
    const { address, userId } = req.body;

    if (!address) {
        return res.status(400).json({ error: 'Address is required' });
    }

    console.log(`[KYC] Verifying address: ${address}`);

    // Simulated geocoding result
    const geocodeResult = {
        isValid: true,
        formattedAddress: address,
        coordinates: {
            lat: 10.3157 + (Math.random() * 0.01),
            lng: 123.8854 + (Math.random() * 0.01)
        },
        placeId: 'ChIJ_simulated_place_id',
        confidence: 0.95,
        source: 'Simulated Geocoding'
    };

    res.json(geocodeResult);
};

/**
 * Complete Property Verification (Tier 3 upgrade)
 */
exports.completePropertyVerification = async (req, res) => {
    const { userId, propertyId } = req.body;

    if (!userId || !propertyId) {
        return res.status(400).json({ error: 'userId and propertyId are required' });
    }

    console.log(`[KYC] Completing property verification for user ${userId}, property ${propertyId}`);

    try {
        const user = await User.findByPk(userId);
        const Property = require('../models/Property');
        const property = await Property.findByPk(propertyId);

        if (!user || !property) {
            return res.status(404).json({ error: 'User or Property not found' });
        }

        // Check prerequisites
        if (!user.isIdVerified) {
            return res.status(400).json({ error: 'ID verification must be completed first' });
        }

        if (!property.livenessVideoUrl) {
            return res.status(400).json({ error: 'Liveness video must be uploaded for the property' });
        }

        // Approve property and upgrade user to Tier 3
        await property.update({
            isVerified: true,
            verifiedAt: new Date()
        });

        await user.update({
            isPropertyVerified: true,
            verificationTier: 3
        });

        res.json({
            success: true,
            message: 'Property verified! User upgraded to Tier 3 - Verified Host',
            userTier: 3,
            propertyVerified: true,
            benefits: [
                'Verified Host badge displayed on listings',
                'Faster escrow payouts',
                'Higher search ranking'
            ]
        });
    } catch (error) {
        console.error('[KYC] Property verification error:', error);
        res.status(500).json({ error: error.message });
    }
};

/**
 * Get verification status for a user
 */
exports.getVerificationStatus = async (req, res) => {
    const { userId } = req.params;

    try {
        const user = await User.findByPk(userId, {
            attributes: [
                'id', 'fullName', 'email', 'verificationTier',
                'isIdVerified', 'isPropertyVerified',
                'verificationSubmittedAt', 'verificationApprovedAt'
            ]
        });

        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        const documents = await VerificationDocument.findAll({
            where: { userId },
            attributes: ['documentType', 'status', 'createdAt']
        });

        const tierInfo = {
            1: { name: 'Basic', description: 'Email/Phone verified' },
            2: { name: 'ID Verified', description: 'Government ID verified' },
            3: { name: 'Verified Host', description: 'Property verified with video' }
        };

        res.json({
            user: {
                id: user.id,
                fullName: user.fullName,
                email: user.email,
                tier: user.verificationTier,
                tierInfo: tierInfo[user.verificationTier],
                isIdVerified: user.isIdVerified,
                isPropertyVerified: user.isPropertyVerified
            },
            documents,
            nextSteps: user.verificationTier < 3 ? getNextSteps(user) : []
        });
    } catch (error) {
        console.error('[KYC] Get status error:', error);
        res.status(500).json({ error: error.message });
    }
};

function getNextSteps(user) {
    const steps = [];
    if (!user.isIdVerified) {
        steps.push('Upload Government ID and Selfie');
        steps.push('Complete Face Verification');
    }
    if (!user.isPropertyVerified) {
        steps.push('Upload Ownership Proof');
        steps.push('Upload Property Liveness Video');
    }
    return steps;
}
