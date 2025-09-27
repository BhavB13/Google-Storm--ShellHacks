const express = require('express');
const router = express.Router();
const Resource = require('../models/Resource');
const User = require('../models/User');
const { auth, ngoOrAdmin } = require('../middleware/auth');
const { body, query, validationResult } = require('express-validator');

// Validation middleware
const validateLocation = [
  query('lat').isFloat({ min: -90, max: 90 }).withMessage('Invalid latitude'),
  query('lng').isFloat({ min: -180, max: 180 }).withMessage('Invalid longitude')
];

const validateResource = [
  body('name').trim().isLength({ min: 1, max: 200 }).withMessage('Name is required and must be less than 200 characters'),
  body('type').isIn(['shelter', 'food_bank', 'clinic', 'volunteer', 'other']).withMessage('Invalid resource type'),
  body('location.address').trim().isLength({ min: 1 }).withMessage('Address is required'),
  body('location.city').trim().isLength({ min: 1 }).withMessage('City is required'),
  body('location.state').trim().isLength({ min: 2, max: 2 }).withMessage('State must be 2 characters'),
  body('location.zipCode').trim().isLength({ min: 5, max: 10 }).withMessage('Invalid zip code'),
  body('location.coordinates').isArray({ min: 2, max: 2 }).withMessage('Coordinates must be [longitude, latitude]')
];

// GET /api/resources/nearby - Find resources near user location
router.get('/nearby', validateLocation, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { lat, lng, type, maxDistance = 10, emergency = false } = req.query;
    
    // Use Firebase Resource.findNearby method
    const latitude = parseFloat(lat);
    const longitude = parseFloat(lng);
    const maxDistanceMiles = parseFloat(maxDistance);
    
    let resources = await Resource.findNearby(latitude, longitude, maxDistanceMiles, type);
    
    // Filter by emergency if specified
    if (emergency === 'true') {
      resources = resources.filter(resource => resource.isEmergencyResource === true);
    }

    // Add additional details
    const resourcesWithDetails = resources.map(resource => ({
      ...resource,
      distanceUnit: 'miles',
      isCurrentlyOpen: checkIfOpen(resource)
    }));

    res.json({
      success: true,
      data: resourcesWithDetails,
      count: resourcesWithDetails.length,
      query: { lat, lng, type, maxDistance, emergency }
    });

  } catch (error) {
    console.error('Error finding nearby resources:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to find nearby resources'
    });
  }
});

// GET /api/resources/search - Search resources by text
router.get('/search', async (req, res) => {
  try {
    const { q, type, city, emergency, lat, lng } = req.query;
    
    if (!q || q.trim().length < 2) {
      return res.status(400).json({
        success: false,
        error: 'Search query must be at least 2 characters'
      });
    }

    // For Firebase, we'll get all active resources and filter in JavaScript
    let resources = await Resource.findAll({ status: 'active' });
    
    // Filter by search query (case-insensitive text search)
    const searchTerm = q.toLowerCase();
    resources = resources.filter(resource => {
      const searchableText = [
        resource.name,
        resource.description,
        ...(resource.amenities || []),
        ...(resource.languages || [])
      ].join(' ').toLowerCase();
      
      return searchableText.includes(searchTerm);
    });

    // Apply additional filters
    if (type && type !== 'all') {
      resources = resources.filter(resource => resource.type === type);
    }

    if (city) {
      resources = resources.filter(resource => 
        resource.location && resource.location.city && 
        resource.location.city.toLowerCase().includes(city.toLowerCase())
      );
    }

    if (emergency === 'true') {
      resources = resources.filter(resource => resource.isEmergencyResource === true);
    }

    // If user location provided, add distance and sort
    if (lat && lng) {
      resources = resources.map(resource => {
        const distance = resource.distanceFrom(parseFloat(lat), parseFloat(lng));
        return { ...resource, distance };
      }).sort((a, b) => a.distance - b.distance);
    }

    // Limit results
    resources = resources.slice(0, 50);

    res.json({
      success: true,
      data: resources,
      count: resources.length,
      query: { q, type, city, emergency }
    });

  } catch (error) {
    console.error('Error searching resources:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to search resources'
    });
  }
});

