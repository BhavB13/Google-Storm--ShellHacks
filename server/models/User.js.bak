const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true
  },
  password: {
    type: String,
    required: true,
    minLength: 6
  },
  role: {
    type: String,
    enum: ['user', 'ngo', 'admin', 'volunteer'],
    default: 'user'
  },
  profile: {
    firstName: {
      type: String,
      required: true,
      trim: true,
      maxLength: 50
    },
    lastName: {
      type: String,
      required: true,
      trim: true,
      maxLength: 50
    },
    phone: {
      type: String,
      trim: true
    },
    organization: {
      name: String,
      type: String,
      website: String,
      taxId: String // For NGOs
    },
    bio: {
      type: String,
      maxLength: 500,
      trim: true
    },
    avatar: {
      type: String, // URL to profile image
      default: null
    },
    preferredLanguage: {
      type: String,
      enum: ['en', 'es'],
      default: 'en'
    },
    notifications: {
      email: { type: Boolean, default: true },
      sms: { type: Boolean, default: false },
      emergencyAlerts: { type: Boolean, default: true }
    }
  },
  location: {
    coordinates: {
      type: [Number], // [longitude, latitude]
      index: '2dsphere'
    },
    address: String,
    city: String,
    state: String,
    zipCode: String,
    country: { type: String, default: 'US' }
  },
  preferences: {
    maxDistance: {
      type: Number,
      default: 25, // miles
      min: 1,
      max: 100
    },
    resourceTypes: [{
      type: String,
      enum: ['shelter', 'food_bank', 'clinic', 'volunteer', 'other']
    }],
    emergencyContacts: [{
      name: String,
      phone: String,
      relationship: String
    }]
  },
  verification: {
    email: {
      isVerified: { type: Boolean, default: false },
      token: String,
      tokenExpires: Date
    },
    phone: {
      isVerified: { type: Boolean, default: false },
      code: String,
      codeExpires: Date
    },
    organization: {
      isVerified: { type: Boolean, default: false },
      documents: [String], // URLs to verification documents
      verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      verifiedAt: Date
    }
  },
  activity: {
    lastLogin: Date,
    loginCount: { type: Number, default: 0 },
    resourcesSubmitted: { type: Number, default: 0 },
    resourcesVerified: { type: Number, default: 0 },
    chatSessions: { type: Number, default: 0 },
    emergencyActivations: { type: Number, default: 0 }
  },
  settings: {
    isProfilePublic: { type: Boolean, default: false },
    allowLocationTracking: { type: Boolean, default: true },
    dataRetention: { type: Boolean, default: true }
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'suspended', 'pending'],
    default: 'pending'
  },
  resetPassword: {
    token: String,
    expires: Date
  }
}, {
  timestamps: true
});

// Indexes
userSchema.index({ email: 1 });
userSchema.index({ role: 1, status: 1 });
userSchema.index({ 'location.coordinates': '2dsphere' });
userSchema.index({ 'verification.organization.isVerified': 1 });

// Virtual for full name
userSchema.virtual('fullName').get(function() {
  return `${this.profile.firstName} ${this.profile.lastName}`;
});

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  try {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Update last login
userSchema.methods.updateLastLogin = function() {
  this.activity.lastLogin = new Date();
  this.activity.loginCount += 1;
  return this.save();
};

// Check if user can verify resources (NGO or admin)
userSchema.methods.canVerifyResources = function() {
  return this.role === 'admin' || 
         (this.role === 'ngo' && this.verification.organization.isVerified);
};

// Generate password reset token
userSchema.methods.generatePasswordResetToken = function() {
  const crypto = require('crypto');
  const token = crypto.randomBytes(32).toString('hex');
  
  this.resetPassword.token = token;
  this.resetPassword.expires = new Date(Date.now() + 3600000); // 1 hour
  
  return token;
};

// Static method to find nearby users (for admins/NGOs)
userSchema.statics.findNearby = function(longitude, latitude, maxDistance = 50) {
  return this.find({
    'location.coordinates': {
      $near: {
        $geometry: {
          type: 'Point',
          coordinates: [longitude, latitude]
        },
        $maxDistance: maxDistance * 1609.34 // Convert miles to meters
      }
    },
    status: 'active'
  });
};

module.exports = mongoose.model('User', userSchema);