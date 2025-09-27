const express = require('express');
const router = express.Router();
const Resource = require('../models/Resource');
const User = require('../models/User');
const { auth, adminOnly } = require('../middleware/auth');
const { body, query, validationResult } = require('express-validator');

// GET /api/emergency/status - Get emergency status for area
router.get('/status', [
  query('lat').isFloat({ min: -90, max: 90 }).withMessage('Invalid latitude'),
  query('lng').isFloat({ min: -180, max: 180 }).withMessage('Invalid longitude'),
  query('radius').optional().isInt({ min: 1, max: 100 }).withMessage('Radius must be between 1-100 miles')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { lat, lng, radius = 25 } = req.query;
    
    // Get emergency resources in the area
    const emergencyResources = await Resource.find({
      'location.coordinates': {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [parseFloat(lng), parseFloat(lat)]
          },
          $maxDistance: radius * 1609.34 // Convert miles to meters
        }
      },
      isEmergencyResource: true,
      status: 'active'
    }).lean();

    // Get resource availability statistics
    const stats = {
      totalShelters: 0,
      availableShelters: 0,
      totalFoodBanks: 0,
      openFoodBanks: 0,
      totalClinics: 0,
      openClinics: 0,
      lastUpdated: new Date()
    };

    emergencyResources.forEach(resource => {
      switch (resource.type) {
        case 'shelter':
          stats.totalShelters++;
          if (resource.currentAvailability > 0) stats.availableShelters++;
          break;
        case 'food_bank':
          stats.totalFoodBanks++;
          if (checkIfOpen(resource)) stats.openFoodBanks++;
          break;
        case 'clinic':
          stats.totalClinics++;
          if (checkIfOpen(resource)) stats.openClinics++;
          break;
      }
    });

    // Determine alert level
    const alertLevel = determineAlertLevel(stats);

    res.json({
      success: true,
      data: {
        alertLevel,
        stats,
        resources: emergencyResources,
        location: { lat: parseFloat(lat), lng: parseFloat(lng), radius },
        timestamp: new Date()
      }
    });

  } catch (error) {
    console.error('Emergency status error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get emergency status'
    });
  }
});

// GET /api/emergency/shelters - Get available emergency shelters
router.get('/shelters', [
  query('lat').isFloat({ min: -90, max: 90 }).withMessage('Invalid latitude'),
  query('lng').isFloat({ min: -180, max: 180 }).withMessage('Invalid longitude'),
  query('radius').optional().isInt({ min: 1, max: 50 }).withMessage('Radius must be between 1-50 miles')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { lat, lng, radius = 25 } = req.query;

    const shelters = await Resource.find({
      'location.coordinates': {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [parseFloat(lng), parseFloat(lat)]
          },
          $maxDistance: radius * 1609.34
        }
      },
      type: 'shelter',
      status: 'active'
    })
    .populate('submittedBy', 'profile.firstName profile.lastName profile.organization')
    .lean();

    // Add real-time information
    const sheltersWithInfo = shelters.map(shelter => ({
      ...shelter,
      distance: calculateDistance(
        parseFloat(lat), 
        parseFloat(lng), 
        shelter.location.coordinates[1], 
        shelter.location.coordinates[0]
      ),
      availability: {
        current: shelter.currentAvailability,
        capacity: shelter.capacity,
        percentage: shelter.capacity > 0 ? (shelter.currentAvailability / shelter.capacity) * 100 : 0,
        status: shelter.currentAvailability > 0 ? 'available' : 'full'
      },
      urgencyLevel: calculateUrgencyLevel(shelter)
    }));

    // Sort by urgency and availability
    sheltersWithInfo.sort((a, b) => {
      if (a.urgencyLevel !== b.urgencyLevel) {
        return b.urgencyLevel - a.urgencyLevel; // Higher urgency first
      }
      return a.distance - b.distance; // Then by distance
    });

    res.json({
      success: true,
      data: sheltersWithInfo,
      count: sheltersWithInfo.length,
      location: { lat: parseFloat(lat), lng: parseFloat(lng), radius }
    });

  } catch (error) {
    console.error('Emergency shelters error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get emergency shelters'
    });
  }
});

// POST /api/emergency/activate - Activate emergency mode for user
router.post('/activate', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    // Update user emergency activation count
    await User.findByIdAndUpdate(req.user.userId, {
      $inc: { 'activity.emergencyActivations': 1 }
    });

    // Get user's location for nearby emergency resources
    let nearbyResources = [];
    if (user.location && user.location.coordinates) {
      const [lng, lat] = user.location.coordinates;
      
      nearbyResources = await Resource.find({
        'location.coordinates': {
          $near: {
            $geometry: {
              type: 'Point',
              coordinates: [lng, lat]
            },
            $maxDistance: 40233.6 // 25 miles
          }
        },
        isEmergencyResource: true,
        status: 'active'
      }).limit(10).lean();
    }

    // Emit emergency activation to relevant users/services
    req.app.get('io').to('emergency-updates').emit('emergency-activated', {
      userId: user._id,
      location: user.location,
      timestamp: new Date()
    });

    res.json({
      success: true,
      data: {
        emergencyActivated: true,
        nearbyResources,
        emergencyContacts: user.preferences.emergencyContacts || [],
        instructions: {
          en: "Emergency mode activated. If in immediate danger, call 911. Nearby emergency resources are shown below.",
          es: "Modo de emergencia activado. Si estás en peligro inmediato, llama al 911. Los recursos de emergencia cercanos se muestran a continuación."
        }
      },
      message: 'Emergency mode activated successfully'
    });

  } catch (error) {
    console.error('Emergency activation error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to activate emergency mode'
    });
  }
});

