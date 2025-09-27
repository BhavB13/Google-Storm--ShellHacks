#!/bin/bash

# Google Storm - Quick Setup Script for Hackathon Demo
echo "🌪️ Setting up Google Storm - AI-Powered Community Help Platform"
echo "=================================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo -e "${RED}❌ Node.js is not installed. Please install Node.js 18+ first.${NC}"
    exit 1
fi

# Check Node version
NODE_VERSION=$(node -v | cut -d 'v' -f 2 | cut -d '.' -f 1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo -e "${RED}❌ Node.js version 18+ is required. Current version: $(node -v)${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Node.js version: $(node -v)${NC}"

# Install root dependencies
echo -e "${BLUE}📦 Installing root dependencies...${NC}"
npm install

# Setup client
echo -e "${BLUE}🎨 Setting up frontend (Next.js)...${NC}"
cd client
npm install
cd ..

# Setup server
echo -e "${BLUE}🔧 Setting up backend (Node.js/Express)...${NC}"
cd server
npm install
cd ..

# Create environment files
echo -e "${BLUE}🔐 Setting up environment variables...${NC}"

# Root .env
if [ ! -f .env ]; then
    cp .env.example .env
    echo -e "${YELLOW}⚠️  Please update .env with your API keys:${NC}"
    echo "   - GOOGLE_MAPS_API_KEY"
    echo "   - GEMINI_API_KEY"
    echo "   - MONGODB_URI"
fi

# Client .env.local
if [ ! -f client/.env.local ]; then
    cat > client/.env.local << EOF
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=your_google_maps_api_key_here
NEXT_PUBLIC_API_URL=http://localhost:5000/api
EOF
    echo -e "${YELLOW}⚠️  Please update client/.env.local with your Google Maps API key${NC}"
fi

# Server .env
if [ ! -f server/.env ]; then
    cp .env.example server/.env
fi

# Check for MongoDB
echo -e "${BLUE}🗄️ Checking database setup...${NC}"
if command -v mongod &> /dev/null; then
    echo -e "${GREEN}✅ MongoDB is available locally${NC}"
elif command -v docker &> /dev/null; then
    echo -e "${YELLOW}🐳 MongoDB not found locally. You can use Docker:${NC}"
    echo "   docker run -d -p 27017:27017 --name google-storm-mongo mongo:latest"
else
    echo -e "${YELLOW}⚠️  Consider using MongoDB Atlas for cloud database${NC}"
fi

# Create demo data script
echo -e "${BLUE}📊 Creating demo data script...${NC}"
cat > server/scripts/demo-setup.js << 'EOF'
const mongoose = require('mongoose');
const Resource = require('../models/Resource');
const User = require('../models/User');

async function setupDemoData() {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/google-storm');
    
    // Clear existing data
    await Resource.deleteMany({});
    await User.deleteMany({});
    
    // Create demo admin user
    const adminUser = new User({
      email: 'admin@googlestorm.com',
      password: 'admin123',
      role: 'admin',
      profile: {
        firstName: 'Admin',
        lastName: 'User'
      },
      status: 'active'
    });
    await adminUser.save();
    
    // Create demo resources for Miami area
    const demoResources = [
      {
        name: 'Miami Emergency Shelter',
        type: 'shelter',
        location: {
          coordinates: [-80.1918, 25.7617], // Miami coordinates
          address: '123 Biscayne Blvd',
          city: 'Miami',
          state: 'FL',
          zipCode: '33132'
        },
        contact: {
          phone: '(305) 555-0100',
          website: 'www.miamishelter.org'
        },
        schedule: {
          is24Hours: true
        },
        capacity: 200,
        currentAvailability: 45,
        services: ['Emergency Housing', 'Meals', 'Medical Care', 'Job Assistance'],
        languages: ['en', 'es'],
        isEmergencyResource: true,
        status: 'active',
        submittedBy: adminUser._id,
        verifiedBy: adminUser._id,
        verifiedAt: new Date()
      },
      {
        name: 'Feeding South Florida',
        type: 'food_bank',
        location: {
          coordinates: [-80.2089, 25.7617],
          address: '2501 SW 32nd Terrace',
          city: 'Miami',
          state: 'FL',
          zipCode: '33133'
        },
        contact: {
          phone: '(305) 555-0200',
          website: 'www.feedingsouthflorida.org'
        },
        schedule: {
          hours: {
            monday: { open: '08:00', close: '17:00' },
            tuesday: { open: '08:00', close: '17:00' },
            wednesday: { open: '08:00', close: '17:00' },
            thursday: { open: '08:00', close: '17:00' },
            friday: { open: '08:00', close: '17:00' },
            saturday: { closed: true },
            sunday: { closed: true }
          }
        },
        services: ['Food Distribution', 'Mobile Food Pantry', 'Senior Food Programs'],
        languages: ['en', 'es'],
        status: 'active',
        submittedBy: adminUser._id,
        verifiedBy: adminUser._id,
        verifiedAt: new Date()
      },
      {
        name: 'Camillus Health Concern',
        type: 'clinic',
        location: {
          coordinates: [-80.1851, 25.7617],
          address: '336 NW 5th St',
          city: 'Miami',
          state: 'FL',
          zipCode: '33128'
        },
        contact: {
          phone: '(305) 555-0300',
          website: 'www.camillushealthconcern.org'
        },
        schedule: {
          hours: {
            monday: { open: '08:00', close: '16:00' },
            tuesday: { open: '08:00', close: '16:00' },
            wednesday: { open: '08:00', close: '16:00' },
            thursday: { open: '08:00', close: '16:00' },
            friday: { open: '08:00', close: '16:00' },
            saturday: { closed: true },
            sunday: { closed: true }
          }
        },
        services: ['Primary Care', 'Mental Health', 'Dental Care', 'Prescription Assistance'],
        languages: ['en', 'es'],
        status: 'active',
        submittedBy: adminUser._id,
        verifiedBy: adminUser._id,
        verifiedAt: new Date()
      }
    ];
    
    for (const resourceData of demoResources) {
      const resource = new Resource(resourceData);
      await resource.save();
    }
    
    console.log('✅ Demo data created successfully!');
    console.log(`📊 Created ${demoResources.length} resources`);
    console.log('👤 Admin user: admin@googlestorm.com / admin123');
    
  } catch (error) {
    console.error('❌ Error setting up demo data:', error);
  } finally {
    mongoose.disconnect();
  }
}

