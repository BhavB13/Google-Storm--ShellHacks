const express = require('express');
const router = express.Router();
const { GoogleGenerativeAI } = require('@google/generative-ai');
const Resource = require('../models/Resource');
const User = require('../models/User');
const { auth } = require('../middleware/auth');
const { body, validationResult } = require('express-validator');

// Initialize Gemini AI
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// Chat validation
const chatValidation = [
  body('message').trim().isLength({ min: 1, max: 1000 }).withMessage('Message is required and must be less than 1000 characters'),
  body('language').optional().isIn(['en', 'es']).withMessage('Language must be en or es'),
  body('location').optional().isObject().withMessage('Location must be an object'),
  body('emergency').optional().isBoolean().withMessage('Emergency must be a boolean')
];

// POST /api/chat/message - Send message to AI chatbot
router.post('/message', chatValidation, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { message, language = 'en', location, emergency = false } = req.body;
    const userToken = req.header('Authorization')?.replace('Bearer ', '');
    let user = null;

    // Get user info if authenticated
    if (userToken) {
      try {
        const jwt = require('jsonwebtoken');
        const decoded = jwt.verify(userToken, process.env.JWT_SECRET);
        user = await User.findById(decoded.userId);
      } catch (error) {
        // Continue without user context if token is invalid
      }
    }

    // Build context for AI
    let context = await buildChatContext(message, location, emergency, language, user);
    
    // Generate AI response
    const model = genAI.getGenerativeModel({ model: 'gemini-pro' });
    const result = await model.generateContent(context);
    const aiResponse = result.response.text();

    // Update user activity if authenticated
    if (user) {
      user.activity.chatSessions = (user.activity.chatSessions || 0) + 1;
      await user.update({ activity: user.activity });
    }

    // Parse AI response to extract resource recommendations
    const recommendations = await extractResourceRecommendations(aiResponse, location);

    res.json({
      success: true,
      data: {
        response: aiResponse,
        language,
        timestamp: new Date(),
        recommendations,
        emergency,
        context: {
          hasLocation: !!location,
          userAuthenticated: !!user
        }
      }
    });

  } catch (error) {
    console.error('Chat error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to process chat message',
      fallback: getFallbackResponse(req.body.language || 'en', req.body.emergency)
    });
  }
});

// POST /api/chat/quick-help - Quick predefined responses
router.post('/quick-help', [
  body('type').isIn(['shelter', 'food', 'medical', 'emergency']).withMessage('Invalid help type'),
  body('location').optional().isObject().withMessage('Location must be an object'),
  body('language').optional().isIn(['en', 'es']).withMessage('Language must be en or es')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { type, location, language = 'en' } = req.body;
    
    let resources = [];
    let message = '';

    // Get relevant resources based on type
    if (location && location.coordinates) {
      const [lng, lat] = location.coordinates;
      const resourceType = getResourceTypeFromHelpType(type);
      
      resources = await Resource.findNearby(lng, lat, 25, resourceType)
        .limit(5)
        .lean();
    }

    // Generate appropriate message
    message = generateQuickHelpResponse(type, language, resources.length);

    res.json({
      success: true,
      data: {
        response: message,
        resources,
        type,
        language,
        timestamp: new Date()
      }
    });

  } catch (error) {
    console.error('Quick help error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get quick help'
    });
  }
});

// GET /api/chat/emergency-info - Get emergency information
router.get('/emergency-info', async (req, res) => {
  try {
    const { lat, lng, language = 'en' } = req.query;

    let nearbyResources = [];
    if (lat && lng) {
      nearbyResources = await Resource.find({
        'location.coordinates': {
          $near: {
            $geometry: {
              type: 'Point',
              coordinates: [parseFloat(lng), parseFloat(lat)]
            },
            $maxDistance: 40233.6 // 25 miles in meters
          }
        },
        isEmergencyResource: true,
        status: 'active'
      }).limit(10).lean();
    }

    const emergencyInfo = {
      en: {
        title: "Emergency Resources",
        description: "Find immediate help during emergencies",
        tips: [
          "Call 911 for immediate medical emergencies",
          "Text 90999 to donate $10 to Red Cross disaster relief",
          "Listen to local radio for emergency updates",
          "Have an emergency kit ready with water, food, and medications"
        ]
      },
      es: {
        title: "Recursos de Emergencia",
        description: "Encuentra ayuda inmediata durante emergencias",
        tips: [
          "Llama al 911 para emergencias médicas inmediatas",
          "Envía un mensaje de texto al 90999 para donar $10 a la Cruz Roja",
          "Escucha la radio local para actualizaciones de emergencia",
          "Ten un kit de emergencia con agua, comida y medicamentos"
        ]
      }
    };

    res.json({
      success: true,
      data: {
        info: emergencyInfo[language],
        resources: nearbyResources,
        emergencyNumbers: {
          general: "911",
          poison: "1-800-222-1222",
          redCross: "1-800-RED-CROSS"
        }
      }
    });

  } catch (error) {
    console.error('Emergency info error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get emergency information'
    });
  }
});

