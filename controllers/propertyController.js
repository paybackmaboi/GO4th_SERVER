const Property = require('../models/Property');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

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