setupDemoData();
EOF

# Make scripts executable
chmod +x server/scripts/demo-setup.js

# Final instructions
echo -e "${GREEN}🎉 Setup complete!${NC}"
echo ""
echo -e "${BLUE}📋 Next Steps:${NC}"
echo "1. 🔑 Add your API keys to .env and client/.env.local:"
echo "   - Google Maps API Key (required for maps)"
echo "   - Gemini AI API Key (required for chatbot)"
echo ""
echo "2. 🗄️ Start MongoDB (if using local):"
echo "   mongod"
echo ""
echo "3. 📊 Setup demo data:"
echo "   cd server && node scripts/demo-setup.js"
echo ""
echo "4. 🚀 Start the application:"
echo "   npm run dev"
echo ""
echo -e "${YELLOW}🌐 The app will be available at:${NC}"
echo "   Frontend: http://localhost:3000"
echo "   Backend API: http://localhost:5000"
echo ""
echo -e "${GREEN}✨ Features included:${NC}"
echo "   ✅ Gemini AI Chatbot (English/Spanish)"
echo "   ✅ Google Maps Integration"
echo "   ✅ Emergency Mode"
echo "   ✅ Real-time Resource Search"
echo "   ✅ Community Contributions"
echo "   ✅ Mobile-Responsive Design"
echo ""
echo -e "${BLUE}🏆 Perfect for ShellHacks judging criteria:${NC}"
echo "   🎨 Clean, modern UI/UX design"
echo "   🔧 Working MVP with core functionality"
echo "   🚀 Google APIs integration (Maps + Gemini)"
echo "   🤝 Social good impact for Miami community"