// Helper functions
async function buildChatContext(message, location, emergency, language, user) {
  let context = `You are a helpful AI assistant for Google Storm, a community help platform. Your job is to help people find resources like shelters, food banks, clinics, and volunteer opportunities.

Language: Respond in ${language === 'es' ? 'Spanish' : 'English'}.
${emergency ? 'EMERGENCY MODE: This is an emergency situation. Prioritize immediate help and safety.' : ''}

User message: "${message}"

Guidelines:
- Be helpful, compassionate, and direct
- Provide specific, actionable information
- If location is provided, mention you can help find nearby resources
- For emergencies, prioritize immediate safety
- Keep responses concise but informative
- If you don't have specific information, direct them to call 911 for emergencies or suggest they use the app's search feature

`;

  // Add location context
  if (location && location.coordinates) {
    const [lng, lat] = location.coordinates;
    
    // Get nearby resources to inform the AI
    const nearbyResources = await Resource.find({
      'location.coordinates': {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [lng, lat]
          },
          $maxDistance: 16093.4 // 10 miles in meters
        }
      },
      status: 'active'
    }).limit(5).lean();

    if (nearbyResources.length > 0) {
      context += `\nNearby resources available:\n`;
      nearbyResources.forEach((resource, index) => {
        context += `${index + 1}. ${resource.name} (${resource.type}) - ${resource.location.address}\n`;
      });
    }
  }

  // Add user context
  if (user) {
    context += `\nUser info: ${user.profile.firstName}, preferred language: ${user.profile.preferredLanguage || 'en'}`;
  }

  return context;
}

async function extractResourceRecommendations(aiResponse, location) {
  if (!location || !location.coordinates) return [];

  const [lng, lat] = location.coordinates;
  
  // Simple keyword matching to determine what type of resources to recommend
  const keywords = {
    shelter: ['shelter', 'housing', 'lugar', 'refugio'],
    food_bank: ['food', 'meal', 'hungry', 'comida', 'alimento'],
    clinic: ['medical', 'doctor', 'health', 'médico', 'salud'],
    volunteer: ['volunteer', 'help', 'voluntario', 'ayuda']
  };

  let recommendedTypes = [];
  const responseLower = aiResponse.toLowerCase();

  Object.keys(keywords).forEach(type => {
    keywords[type].forEach(keyword => {
      if (responseLower.includes(keyword)) {
        recommendedTypes.push(type);
      }
    });
  });

  if (recommendedTypes.length === 0) return [];

  // Get resources for the most relevant type
  const primaryType = recommendedTypes[0];
  const resources = await Resource.findNearby(lng, lat, 15, primaryType)
    .limit(3)
    .lean();

  return resources;
}

function getResourceTypeFromHelpType(helpType) {
  const mapping = {
    shelter: 'shelter',
    food: 'food_bank',
    medical: 'clinic',
    emergency: null // Return all types for emergency
  };
  return mapping[helpType];
}

function generateQuickHelpResponse(type, language, resourceCount) {
  const responses = {
    en: {
      shelter: `I found ${resourceCount} shelter${resourceCount !== 1 ? 's' : ''} near you. These locations provide safe housing and emergency accommodation.`,
      food: `There are ${resourceCount} food resource${resourceCount !== 1 ? 's' : ''} available nearby. These include food banks, soup kitchens, and meal programs.`,
      medical: `I located ${resourceCount} medical resource${resourceCount !== 1 ? 's' : ''} in your area. These include clinics, hospitals, and health centers.`,
      emergency: `Emergency resources are available. For immediate danger, call 911. I've found ${resourceCount} emergency resource${resourceCount !== 1 ? 's' : ''} nearby.`
    },
    es: {
      shelter: `Encontré ${resourceCount} refugio${resourceCount !== 1 ? 's' : ''} cerca de ti. Estos lugares proporcionan vivienda segura y alojamiento de emergencia.`,
      food: `Hay ${resourceCount} recurso${resourceCount !== 1 ? 's' : ''} de comida disponibles cerca. Estos incluyen bancos de alimentos, comedores y programas de comidas.`,
      medical: `Localicé ${resourceCount} recurso${resourceCount !== 1 ? 's' : ''} médico${resourceCount !== 1 ? 's' : ''} en tu área. Estos incluyen clínicas, hospitales y centros de salud.`,
      emergency: `Los recursos de emergencia están disponibles. Para peligro inmediato, llama al 911. Encontré ${resourceCount} recurso${resourceCount !== 1 ? 's' : ''} de emergencia cerca.`
    }
  };

  return responses[language][type] || responses['en'][type];
}

function getFallbackResponse(language, emergency) {
  const fallbacks = {
    en: {
      normal: "I'm here to help you find community resources. Please try again or contact support if the issue persists.",
      emergency: "If this is an emergency, please call 911 immediately. For non-emergency help, try refreshing and asking again."
    },
    es: {
      normal: "Estoy aquí para ayudarte a encontrar recursos comunitarios. Por favor intenta de nuevo o contacta soporte si el problema persiste.",
      emergency: "Si esto es una emergencia, llama al 911 inmediatamente. Para ayuda no urgente, intenta actualizar y preguntar de nuevo."
    }
  };

  return emergency ? fallbacks[language].emergency : fallbacks[language].normal;
}

module.exports = router;