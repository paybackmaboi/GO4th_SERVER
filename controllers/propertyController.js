const Property = require('../models/Property');

// Get all properties
exports.getAllProperties = async (req, res) => {
  try {
    const properties = await Property.findAll();
    res.json(properties);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Create a new property
exports.createProperty = async (req, res) => {
  try {
    const property = await Property.create(req.body);
    res.json(property);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};