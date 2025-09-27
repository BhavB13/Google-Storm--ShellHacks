const jwt = require('jsonwebtoken');
const User = require('../models/User');

const auth = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'Access denied. No token provided.'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.userId).select('-password');
    
    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Invalid token. User not found.'
      });
    }

    if (user.status !== 'active') {
      return res.status(401).json({
        success: false,
        error: 'Account is not active.'
      });
    }

    req.user = {
      userId: user._id,
      email: user.email,
      role: user.role,
      canVerifyResources: user.canVerifyResources()
    };
    
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        error: 'Invalid token.'
      });
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        error: 'Token expired.'
      });
    }
    
    console.error('Auth middleware error:', error);
    res.status(500).json({
      success: false,
      error: 'Server error in authentication.'
    });
  }
};

// Middleware for admin only routes
const adminOnly = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      error: 'Access denied. Admin privileges required.'
    });
  }
  next();
};

// Middleware for NGO or admin routes
const ngoOrAdmin = (req, res, next) => {
  if (req.user.role !== 'admin' && req.user.role !== 'ngo') {
    return res.status(403).json({
      success: false,
      error: 'Access denied. NGO or Admin privileges required.'
    });
  }
  next();
};

// Middleware for verified NGO or admin routes
const verifiedNgoOrAdmin = (req, res, next) => {
  if (req.user.role === 'admin') {
    return next();
  }
  
  if (req.user.role === 'ngo' && req.user.canVerifyResources) {
    return next();
  }
  
  return res.status(403).json({
    success: false,
    error: 'Access denied. Verified NGO or Admin privileges required.'
  });
};

module.exports = {
  auth,
  adminOnly,
  ngoOrAdmin,
  verifiedNgoOrAdmin
};