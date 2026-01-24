const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');


const FraudAlert = sequelize.define('FraudAlert', {
    alertType: {
        type: DataTypes.ENUM(
            'PRICE_ANOMALY',
            'SUSPICIOUS_DESCRIPTION',
            'AI_GENERATED_IMAGE',
            'DUPLICATE_IMAGE',
            'LIVENESS_MISMATCH',
            'MANUAL_REPORT'
        ),
        allowNull: false
    },
    severity: {
        type: DataTypes.ENUM('LOW', 'MEDIUM', 'HIGH', 'CRITICAL'),
        defaultValue: 'MEDIUM'
    },
    description: { type: DataTypes.TEXT },
    aiConfidenceScore: {
        type: DataTypes.FLOAT,
        comment: '0-1 confidence score from AI analysis'
    },
    status: {
        type: DataTypes.ENUM('PENDING', 'UNDER_REVIEW', 'DISMISSED', 'CONFIRMED'),
        defaultValue: 'PENDING'
    },
    reviewedBy: { type: DataTypes.INTEGER, comment: 'Admin User ID who reviewed' },
    reviewedAt: { type: DataTypes.DATE },
    reviewNotes: { type: DataTypes.TEXT },

    // Evidence storage
    evidenceData: { type: DataTypes.TEXT, comment: 'JSON string of analysis evidence' }
});

module.exports = FraudAlert;
