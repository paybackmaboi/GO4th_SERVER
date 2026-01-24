const User = require('../models/User');

exports.login = async (req, res) => {
  const { username, password } = req.body;
  try {
    const user = await User.findOne({ where: { username, password } });

    if (user) {
      // Return role and verification fields so frontend knows where to redirect
      res.json({
        success: true,
        id: user.id,
        username: user.username,
        role: user.role,
        verificationTier: user.verificationTier,
        isIdVerified: user.isIdVerified,
        isPropertyVerified: user.isPropertyVerified
      });
    } else {
      res.status(401).json({ success: false, message: "Invalid credentials" });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.register = async (req, res) => {
  try {
    const { username, password, role, fullName } = req.body;

    // Map username to email if it looks like an email
    const email = (username && username.includes('@')) ? username : null;

    const user = await User.create({
      username,
      email,
      password,
      role,
      fullName
    });

    res.json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        fullName: user.fullName
      }
    });
  } catch (err) {
    console.error('[REGISTER ERROR]', err);

    // Handle unique constraint violations
    if (err.name === 'SequelizeUniqueConstraintError') {
      const field = err.errors?.[0]?.path || 'field';
      if (field === 'email' || field === 'username') {
        return res.status(400).json({ error: 'This email is already registered. Please use a different email or login.' });
      }
    }

    res.status(500).json({ error: err.message });
  }
};