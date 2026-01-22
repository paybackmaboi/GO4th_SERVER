const Property = require('../models/Property');
const PropertyAlbum = require('../models/PropertyAlbum');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { Op } = require('sequelize');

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
exports.uploadMultiple = upload.array('images', 10); // Handle up to 10 images at once

// Get all properties
exports.getAllProperties = async (req, res) => {
  try {
    const properties = await Property.findAll({
      include: [
        {
          model: PropertyAlbum,
          where: { isPrimary: true },
          required: false
        }
      ]
    });
    
    // Format the response to include album images
    const formattedProperties = properties.map(property => {
      const propertyData = property.toJSON();
      
      // If there's a primary album image, use it instead of the main imageUrl
      if (property.PropertyAlbums && property.PropertyAlbums.length > 0) {
        propertyData.albumImageUrl = property.PropertyAlbums[0].imageUrl;
        propertyData.albumImageCaption = property.PropertyAlbums[0].caption;
      }
      
      return propertyData;
    });
    
    res.json(formattedProperties);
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
    const property = await Property.findByPk(req.params.id, {
      include: [
        {
          model: PropertyAlbum,
          order: [['order', 'ASC']]
        }
      ]
    });
    
    if (!property) return res.status(404).json({ error: 'Property not found' });
    
    const propertyData = property.toJSON();
    
    // Add album images array
    if (property.PropertyAlbums && property.PropertyAlbums.length > 0) {
      propertyData.albumImages = property.PropertyAlbums.map(album => ({
        id: album.id,
        imageUrl: album.imageUrl,
        isPrimary: album.isPrimary,
        caption: album.caption,
        order: album.order
      }));
    }
    
    res.json(propertyData);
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

// Get all images for a property
exports.getPropertyAlbum = async (req, res) => {
  try {
    const { propertyId } = req.params;
    const images = await PropertyAlbum.findAll({
      where: { propertyId },
      order: [['order', 'ASC']]
    });
    res.json(images);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Add multiple images to a property album
exports.addImagesToAlbum = async (req, res) => {
  try {
    const { propertyId } = req.params;
    
    // Check if property exists
    const property = await Property.findByPk(propertyId);
    if (!property) {
      return res.status(404).json({ error: 'Property not found' });
    }

    // Handle multiple file uploads
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No images uploaded' });
    }

    const createdImages = [];
    
    // Get current max order for this property
    const maxOrderImage = await PropertyAlbum.findOne({
      where: { propertyId },
      order: [['order', 'DESC']]
    });
    
    const startOrder = maxOrderImage ? maxOrderImage.order + 1 : 0;

    // Process each uploaded file
    for (let i = 0; i < req.files.length; i++) {
      const file = req.files[i];
      
      const imageData = {
        propertyId: propertyId,
        imageUrl: `/uploads/${file.filename}`,
        isPrimary: i === 0, // Set first image as primary
        order: startOrder + i
      };

      const createdImage = await PropertyAlbum.create(imageData);
      createdImages.push(createdImage);
    }

    res.json({ success: true, images: createdImages });
  } catch (err) {
    console.error('[ALBUM ADD ERROR]', err);
    // Clean up uploaded files on error
    if (req.files) {
      req.files.forEach(file => {
        const filePath = path.join(__dirname, '..', 'uploads', file.filename);
        fs.unlink(filePath, (unlinkErr) => {
          if (unlinkErr) console.error('Error deleting file:', unlinkErr);
        });
      });
    }
    res.status(500).json({ error: err.message });
  }
};

// Update image details (caption, order, primary status)
exports.updateAlbumImage = async (req, res) => {
  try {
    const { id } = req.params;
    const { caption, order, isPrimary } = req.body;
    
    const image = await PropertyAlbum.findByPk(id);
    if (!image) {
      return res.status(404).json({ error: 'Image not found' });
    }

    const updateData = {};
    if (caption !== undefined) updateData.caption = caption;
    if (order !== undefined) updateData.order = order;
    if (isPrimary !== undefined) {
      // If setting as primary, unset other primary images for this property
      if (isPrimary === true) {
        await PropertyAlbum.update(
          { isPrimary: false },
          { where: { propertyId: image.propertyId, id: { [Op.ne]: id } } }
        );
      }
      updateData.isPrimary = isPrimary;
    }

    await image.update(updateData);
    const updatedImage = await PropertyAlbum.findByPk(id);
    res.json({ success: true, image: updatedImage });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Delete image from album
exports.deleteAlbumImage = async (req, res) => {
  try {
    const { id } = req.params;
    const image = await PropertyAlbum.findByPk(id);

    if (!image) {
      return res.status(404).json({ error: 'Image not found' });
    }

    // Delete the image file
    if (image.imageUrl && image.imageUrl.startsWith('/uploads/')) {
      const filePath = path.join(__dirname, '..', image.imageUrl);
      fs.unlink(filePath, (unlinkErr) => {
        if (unlinkErr) console.error('Error deleting file:', unlinkErr);
      });
    }

    await image.destroy();
    res.json({ success: true, message: 'Image deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Reorder album images
exports.reorderAlbumImages = async (req, res) => {
  try {
    const { propertyId } = req.params;
    const { imageIds } = req.body;

    if (!Array.isArray(imageIds)) {
      return res.status(400).json({ error: 'imageIds must be an array' });
    }

    // Update order for each image
    for (let i = 0; i < imageIds.length; i++) {
      await PropertyAlbum.update(
        { order: i },
        { where: { id: imageIds[i], propertyId } }
      );
    }

    const updatedImages = await PropertyAlbum.findAll({
      where: { propertyId },
      order: [['order', 'ASC']]
    });

    res.json({ success: true, images: updatedImages });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};