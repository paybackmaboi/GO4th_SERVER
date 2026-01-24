const { GoogleGenerativeAI } = require("@google/generative-ai");
const Property = require('../models/Property');
const FraudAlert = require('../models/FraudAlert');
require('dotenv').config();

const GEMINI_KEY = process.env.GEMINI_API_KEY;

/**
 * High-pressure phrases that indicate potential scam
 */
const SCAM_PHRASES = [
    'wire money', 'urgent transfer', 'act now', 'limited time only',
    'send payment immediately', 'western union', 'moneygram',
    'bank transfer only', 'no refunds', 'cash only', 'off-platform',
    'direct deposit', 'exclusive deal expire', 'last chance'
];

/**
 * Analyze property description for scam indicators using NLP
 */
exports.analyzeDescription = async (req, res) => {
    const { description, propertyId } = req.body;

    if (!description) {
        return res.status(400).json({ error: 'Description is required' });
    }

    console.log(`[FRAUD] Analyzing description for property ${propertyId || 'unknown'}`);

    const lowerDesc = description.toLowerCase();

    // Rule-based detection
    const detectedPhrases = SCAM_PHRASES.filter(phrase => lowerDesc.includes(phrase));
    let ruleBasedScore = Math.min(detectedPhrases.length * 20, 60);

    // Check for suspicious patterns
    const urgencyPatterns = (lowerDesc.match(/urgent|immediately|now|hurry|fast/gi) || []).length;
    const exclamationCount = (description.match(/!/g) || []).length;
    const allCapsWords = (description.match(/\b[A-Z]{4,}\b/g) || []).length;

    ruleBasedScore += Math.min(urgencyPatterns * 5, 15);
    ruleBasedScore += Math.min(exclamationCount * 2, 10);
    ruleBasedScore += Math.min(allCapsWords * 5, 15);

    let aiAnalysis = null;
    let aiScore = 0;

    // AI-powered analysis using Gemini
    if (GEMINI_KEY) {
        try {
            const genAI = new GoogleGenerativeAI(GEMINI_KEY);
            const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

            const prompt = `
        You are a fraud detection AI for a real estate platform. Analyze this property listing description and rate its legitimacy.

        Description: "${description}"

        Respond ONLY with valid JSON (no markdown, no code blocks):
        {
          "riskScore": <0-100, higher = more suspicious>,
          "isScam": <true/false>,
          "redFlags": [<list of specific concerns>],
          "analysis": "<brief explanation>"
        }
      `;

            const result = await model.generateContent(prompt);
            const responseText = result.response.text().trim();

            // Extract JSON from response
            const jsonMatch = responseText.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                aiAnalysis = JSON.parse(jsonMatch[0]);
                aiScore = aiAnalysis.riskScore || 0;
            }
        } catch (error) {
            console.error('[FRAUD] AI analysis failed:', error.message);
        }
    }

    // Combine scores (weighted average)
    const finalScore = Math.round(ruleBasedScore * 0.4 + aiScore * 0.6);
    const isFlagged = finalScore >= 50;

    const analysisResult = {
        riskScore: finalScore,
        isFlagged,
        detectedPhrases,
        patterns: {
            urgencyWords: urgencyPatterns,
            exclamations: exclamationCount,
            allCapsWords
        },
        aiAnalysis,
        source: aiAnalysis ? 'Gemini + Rules' : 'Rule-based only'
    };

    // If propertyId provided, update the property and create alert
    if (propertyId && isFlagged) {
        try {
            await Property.update({
                riskScore: finalScore,
                isFlagged: true,
                flagReason: `Suspicious description detected: ${detectedPhrases.join(', ') || 'AI flagged'}`,
                aiDescriptionAnalysis: JSON.stringify(analysisResult)
            }, { where: { id: propertyId } });

            await FraudAlert.create({
                propertyId,
                alertType: 'SUSPICIOUS_DESCRIPTION',
                severity: finalScore >= 80 ? 'CRITICAL' : finalScore >= 60 ? 'HIGH' : 'MEDIUM',
                description: `Suspicious language detected in listing description`,
                aiConfidenceScore: finalScore / 100,
                evidenceData: JSON.stringify(analysisResult)
            });

            console.log(`[FRAUD] Property ${propertyId} flagged with score ${finalScore}`);
        } catch (dbError) {
            console.error('[FRAUD] Database update failed:', dbError.message);
        }
    }

    res.json(analysisResult);
};

