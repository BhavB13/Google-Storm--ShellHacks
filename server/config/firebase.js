const admin = require('firebase-admin');

// Initialize Firebase Admin SDK
const initializeFirebase = () => {
  try {
    // Check if Firebase is already initialized
    if (admin.apps.length === 0) {
      const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT 
        ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)
        : require('./serviceAccountKey.json'); // fallback to local file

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