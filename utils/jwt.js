const jwt = require("jsonwebtoken");

// Generate JWT token
const generateToken = (payload, expiresIn = "7d") => {
  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn,
    issuer: "e-ticket-bokori",
    audience: "e-ticket-users",
  });
};

// Verify JWT token
const verifyToken = (token) => {
  try {
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    throw error;
  }
};

// Generate access token untuk user
const generateAccessToken = (user) => {
  const payload = {
    userId: user.id,
    phone: user.phone,
    role: user.role,
    name: user.name,
  };

  return generateToken(payload, "24h");
};

// Generate refresh token
const generateRefreshToken = (user) => {
  const payload = {
    userId: user.id,
    type: "refresh",
  };

  return generateToken(payload, "7d");
};

module.exports = {
  generateToken,
  verifyToken,
  generateAccessToken,
  generateRefreshToken,
};