/**
 * Analyze property price against market average
 */
exports.analyzePrice = async (req, res) => {
    const { price, location, category, propertyId } = req.body;

    if (!price || !location) {
        return res.status(400).json({ error: 'Price and location are required' });
    }

    console.log(`[FRAUD] Analyzing price ${price} for ${location}`);

    try {
        // Get average price for this location and category
        const properties = await Property.findAll({
            where: { location, ...(category && { category }) },
            attributes: ['price']
        });

        if (properties.length < 2) {
            return res.json({
                riskScore: 0,
                isAnomaly: false,
                message: 'Insufficient data for comparison',
                marketData: { count: properties.length }
            });
        }

        const prices = properties.map(p => parseFloat(p.price));
        const avgPrice = prices.reduce((a, b) => a + b, 0) / prices.length;
        const minPrice = Math.min(...prices);
        const maxPrice = Math.max(...prices);

        const priceFloat = parseFloat(price);
        const priceRatio = priceFloat / avgPrice;

        // Flag if price is less than 50% of average (too good to be true)
        let riskScore = 0;
        let isAnomaly = false;
        let reason = '';

        if (priceRatio < 0.5) {
            riskScore = Math.round((1 - priceRatio) * 100);
            isAnomaly = true;
            reason = 'Price significantly below market average - potential scam';
        } else if (priceRatio < 0.7) {
            riskScore = 30;
            reason = 'Price below average - verify listing details';
        } else if (priceRatio > 2.0) {
            riskScore = 20;
            reason = 'Price above market average';
        }

        const analysisResult = {
            riskScore,
            isAnomaly,
            reason,
            marketData: {
                averagePrice: avgPrice.toFixed(2),
                minPrice: minPrice.toFixed(2),
                maxPrice: maxPrice.toFixed(2),
                sampleSize: properties.length,
                priceRatio: priceRatio.toFixed(2)
            }
        };

        // Update property if flagged
        if (propertyId && isAnomaly) {
            await Property.update({
                priceAnomalyDetected: true,
                marketAveragePrice: avgPrice,
                riskScore: riskScore,
                isFlagged: true,
                flagReason: reason
            }, { where: { id: propertyId } });

            await FraudAlert.create({
                propertyId,
                alertType: 'PRICE_ANOMALY',
                severity: riskScore >= 70 ? 'HIGH' : 'MEDIUM',
                description: reason,
                aiConfidenceScore: riskScore / 100,
                evidenceData: JSON.stringify(analysisResult)
            });
        }

        res.json(analysisResult);
    } catch (error) {
        console.error('[FRAUD] Price analysis error:', error);
        res.status(500).json({ error: error.message });
    }
};

/**
 * Analyze property image using AI
 */