// GET /api/resources/:id - Get specific resource
router.get('/:id', async (req, res) => {
  try {
    const resource = await Resource.findById(req.params.id);

    if (!resource) {
      return res.status(404).json({
        success: false,
        error: 'Resource not found'
      });
    }

    // Optionally populate user info if needed
    if (resource.addedBy) {
      try {
        const user = await User.findById(resource.addedBy);
        if (user) {
          resource.submittedBy = {
            firstName: user.profile?.firstName,
            lastName: user.profile?.lastName,
            organization: user.profile?.organization?.name
          };
        }
      } catch (userError) {
        console.log('Could not populate user info:', userError.message);
      }
    }

    res.json({
      success: true,
      data: resource
    });

  } catch (error) {
    console.error('Error fetching resource:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch resource'
    });
  }
});

// POST /api/resources - Create new resource (authenticated users only)
router.post('/', auth, validateResource, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    // Get user to check permissions
    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    const resourceData = {
      ...req.body,
      addedBy: req.user.userId,
      status: req.user.role === 'admin' || user.canVerifyResources() ? 'active' : 'pending_verification'
    };

    const resource = new Resource(resourceData);
    await resource.save();

    // Update user activity
    user.activity.resourcesSubmitted = (user.activity.resourcesSubmitted || 0) + 1;
    await user.update({ activity: user.activity });

    // Emit real-time update
    if (req.app.get('io')) {
      req.app.get('io').emit('new-resource', {
        resource: resource,
        location: resource.location?.city
      });
    }

    res.status(201).json({
      success: true,
      data: resource,
      message: 'Resource submitted successfully'
    });

  } catch (error) {
    console.error('Error creating resource:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create resource'
    });
  }
});

// PUT /api/resources/:id - Update resource (owner, NGO, or admin)
router.put('/:id', auth, validateResource, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const resource = await Resource.findById(req.params.id);
    if (!resource) {
      return res.status(404).json({
        success: false,
        error: 'Resource not found'
      });
    }

    // Get user to check permissions
    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    // Check permissions
    const canEdit = resource.addedBy === req.user.userId ||
                   req.user.role === 'admin' ||
                   user.canVerifyResources();

    if (!canEdit) {
      return res.status(403).json({
        success: false,
        error: 'Not authorized to edit this resource'
      });
    }

    const updates = { ...req.body, lastVerified: new Date() };
    const updatedResource = await resource.update(updates);

    res.json({
      success: true,
      data: resource,
      message: 'Resource updated successfully'
    });

  } catch (error) {
    console.error('Error updating resource:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update resource'
    });
  }
});

// DELETE /api/resources/:id - Delete resource (owner, admin only)
router.delete('/:id', auth, async (req, res) => {
  try {
    const resource = await Resource.findById(req.params.id);
    if (!resource) {
      return res.status(404).json({
        success: false,
        error: 'Resource not found'
      });
    }

    // Check permissions
    const canDelete = resource.addedBy === req.user.userId ||
                     req.user.role === 'admin';

    if (!canDelete) {
      return res.status(403).json({
        success: false,
        error: 'Not authorized to delete this resource'
      });
    }

    await resource.delete();

    res.json({
      success: true,
      message: 'Resource deleted successfully'
    });

  } catch (error) {
    console.error('Error deleting resource:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete resource'
    });
  }
});

// Helper functions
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

function checkIfOpen(resource) {
  if (!resource.schedule) return true; // Assume open if no schedule
  if (resource.schedule.is24Hours) return true;
  
  const now = new Date();
  const dayName = now.toLocaleDateString('en-US', { weekday: 'lowercase' });
  const currentTime = now.toLocaleTimeString('en-US', { 
    hour12: false, 
    hour: '2-digit', 
    minute: '2-digit' 
  });
  
  const todaySchedule = resource.schedule.hours && resource.schedule.hours[dayName];
  if (!todaySchedule || todaySchedule.closed) return false;
  
  return currentTime >= todaySchedule.open && currentTime <= todaySchedule.close;
}

module.exports = router;