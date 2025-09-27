const admin = require('firebase-admin');

// Initialize Firebase Admin SDK
const initializeFirebase = () => {
  try {
    // Check if Firebase is already initialized
    if (admin.apps.length === 0) {
      let serviceAccount;
      
      // Try multiple methods to get Firebase credentials
      if (process.env.FIREBASE_SERVICE_ACCOUNT) {
        // Method 1: JSON string in environment variable
        serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
        console.log('🔧 Using Firebase credentials from environment variable');
      } else if (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_PRIVATE_KEY && process.env.FIREBASE_CLIENT_EMAIL) {
        // Method 2: Individual environment variables
        serviceAccount = {
          type: "service_account",
          project_id: process.env.FIREBASE_PROJECT_ID,
          private_key_id: process.env.FIREBASE_PRIVATE_KEY_ID,
          private_key: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
          client_email: process.env.FIREBASE_CLIENT_EMAIL,
          client_id: process.env.FIREBASE_CLIENT_ID,
          auth_uri: "https://accounts.google.com/o/oauth2/auth",
          token_uri: "https://oauth2.googleapis.com/token",
          auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
          client_x509_cert_url: `https://www.googleapis.com/robot/v1/metadata/x509/${encodeURIComponent(process.env.FIREBASE_CLIENT_EMAIL)}`
        };
        console.log('🔧 Using Firebase credentials from individual environment variables');
      } else {
        // Method 3: Local service account file
        serviceAccount = require('./serviceAccountKey.json');
        console.log('🔧 Using Firebase credentials from local file');
      }

      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        databaseURL: process.env.FIREBASE_DATABASE_URL || `https://${serviceAccount.project_id}-default-rtdb.firebaseio.com`
      });

      console.log('✅ Firebase Admin SDK initialized successfully');
    }
    
    return admin;
  } catch (error) {
    console.error('❌ Firebase initialization error:', error.message);
    
    // For development/demo purposes, create a mock admin object
    console.log('⚠️  Running in demo mode without Firebase connection');
    return {
      firestore: () => ({
        collection: (name) => ({
          doc: (id) => ({
            get: async () => ({ exists: false, data: () => null }),
            set: async () => ({ writeTime: new Date() }),
            update: async () => ({ writeTime: new Date() }),
            delete: async () => ({ writeTime: new Date() })
          }),
          add: async (data) => ({ id: 'demo-id-' + Date.now() }),
          where: () => ({
            get: async () => ({ docs: [], empty: true })
          }),
          get: async () => ({ docs: [], empty: true })
        })
      }),
      auth: () => ({
        createUser: async (userData) => ({ uid: 'demo-user-' + Date.now() }),
        getUserByEmail: async (email) => ({ uid: 'demo-user', email }),
        verifyIdToken: async (token) => ({ uid: 'demo-user', email: 'demo@example.com' })
      })
    };
  }
};

// Get Firestore instance
const getFirestore = () => {
  const firebase = initializeFirebase();
  return firebase.firestore();
};

// Get Auth instance
const getAuth = () => {
  const firebase = initializeFirebase();
  return firebase.auth();
};

// Helper function to convert Firestore timestamp to Date
const timestampToDate = (timestamp) => {
  if (!timestamp) return null;
  return timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
};

module.exports = {
  initializeFirebase,
  getFirestore,
  getAuth,
  timestampToDate,
  admin: () => initializeFirebase()
};