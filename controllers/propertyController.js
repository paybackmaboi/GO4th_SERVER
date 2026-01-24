const Property = require('../models/Property');
const FraudAlert = require('../models/FraudAlert');
const { GoogleGenerativeAI } = require("@google/generative-ai");
const multer = require('multer');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const GEMINI_KEY = process.env.GEMINI_API_KEY;

// Scam phrases to detect
const SCAM_PHRASES = [
  'wire money', 'urgent transfer', 'act now', 'limited time only',
  'send payment immediately', 'western union', 'moneygram',
  'bank transfer only', 'no refunds', 'cash only', 'off-platform'
];


async function runFraudScan(property) {
  console.log(`[FRAUD SCAN] Starting automatic scan for property ${property.id}...`);

  let totalRiskScore = 0;
  let flagReasons = [];


  if (property.description) {
    const lowerDesc = property.description.toLowerCase();
    const detectedPhrases = SCAM_PHRASES.filter(phrase => lowerDesc.includes(phrase));

    if (detectedPhrases.length > 0) {
      const descScore = Math.min(detectedPhrases.length * 50, 80); // Increased sensitivity
      totalRiskScore += descScore;
      flagReasons.push(`Suspicious phrases: ${detectedPhrases.join(', ')}`);
      console.log(`[FRAUD SCAN] Description flagged: ${detectedPhrases.join(', ')}`);
    }

    // Check for urgency patterns
    const urgencyPatterns = (lowerDesc.match(/urgent|immediately|now|hurry|fast/gi) || []).length;
    if (urgencyPatterns >= 2) {
      totalRiskScore += 15;
      flagReasons.push('High urgency language detected');
    }
  }

  // === 2. Price Analysis ===
  try {
    const allProperties = await Property.findAll({
      where: { location: property.location },
      attributes: ['price']
    });

    if (allProperties.length >= 2) {
      const prices = allProperties.map(p => parseFloat(p.price)).filter(p => !isNaN(p));
      const avgPrice = prices.reduce((a, b) => a + b, 0) / prices.length;
      const priceRatio = parseFloat(property.price) / avgPrice;

      if (priceRatio < 0.5) {
        totalRiskScore += 40;
        flagReasons.push(`Price ${Math.round((1 - priceRatio) * 100)}% below market average`);
        console.log(`[FRAUD SCAN] Price anomaly detected: ${property.price} vs avg ${avgPrice.toFixed(0)}`);
      }
    }
  } catch (priceErr) {
    console.error('[FRAUD SCAN] Price analysis error:', priceErr.message);
  }

  // === 3. AI Analysis (if Gemini available) ===
  if (GEMINI_KEY && property.description && property.description.length > 20) {
    try {
      const genAI = new GoogleGenerativeAI(GEMINI_KEY);
      const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

      const prompt = `
        Analyze this property listing for fraud risk. Return ONLY valid JSON.
        
        Title: "${property.title}"
        Price: ₱${property.price}
        Location: "${property.location}"
        Description: "${property.description}"
        
        Respond with: {"riskScore": <0-100>, "redFlags": [<list>], "analysis": "<brief>"}
      `;

      const result = await model.generateContent(prompt);
      const responseText = result.response.text().trim();
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);

      if (jsonMatch) {
        const aiResult = JSON.parse(jsonMatch[0]);
        if (aiResult.riskScore > 30) {
          totalRiskScore += Math.round(aiResult.riskScore * 0.5);
          if (aiResult.redFlags && aiResult.redFlags.length > 0) {
            flagReasons.push(`AI: ${aiResult.redFlags.slice(0, 2).join(', ')}`);
          }
          console.log(`[FRAUD SCAN] AI analysis score: ${aiResult.riskScore}`);
        }
      }
    } catch (aiErr) {
      console.error('[FRAUD SCAN] AI analysis error:', aiErr.message);
    }
  }

  // === Final Decision ===
  const isFlagged = totalRiskScore >= 50;

  if (isFlagged) {
    console.log(`[FRAUD SCAN] ⚠️ Property ${property.id} FLAGGED with score ${totalRiskScore}`);

    await Property.update({
      riskScore: totalRiskScore,
      isFlagged: true,
      flagReason: flagReasons.join('; ')
    }, { where: { id: property.id } });

    await FraudAlert.create({
      propertyId: property.id,
      alertType: 'AUTO_SCAN',
      severity: totalRiskScore >= 80 ? 'CRITICAL' : totalRiskScore >= 60 ? 'HIGH' : 'MEDIUM',
      description: `Automatic scan flagged: ${flagReasons.join('; ')}`,
      aiConfidenceScore: totalRiskScore / 100,
      evidenceData: JSON.stringify({ flagReasons, totalRiskScore })
    });
  } else {
    console.log(`[FRAUD SCAN] ✅ Property ${property.id} passed with score ${totalRiskScore}`);
  }

  return { isFlagged, riskScore: totalRiskScore, flagReasons };
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    // Directory is ensured at startup in server.js
    cb(null, path.join(__dirname, '..', 'uploads'));
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'property-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const fileFilter = (req, file, cb) => {
  // Accept images only
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed!'), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit
});

// Export multer middleware
exports.upload = upload;

