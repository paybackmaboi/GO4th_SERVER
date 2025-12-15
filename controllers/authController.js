const User = require('../models/User');

exports.login = async (req, res) => {
  const { username, password } = req.body;
  try {
    // Simple login for Hackathon demo (Add bcrypt/JWT for production)
    const user = await User.findOne({ where: { username, password } });
    
    if (user) {
      res.json({ success: true, role: user.role, username: user.username });
    } else {
      res.status(401).json({ success: false, message: "Invalid credentials" });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.register = async (req, res) => {
  try {
    const user = await User.create(req.body);
    res.json({ success: true, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};