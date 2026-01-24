const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

/**
 * VerificationDocument Model
 * Stores KYC documents submitted by users for verification
 */
const VerificationDocument = sequelize.define('VerificationDocument', {
    documentType: {
        type: DataTypes.ENUM(
            'GOVERNMENT_ID',
            'SELFIE',
            'UTILITY_BILL',
            'PROPERTY_TITLE',
            'LIVENESS_VIDEO'
        ),
        allowNull: false
    },
    documentUrl: { type: DataTypes.STRING, allowNull: false },
    status: {
        type: DataTypes.ENUM('PENDING', 'APPROVED', 'REJECTED'),
        defaultValue: 'PENDING'
    },

    // OCR & Analysis Results
    extractedData: { type: DataTypes.TEXT, comment: 'JSON: name, address, etc from OCR' },
    aiAnalysisResult: { type: DataTypes.TEXT, comment: 'JSON: face match score, etc' },

    // Review fields
    reviewedBy: { type: DataTypes.INTEGER },
    reviewedAt: { type: DataTypes.DATE },
    rejectionReason: { type: DataTypes.TEXT }
});

module.exports = VerificationDocument;