exports.analyzeImage = async (req, res) => {
    const { imageUrl, propertyId } = req.body;

    if (!imageUrl) {
        return res.status(400).json({ error: 'imageUrl is required' });
    }

    console.log(`[FRAUD] Analyzing image for property ${propertyId || 'unknown'}`);

    let analysisResult = {
        riskScore: 0,
        isAiGenerated: false,
        isDuplicate: false,
        analysis: 'Image analysis placeholder - full implementation requires Vision API',
        source: 'Simulated'
    };

    // Simulated AI image analysis using Gemini Vision (if available)
    if (GEMINI_KEY) {
        try {
            const genAI = new GoogleGenerativeAI(GEMINI_KEY);
            const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

            const prompt = `
        You are an image forensics AI. Based on the image URL provided, estimate the likelihood this is:
        1. An AI-generated image (Midjourney, DALL-E, etc.)
        2. A stock photo commonly used in scams
        3. A legitimate property photo

        Image URL: ${imageUrl}

        Respond ONLY with valid JSON:
        {
          "riskScore": <0-100>,
          "isAiGenerated": <true/false>,
          "isStockPhoto": <true/false>,
          "confidence": <0-1>,
          "reasoning": "<explanation>"
        }

        Note: This is a simulation. Base your response on common patterns in real estate scams.
      `;

            const result = await model.generateContent(prompt);
            const responseText = result.response.text().trim();

            const jsonMatch = responseText.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                const aiResult = JSON.parse(jsonMatch[0]);
                analysisResult = {
                    ...analysisResult,
                    ...aiResult,
                    source: 'Gemini Vision (Simulated)'
                };
            }
        } catch (error) {
            console.error('[FRAUD] Image AI analysis failed:', error.message);
        }
    }

    // Create alert if suspicious
    if (propertyId && analysisResult.riskScore >= 50) {
        try {
            await Property.update({
                aiImageAnalysis: JSON.stringify(analysisResult),
                riskScore: analysisResult.riskScore,
                isFlagged: true,
                flagReason: analysisResult.isAiGenerated ? 'AI-generated image detected' : 'Suspicious image detected'
            }, { where: { id: propertyId } });

            await FraudAlert.create({
                propertyId,
                alertType: analysisResult.isAiGenerated ? 'AI_GENERATED_IMAGE' : 'DUPLICATE_IMAGE',
                severity: analysisResult.riskScore >= 80 ? 'CRITICAL' : 'HIGH',
                description: analysisResult.reasoning || 'Suspicious image detected',
                aiConfidenceScore: analysisResult.confidence || analysisResult.riskScore / 100,
                evidenceData: JSON.stringify(analysisResult)
            });
        } catch (dbError) {
            console.error('[FRAUD] Database update failed:', dbError.message);
        }
    }

    res.json(analysisResult);
};

/**
 * Get all flagged properties for admin review
 */
exports.getFlaggedProperties = async (req, res) => {
    try {
        const flaggedProperties = await Property.findAll({
            where: { isFlagged: true },
            include: [{
                model: FraudAlert,
                order: [['createdAt', 'DESC']]
            }],
            order: [['riskScore', 'DESC']]
        });

        res.json(flaggedProperties);
    } catch (error) {
        console.error('[FRAUD] Get flagged properties error:', error);
        res.status(500).json({ error: error.message });
    }
};

/**
 * Admin: Review and resolve a fraud alert
 */
exports.reviewFraudAlert = async (req, res) => {
    const { alertId } = req.params;
    const { status, reviewNotes, adminId } = req.body;

    if (!['DISMISSED', 'CONFIRMED'].includes(status)) {
        return res.status(400).json({ error: 'Status must be DISMISSED or CONFIRMED' });
    }

    try {
        const alert = await FraudAlert.findByPk(alertId);
        if (!alert) {
            return res.status(404).json({ error: 'Alert not found' });
        }

        await alert.update({
            status,
            reviewedBy: adminId,
            reviewedAt: new Date(),
            reviewNotes
        });

        // If confirmed, keep property flagged. If dismissed, clear the flag
        if (status === 'DISMISSED' && alert.propertyId) {
            const remainingAlerts = await FraudAlert.count({
                where: {
                    propertyId: alert.propertyId,
                    status: { [require('sequelize').Op.notIn]: ['DISMISSED'] },
                    id: { [require('sequelize').Op.ne]: alertId }
                }
            });

            if (remainingAlerts === 0) {
                await Property.update({
                    isFlagged: false,
                    flagReason: null
                }, { where: { id: alert.propertyId } });
            }
        }

        res.json({ success: true, alert });
    } catch (error) {
        console.error('[FRAUD] Review alert error:', error);
        res.status(500).json({ error: error.message });
    }
};
