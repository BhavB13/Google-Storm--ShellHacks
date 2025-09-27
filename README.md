# Google Storm - AI-Powered Community Help Platform 🌪️

[![Hackathon](https://img.shields.io/badge/ShellHacks-2025-blue.svg)](https://shellhacks.net/)
[![Google APIs](https://img.shields.io/badge/Google-Maps%20%2B%20Gemini-red.svg)](https://developers.google.com/)
[![Social Good](https://img.shields.io/badge/Impact-Social%20Good-green.svg)](https://google.org/)

> **Your AI-powered navigator for community resources during emergencies and everyday challenges.**

Google Storm combines Gemini AI and Google Maps Platform to guide communities through disasters and everyday challenges. Inspired by Miami's vulnerability to hurricanes, it acts like Google's version of a community resource navigator — helping people quickly find shelters, food banks, free clinics, and volunteer opportunities.

## 🏆 Hackathon Features

### Core MVP Features
- 🧠 **Gemini AI Chatbot** → Conversational help in English/Spanish
- 🗺️ **Google Maps Integration** → Real-time map of community resources
- 🚨 **Emergency Mode** → Quick access to shelters & safe routes
- 🤝 **Community Contributions** → NGOs can add/update resources with AI moderation
- 📱 **Mobile-First Design** → Responsive interface for all devices

### Google Product Integration
- ✅ **Gemini API** - AI-powered multilingual chatbot
- ✅ **Google Maps Platform** - Real-time mapping and routing
- ✅ **Google.org Mission** - Advancing social good through AI

## 🚀 Quick Start (5 minutes)

### Prerequisites
- Node.js 18+
- MongoDB (local or Atlas)
- Google Cloud Platform account

### Automatic Setup
```bash
# Clone and setup everything
chmod +x setup.sh
./setup.sh
```

### Manual Setup
```bash
# Install dependencies
npm install
cd client && npm install && cd ..
cd server && npm install && cd ..

# Setup environment variables
cp .env.example .env
# Add your API keys to .env

# Start development servers
npm run dev
```

## 🔑 Required API Keys

1. **Google Maps API Key**
   - Go to [Google Cloud Console](https://console.cloud.google.com/)
   - Enable Maps JavaScript API, Places API, Directions API
   - Create API key and add to `.env`

2. **Gemini AI API Key**
   - Visit [Google AI Studio](https://makersuite.google.com/)
   - Create API key for Gemini Pro
   - Add to `.env`

## 🎯 Perfect for ShellHacks Judging

This project demonstrates all hackathon requirements:

### ✅ Design Excellence
- Modern, mobile-first UI with emergency-optimized UX
- Clear visual hierarchy and accessibility features
- Responsive design that works on all devices

### ✅ Technical Innovation  
- **Working MVP** with full functionality
- **Gemini AI integration** for natural language processing
- **Google Maps Platform** for real-time resource mapping
- Real-time updates and offline capabilities

### ✅ Social Good Impact
- Addresses Miami's hurricane vulnerability
- Supports underserved communities with multilingual support
- Connects people with vital resources during crises
- Aligns with Google.org's mission to advance society through AI

### ✅ Google Product Usage
- **Primary**: Gemini API for conversational AI
- **Primary**: Google Maps Platform for location services
- **Bonus**: Follows Google's Material Design principles

## 🌪️ Live Demo Features

When you run the app, you'll see:
1. **Interactive Map** showing Miami-area resources
2. **AI Chatbot** responding in English/Spanish
3. **Emergency Mode** with priority resource display
4. **Real-time Search** for nearby help
5. **Mobile-optimized** interface

## 🏗️ Technical Architecture

- **Frontend**: Next.js 14 + TypeScript + Tailwind CSS
- **Backend**: Node.js + Express + Firebase Firestore
- **AI**: Google Gemini Pro API
- **Maps**: Google Maps Platform APIs
- **Database**: Firebase Firestore (migrated from MongoDB)
- **Real-time**: WebSocket for live updates

### 🔥 Firebase Integration

The app has been **migrated from MongoDB to Firebase Firestore** for:
- **Easier Setup**: No database server installation required
- **Real-time Updates**: Built-in real-time synchronization
- **Better Scalability**: Google Cloud infrastructure
- **Demo Mode**: Works without Firebase credentials for development

**Firebase Setup (Optional for Demo)**:
1. Create a Firebase project at [Firebase Console](https://console.firebase.google.com/)
2. Download service account key as `server/serviceAccountKey.json`
3. The app automatically falls back to demo mode if Firebase is unavailable

Start the demo with: `npm run dev`
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000

---

**Built for ShellHacks 2025** | **Powered by Google APIs** | **Making Communities Stronger** 🌪️Google-Storm---ShellHack-s-Challenge
Google Storm is an AI-powered disaster relief platform that combines Gemini AI and Google Maps to act as a “Waze for Community Help.” Users can find shelters, food banks, and clinics via chatbot and maps, with multilingual support, emergency mode, and community updates for real-time accuracy.