// Get all properties
exports.getAllProperties = async (req, res) => {
  try {
    const properties = await Property.findAll();
    res.json(properties);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get Listed Properties (For List Property Page)
exports.getListedProperties = async (req, res) => {
  try {
    // Logic can be customized here if needed (e.g., filtering for 'active' status)
    const properties = await Property.findAll();
    res.json(properties);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get properties by owner
exports.getMyProperties = async (req, res) => {
  const { ownerId } = req.query;
  if (!ownerId) return res.status(400).json({ error: 'ownerId required' });

  try {
    const properties = await Property.findAll({ where: { ownerId } });
    res.json(properties);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get Single Property (For Details Page)
exports.getPropertyById = async (req, res) => {
  try {
    const property = await Property.findByPk(req.params.id);
    if (!property) return res.status(404).json({ error: 'Property not found' });
    res.json(property);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get Property Availability (Check if dates are available)
exports.getPropertyAvailability = async (req, res) => {
  try {
    const { id } = req.params;
    const { checkIn, checkOut } = req.query;

    const property = await Property.findByPk(id);
    if (!property) return res.status(404).json({ error: 'Property not found' });

    const unavailable = property.unavailableDates || [];

    // If no dates provided, return full unavailability list
    if (!checkIn || !checkOut) {
      return res.json({
        propertyId: id,
        unavailableDates: unavailable,
        isAvailable: unavailable.length === 0
      });
    }

    // Check if requested dates overlap with any unavailable period
    const reqCheckIn = new Date(checkIn);
    const reqCheckOut = new Date(checkOut);

    const hasConflict = unavailable.some(period => {
      const periodCheckIn = new Date(period.checkIn);
      const periodCheckOut = new Date(period.checkOut);
      // Overlap if: reqCheckIn < periodCheckOut AND reqCheckOut > periodCheckIn
      return reqCheckIn < periodCheckOut && reqCheckOut > periodCheckIn;
    });

    res.json({
      propertyId: id,
      checkIn,
      checkOut,
      isAvailable: !hasConflict,
      unavailableDates: unavailable
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Create a new property
exports.createProperty = async (req, res) => {
  try {
    console.log('[DEBUG] Content-Type:', req.headers['content-type']);
    console.log('[DEBUG] Body:', req.body);
    console.log('[DEBUG] Body Keys:', Object.keys(req.body || {}));
    console.log('[DEBUG] File:', req.file);

    if (!req.body || !req.body.title || !req.body.price) {
      console.error('[ERROR] Missing required fields in body');
      return res.status(400).json({ error: 'Missing required fields (title, price)' });
    }

    const propertyData = { ...req.body };

    // If file was uploaded (handle req.file from upload.single())
    if (req.file) {
      console.log('[DEBUG] File uploaded:', req.file.path);
      propertyData.imageUrl = `/uploads/${req.file.filename}`;
    }

    console.log('[DEBUG] Creating property in database...');
    const property = await Property.create(propertyData);
    console.log('[DEBUG] Property created with ID:', property.id);

    // === AUTO FRAUD SCAN ===
    // Run fraud detection in the background (non-blocking)
    runFraudScan(property).catch(err => {
      console.error('[FRAUD SCAN] Background scan error:', err.message);
    });

    res.json(property);
  } catch (err) {
    console.error('[CREATE ERROR]', err);
    // Clean up uploaded file if property creation fails
    if (req.file) {
      fs.unlink(req.file.path, (unlinkErr) => {
        if (unlinkErr) console.error('Error deleting file:', unlinkErr);
      });
    }
    res.status(500).json({ error: err.message });
  }
};

// Update Property (For Admin Edit)
exports.updateProperty = async (req, res) => {
  try {
    const { id } = req.params;
    const property = await Property.findByPk(id);

    if (!property) {
      // Clean up uploaded file if property doesn't exist
      if (req.file) {
        fs.unlink(req.file.path, (unlinkErr) => {
          if (unlinkErr) console.error('Error deleting file:', unlinkErr);
        });
      }
      return res.status(404).json({ error: 'Property not found' });
    }

    const updateData = { ...req.body };

    // If new file was uploaded
    if (req.file) {
      // Delete old image file if it exists
      if (property.imageUrl && property.imageUrl.startsWith('/uploads/')) {
        const oldFilePath = path.join(__dirname, '..', property.imageUrl);
        fs.unlink(oldFilePath, (unlinkErr) => {
          if (unlinkErr) console.error('Error deleting old file:', unlinkErr);
        });
      }

      updateData.imageUrl = `/uploads/${req.file.filename}`;
    }

    await property.update(updateData);
    const updatedProperty = await Property.findByPk(id);
    res.json({ success: true, property: updatedProperty });
  } catch (err) {
    console.error('[UPDATE ERROR]', err);
    // Clean up uploaded file on error
    if (req.file) {
      fs.unlink(req.file.path, (unlinkErr) => {
        if (unlinkErr) console.error('Error deleting file:', unlinkErr);
      });
    }
    res.status(500).json({ error: err.message });
  }
};

// Delete Property (For Admin Dashboard)
exports.deleteProperty = async (req, res) => {
  try {
    const { id } = req.params;
    const property = await Property.findByPk(id);

    if (!property) {
      return res.status(404).json({ error: 'Property not found' });
    }

    // Delete associated image file if it exists
    if (property.imageUrl && property.imageUrl.startsWith('/uploads/')) {
      const filePath = path.join(__dirname, '..', property.imageUrl);
      fs.unlink(filePath, (unlinkErr) => {
        if (unlinkErr) console.error('Error deleting file:', unlinkErr);
      });
    }

    await property.destroy();
    res.json({ success: true, message: 'Property deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};