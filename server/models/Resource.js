const mongoose = require('mongoose');

const resourceSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxLength: 200
  },
  type: {
    type: String,
    required: true,
    enum: ['shelter', 'food_bank', 'clinic', 'volunteer', 'other']
  },
  location: {
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: true,
      index: '2dsphere' // For geospatial queries
    },
    address: {
      type: String,
      required: true,
      trim: true
    },
    city: {
      type: String,
      required: true,
      trim: true
    },
    state: {
      type: String,
      required: true,
      trim: true
    },
    zipCode: {
      type: String,
      required: true,
      trim: true
    },
    country: {
      type: String,
      default: 'US'
    }
  },
  contact: {
    phone: {
      type: String,
      trim: true
    },
    email: {
      type: String,
      trim: true,
      lowercase: true
    },
    website: {
      type: String,
      trim: true
    }
  },
  schedule: {
    hours: {
      monday: { open: String, close: String, closed: { type: Boolean, default: false } },
      tuesday: { open: String, close: String, closed: { type: Boolean, default: false } },
      wednesday: { open: String, close: String, closed: { type: Boolean, default: false } },
      thursday: { open: String, close: String, closed: { type: Boolean, default: false } },
      friday: { open: String, close: String, closed: { type: Boolean, default: false } },
      saturday: { open: String, close: String, closed: { type: Boolean, default: false } },
      sunday: { open: String, close: String, closed: { type: Boolean, default: false } }
    },
    timezone: {
      type: String,
      default: 'America/New_York'
    },
    is24Hours: {
      type: Boolean,
      default: false
    }
  },
  capacity: {
    type: Number,
    min: 0,
    default: 0
  },
  currentAvailability: {
    type: Number,
    min: 0,
    default: 0
  },
  services: [{
    type: String,
    trim: true
  }],
  languages: [{
    type: String,
    enum: ['en', 'es', 'fr', 'ht', 'other'],
    default: ['en']
  }],
  accessibility: [{
    type: String,
    enum: ['wheelchair', 'hearing_impaired', 'vision_impaired', 'other']
  }],
  requirements: [{
    type: String,
    trim: true
  }],
  description: {
    type: String,
    maxLength: 1000,
    trim: true
  },
  tags: [{
    type: String,
    trim: true,
    lowercase: true
  }],
  verifiedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  verifiedAt: {
    type: Date
  },
  submittedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  lastUpdated: {
    type: Date,
    default: Date.now
  },
  lastChecked: {
    type: Date,
    default: Date.now
  },
  isEmergencyResource: {
    type: Boolean,
    default: false
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'full', 'pending_verification'],
    default: 'pending_verification'
  },
  priority: {
    type: Number,
    min: 1,
    max: 10,
    default: 5
  },
  images: [{
    url: String,
    caption: String,
    uploadedAt: { type: Date, default: Date.now }
  }],
  reviews: [{
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    rating: { type: Number, min: 1, max: 5 },
    comment: { type: String, maxLength: 500 },
    createdAt: { type: Date, default: Date.now },
    helpful: { type: Number, default: 0 }
  }],
  averageRating: {
    type: Number,
    min: 0,
    max: 5,
    default: 0
  },
  totalReviews: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

// Indexes for better performance
resourceSchema.index({ 'location.coordinates': '2dsphere' });
resourceSchema.index({ type: 1, status: 1 });
resourceSchema.index({ isEmergencyResource: 1, status: 1 });
resourceSchema.index({ 'location.city': 1, type: 1 });
resourceSchema.index({ tags: 1 });
resourceSchema.index({ lastUpdated: -1 });

// Virtual for checking if resource is currently open
resourceSchema.virtual('isCurrentlyOpen').get(function() {
  if (this.schedule.is24Hours) return true;
  
  const now = new Date();
  const dayName = now.toLocaleDateString('en-US', { weekday: 'lowercase' });
  const currentTime = now.toLocaleTimeString('en-US', { 
    hour12: false, 
    hour: '2-digit', 
    minute: '2-digit' 
  });
  
  const todaySchedule = this.schedule.hours[dayName];
  if (!todaySchedule || todaySchedule.closed) return false;
  
  return currentTime >= todaySchedule.open && currentTime <= todaySchedule.close;
});

// Method to calculate distance from user location
resourceSchema.methods.calculateDistance = function(userLat, userLng) {
  const [resourceLng, resourceLat] = this.location.coordinates;
  const R = 3959; // Earth's radius in miles
  
  const dLat = (resourceLat - userLat) * Math.PI / 180;
  const dLng = (resourceLng - userLng) * Math.PI / 180;
  
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(userLat * Math.PI / 180) * Math.cos(resourceLat * Math.PI / 180) *
    Math.sin(dLng/2) * Math.sin(dLng/2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c; // Distance in miles
};

// Static method for nearby resources
resourceSchema.statics.findNearby = function(longitude, latitude, maxDistance = 10, type = null) {
  const query = {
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
  };
  
  if (type) {
    query.type = type;
  }
  
  return this.find(query);
};

module.exports = mongoose.model('Resource', resourceSchema);