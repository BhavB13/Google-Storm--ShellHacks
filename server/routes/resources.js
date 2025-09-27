const express = require('express');
const router = express.Router();
const Resource = require('../models/Resource');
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
    
    const query = {
      'location.coordinates': {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [parseFloat(lng), parseFloat(lat)]
          },
          $maxDistance: maxDistance * 1609.34 // Convert miles to meters
        }
      },
      status: 'active'
    };

    if (type && type !== 'all') {
      query.type = type;
    }

    if (emergency === 'true') {
      query.isEmergencyResource = true;
    }

    const resources = await Resource.find(query)
      .populate('submittedBy', 'profile.firstName profile.lastName profile.organization')
      .limit(50)
      .lean();

    // Add distance calculation and open status
    const resourcesWithDetails = resources.map(resource => {
      const distance = calculateDistance(
        parseFloat(lat), 
        parseFloat(lng), 
        resource.location.coordinates[1], 
        resource.location.coordinates[0]
      );

      return {
        ...resource,
        distance: Math.round(distance * 100) / 100, // Round to 2 decimal places
        distanceUnit: 'miles',
        isCurrentlyOpen: checkIfOpen(resource)
      };
    });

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

    const searchQuery = {
      $and: [
        { status: 'active' },
        {
          $or: [
            { name: { $regex: q, $options: 'i' } },
            { description: { $regex: q, $options: 'i' } },
            { services: { $in: [new RegExp(q, 'i')] } },
            { tags: { $in: [new RegExp(q, 'i')] } }
          ]
        }
      ]
    };

    if (type && type !== 'all') {
      searchQuery.$and.push({ type });
    }

    if (city) {
      searchQuery.$and.push({ 'location.city': { $regex: city, $options: 'i' } });
    }

    if (emergency === 'true') {
      searchQuery.$and.push({ isEmergencyResource: true });
    }

    let resources = await Resource.find(searchQuery)
      .populate('submittedBy', 'profile.firstName profile.lastName profile.organization')
      .limit(50)
      .lean();

    // If user location provided, sort by distance
    if (lat && lng) {
      resources = resources.map(resource => {
        const distance = calculateDistance(
          parseFloat(lat), 
          parseFloat(lng), 
          resource.location.coordinates[1], 
          resource.location.coordinates[0]
        );
        return { ...resource, distance };
      }).sort((a, b) => a.distance - b.distance);
    }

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
    const resource = await Resource.findById(req.params.id)
      .populate('submittedBy', 'profile.firstName profile.lastName profile.organization')
      .populate('reviews.user', 'profile.firstName profile.lastName');

    if (!resource) {
      return res.status(404).json({
        success: false,
        error: 'Resource not found'
      });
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

    const resourceData = {
      ...req.body,
      submittedBy: req.user.userId,
      status: req.user.role === 'admin' || req.user.canVerifyResources ? 'active' : 'pending_verification'
    };

    const resource = new Resource(resourceData);
    await resource.save();

    // Update user activity
    await User.findByIdAndUpdate(req.user.userId, {
      $inc: { 'activity.resourcesSubmitted': 1 }
    });

    // Emit real-time update
    req.app.get('io').emit('new-resource', {
      resource: resource.toObject(),
      location: resource.location.city
    });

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

    // Check permissions
    const canEdit = resource.submittedBy.toString() === req.user.userId ||
                   req.user.role === 'admin' ||
                   req.user.canVerifyResources;

    if (!canEdit) {
      return res.status(403).json({
        success: false,
        error: 'Not authorized to edit this resource'
      });
    }

    const updatedResource = await Resource.findByIdAndUpdate(
      req.params.id,
      { ...req.body, lastUpdated: new Date() },
      { new: true, runValidators: true }
    ).populate('submittedBy', 'profile.firstName profile.lastName profile.organization');

    res.json({
      success: true,
      data: updatedResource,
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
    const canDelete = resource.submittedBy.toString() === req.user.userId ||
                     req.user.role === 'admin';

    if (!canDelete) {
      return res.status(403).json({
        success: false,
        error: 'Not authorized to delete this resource'
      });
    }

    await Resource.findByIdAndDelete(req.params.id);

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

module.exports = router;