// POST /api/emergency/alert - Send emergency alert (admin only)
router.post('/alert', auth, adminOnly, [
  body('message').trim().isLength({ min: 1, max: 500 }).withMessage('Message is required'),
  body('severity').isIn(['low', 'medium', 'high', 'critical']).withMessage('Invalid severity level'),
  body('location').optional().isObject().withMessage('Location must be an object'),
  body('radius').optional().isInt({ min: 1, max: 100 }).withMessage('Radius must be between 1-100 miles')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { message, severity, location, radius = 25, languages = ['en', 'es'] } = req.body;

    // Create alert object
    const alert = {
      id: Date.now().toString(),
      message,
      severity,
      location,
      radius,
      languages,
      timestamp: new Date(),
      sentBy: req.user.userId
    };

    // Broadcast to all connected users in emergency mode
    req.app.get('io').to('emergency-updates').emit('emergency-alert', alert);

    // TODO: Send push notifications, SMS, etc. based on user preferences
    
    res.json({
      success: true,
      data: alert,
      message: 'Emergency alert sent successfully'
    });

  } catch (error) {
    console.error('Emergency alert error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to send emergency alert'
    });
  }
});

// GET /api/emergency/routes - Get safe routes to emergency resources
router.get('/routes', [
  query('from_lat').isFloat({ min: -90, max: 90 }).withMessage('Invalid from latitude'),
  query('from_lng').isFloat({ min: -180, max: 180 }).withMessage('Invalid from longitude'),
  query('to_lat').isFloat({ min: -90, max: 90 }).withMessage('Invalid to latitude'),
  query('to_lng').isFloat({ min: -180, max: 180 }).withMessage('Invalid to longitude')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { from_lat, from_lng, to_lat, to_lng } = req.query;

    // This would integrate with Google Directions API
    // For MVP, return basic route information
    const routeInfo = {
      origin: { lat: parseFloat(from_lat), lng: parseFloat(from_lng) },
      destination: { lat: parseFloat(to_lat), lng: parseFloat(to_lng) },
      distance: calculateDistance(
        parseFloat(from_lat), 
        parseFloat(from_lng), 
        parseFloat(to_lat), 
        parseFloat(to_lng)
      ),
      estimatedTime: null, // Would be calculated by Google Directions API
      safetyWarnings: [],
      alternativeRoutes: []
    };

    res.json({
      success: true,
      data: routeInfo,
      note: 'Route calculation requires Google Directions API integration'
    });

  } catch (error) {
    console.error('Emergency routes error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get emergency routes'
    });
  }
});

// Helper functions
function checkIfOpen(resource) {
  if (resource.schedule.is24Hours) return true;
  
  const now = new Date();
  const dayName = now.toLocaleDateString('en-US', { weekday: 'lowercase' });
  const currentTime = now.toLocaleTimeString('en-US', { 
    hour12: false, 
    hour: '2-digit', 
    minute: '2-digit' 
  });
  
  const todaySchedule = resource.schedule.hours[dayName];
  if (!todaySchedule || todaySchedule.closed) return false;
  
  return currentTime >= todaySchedule.open && currentTime <= todaySchedule.close;
}

function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 3959; // Earth's radius in miles
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon/2) * Math.sin(dLon/2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

function determineAlertLevel(stats) {
  // Simple algorithm to determine emergency alert level
  const shelterCapacity = stats.totalShelters > 0 ? stats.availableShelters / stats.totalShelters : 0;
  const serviceAvailability = (stats.openFoodBanks + stats.openClinics) / 
    Math.max(stats.totalFoodBanks + stats.totalClinics, 1);

  if (shelterCapacity < 0.2 || serviceAvailability < 0.3) {
    return 'critical';
  } else if (shelterCapacity < 0.5 || serviceAvailability < 0.6) {
    return 'high';
  } else if (shelterCapacity < 0.8 || serviceAvailability < 0.8) {
    return 'medium';
  } else {
    return 'low';
  }
}

function calculateUrgencyLevel(shelter) {
  let urgency = 5; // Base urgency
  
  // Higher urgency for shelters with more availability
  if (shelter.currentAvailability > 0) urgency += 3;
  if (shelter.currentAvailability > 10) urgency += 2;
  
  // Higher urgency for 24-hour facilities
  if (shelter.schedule.is24Hours) urgency += 2;
  
  // Higher urgency for verified resources
  if (shelter.verifiedAt) urgency += 1;
  
  return Math.min(urgency, 10);
}

module.exports = router;