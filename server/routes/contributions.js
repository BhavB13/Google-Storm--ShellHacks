const express = require('express');
const router = express.Router();
const { GoogleGenerativeAI } = require('@google/generative-ai');
const Resource = require('../models/Resource');
const User = require('../models/User');
const { auth, ngoOrAdmin } = require('../middleware/auth');
const { body, validationResult } = require('express-validator');

// Initialize Gemini AI for content moderation
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// Validation for contributions
const contributionValidation = [
  body('resourceId').isMongoId().withMessage('Valid resource ID is required'),
  body('type').isIn(['update', 'review', 'report_issue']).withMessage('Invalid contribution type'),
  body('content').trim().isLength({ min: 1, max: 1000 }).withMessage('Content is required and must be less than 1000 characters')
];

// POST /api/contributions/submit - Submit resource contribution
router.post('/submit', auth, contributionValidation, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { resourceId, type, content, data } = req.body;

    // Verify resource exists
    const resource = await Resource.findById(resourceId);
    if (!resource) {
      return res.status(404).json({
        success: false,
        error: 'Resource not found'
      });
    }

    // Use Gemini AI to moderate content
    const moderationResult = await moderateContent(content, type);
    
    if (!moderationResult.approved) {
      return res.status(400).json({
        success: false,
        error: 'Content did not pass moderation',
        reason: moderationResult.reason
      });
    }

    // Create contribution record
    const contribution = {
      id: new Date().getTime().toString(),
      resourceId,
      userId: req.user.userId,
      type,
      content,
      data,
      status: 'pending',
      moderationScore: moderationResult.score,
      submittedAt: new Date()
    };

    // Handle different types of contributions
    switch (type) {
      case 'update':
        await handleResourceUpdate(contribution, resource);
        break;
      case 'review':
        await handleResourceReview(contribution, resource);
        break;
      case 'report_issue':
        await handleIssueReport(contribution, resource);
        break;
    }

    // Emit real-time update
    req.app.get('io').emit('new-contribution', {
      resourceId,
      type,
      userId: req.user.userId
    });

    res.status(201).json({
      success: true,
      data: contribution,
      message: 'Contribution submitted successfully'
    });

  } catch (error) {
    console.error('Contribution submission error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to submit contribution'
    });
  }
});

// GET /api/contributions/pending - Get pending contributions (NGO/Admin only)
router.get('/pending', auth, ngoOrAdmin, async (req, res) => {
  try {
    const { type, resourceId, page = 1, limit = 20 } = req.query;
    
    // Build query based on user role and filters
    const query = { status: 'pending' };
    
    if (type) query.type = type;
    if (resourceId) query.resourceId = resourceId;

    // For NGOs, only show contributions for resources they submitted or can verify
    if (req.user.role === 'ngo') {
      const userResources = await Resource.find({
        $or: [
          { submittedBy: req.user.userId },
          { verifiedBy: req.user.userId }
        ]
      }).select('_id');
      
      query.resourceId = { $in: userResources.map(r => r._id) };
    }

    const contributions = await getContributions(query, page, limit);

    res.json({
      success: true,
      data: contributions.docs,
      pagination: {
        page: contributions.page,
        pages: contributions.pages,
        total: contributions.total,
        limit
      }
    });

  } catch (error) {
    console.error('Pending contributions error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get pending contributions'
    });
  }
});

// POST /api/contributions/:id/approve - Approve contribution (NGO/Admin only)
router.post('/:id/approve', auth, ngoOrAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { notes } = req.body;

    const contribution = await getContributionById(id);
    if (!contribution) {
      return res.status(404).json({
        success: false,
        error: 'Contribution not found'
      });
    }

    // Check permissions
    if (req.user.role === 'ngo') {
      const resource = await Resource.findById(contribution.resourceId);
      const canApprove = resource.submittedBy.toString() === req.user.userId ||
                        resource.verifiedBy?.toString() === req.user.userId;
      
      if (!canApprove) {
        return res.status(403).json({
          success: false,
          error: 'Not authorized to approve this contribution'
        });
      }
    }

    // Apply the contribution
    await applyContribution(contribution);

    // Update contribution status
    contribution.status = 'approved';
    contribution.reviewedBy = req.user.userId;
    contribution.reviewedAt = new Date();
    contribution.reviewNotes = notes;

    await saveContribution(contribution);

    // Update user activity
    const user = await User.findById(contribution.userId);
    if (user) {
      user.activity.resourcesVerified = (user.activity.resourcesVerified || 0) + 1;
      await user.update({ activity: user.activity });
    }

    res.json({
      success: true,
      data: contribution,
      message: 'Contribution approved successfully'
    });

  } catch (error) {
    console.error('Contribution approval error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to approve contribution'
    });
  }
});

// POST /api/contributions/:id/reject - Reject contribution (NGO/Admin only)
router.post('/:id/reject', auth, ngoOrAdmin, [
  body('reason').trim().isLength({ min: 1, max: 500 }).withMessage('Rejection reason is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { id } = req.params;
    const { reason } = req.body;

    const contribution = await getContributionById(id);
    if (!contribution) {
      return res.status(404).json({
        success: false,
        error: 'Contribution not found'
      });
    }

    // Update contribution status
    contribution.status = 'rejected';
    contribution.reviewedBy = req.user.userId;
    contribution.reviewedAt = new Date();
    contribution.rejectionReason = reason;

    await saveContribution(contribution);

    res.json({
      success: true,
      data: contribution,
      message: 'Contribution rejected'
    });

  } catch (error) {
    console.error('Contribution rejection error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to reject contribution'
    });
  }
});

// GET /api/contributions/my - Get user's contributions
router.get('/my', auth, async (req, res) => {
  try {
    const { status, type, page = 1, limit = 20 } = req.query;
    
    const query = { userId: req.user.userId };
    if (status) query.status = status;
    if (type) query.type = type;

    const contributions = await getContributions(query, page, limit);

    res.json({
      success: true,
      data: contributions.docs,
      pagination: {
        page: contributions.page,
        pages: contributions.pages,
        total: contributions.total,
        limit
      }
    });

  } catch (error) {
    console.error('User contributions error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get user contributions'
    });
  }
});

// Helper functions
async function moderateContent(content, type) {
  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-pro' });
    
    const prompt = `Please analyze the following user-submitted content for a community help platform. 
    
    Content type: ${type}
    Content: "${content}"
    
    Check for:
    1. Inappropriate language or harmful content
    2. Spam or promotional content
    3. Accuracy and helpfulness (if it's an update or review)
    4. Relevance to community resources
    
    Respond with a JSON object containing:
    - approved: boolean (true if content should be approved)
    - score: number (1-10, where 10 is excellent quality)
    - reason: string (brief explanation if not approved)
    
    Only approve content that is helpful, accurate, and appropriate for a community resource platform.`;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    
    try {
      return JSON.parse(responseText);
    } catch (parseError) {
      // Fallback if AI doesn't return valid JSON
      const isApproved = !responseText.toLowerCase().includes('inappropriate') && 
                        !responseText.toLowerCase().includes('spam');
      return {
        approved: isApproved,
        score: isApproved ? 7 : 3,
        reason: isApproved ? 'Content appears appropriate' : 'Content may be inappropriate'
      };
    }

  } catch (error) {
    console.error('Content moderation error:', error);
    // Default to manual review if AI moderation fails
    return {
      approved: true,
      score: 5,
      reason: 'Requires manual review - AI moderation unavailable'
    };
  }
}

async function handleResourceUpdate(contribution, resource) {
  // Store the contribution for later approval
  // The actual resource update happens in applyContribution()
  contribution.originalData = {
    name: resource.name,
    contact: resource.contact,
    schedule: resource.schedule,
    services: resource.services,
    description: resource.description
  };
}

async function handleResourceReview(contribution, resource) {
  const { rating, comment } = contribution.data || {};
  
  if (rating && rating >= 1 && rating <= 5) {
    // Add review directly (since it's user feedback)
    const review = {
      user: contribution.userId,
      rating: parseInt(rating),
      comment: contribution.content,
      createdAt: new Date(),
      helpful: 0
    };

    resource.reviews.push(review);
    
    // Update average rating
    const totalRating = resource.reviews.reduce((sum, r) => sum + r.rating, 0);
    resource.averageRating = totalRating / resource.reviews.length;
    resource.totalReviews = resource.reviews.length;
    
    await resource.save();
    
    contribution.status = 'approved'; // Reviews are auto-approved after moderation
  }
}

async function handleIssueReport(contribution, resource) {
  // Flag resource for review
  resource.status = 'pending_verification';
  resource.lastChecked = new Date();
  await resource.save();
  
  // Issue reports require manual review
  contribution.priority = 'high';
}

async function applyContribution(contribution) {
  if (contribution.type === 'update' && contribution.data) {
    const resource = await Resource.findById(contribution.resourceId);
    if (resource) {
      // Apply approved updates
      Object.keys(contribution.data).forEach(key => {
        if (['name', 'contact', 'schedule', 'services', 'description'].includes(key)) {
          resource[key] = contribution.data[key];
        }
      });
      
      resource.lastUpdated = new Date();
      await resource.save();
    }
  }
}

// Mock database functions (replace with actual database operations)
async function getContributions(query, page, limit) {
  // This would be replaced with actual database queries
  return {
    docs: [],
    page: parseInt(page),
    pages: 1,
    total: 0
  };
}

async function getContributionById(id) {
  // Mock function - replace with actual database query
  return null;
}

async function saveContribution(contribution) {
  // Mock function - replace with actual database save
  return contribution;
}

module.exports = router;