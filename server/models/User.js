const { getFirestore, getAuth, timestampToDate } = require('../config/firebase');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

class User {
  constructor(data) {
    this.email = data.email;
    this.password = data.password;
    this.role = data.role || 'user';
    this.profile = data.profile || {};
    this.location = data.location || {};
    this.preferences = data.preferences || {
      maxDistance: 25,
      resourceTypes: [],
      emergencyContacts: []
    };
    this.verification = data.verification || {
      email: { isVerified: false },
      phone: { isVerified: false },
      organization: { isVerified: false }
    };
    this.activity = data.activity || {
      loginCount: 0,
      resourcesSubmitted: 0,
      resourcesVerified: 0,
      chatSessions: 0,
      emergencyActivations: 0
    };
    this.settings = data.settings || {
      isProfilePublic: false,
      allowLocationTracking: true,
      dataRetention: true
    };
    this.status = data.status || 'pending';
    this.resetPassword = data.resetPassword || {};
    this.createdAt = data.createdAt || new Date();
    this.updatedAt = data.updatedAt || new Date();
    this.id = data.id;
  }

  // Convert Firestore document to User instance
  static fromFirestore(doc) {
    if (!doc.exists) return null;
    const data = doc.data();
    
    // Convert Firestore timestamps
    if (data.createdAt) data.createdAt = timestampToDate(data.createdAt);
    if (data.updatedAt) data.updatedAt = timestampToDate(data.updatedAt);
    if (data.activity && data.activity.lastLogin) {
      data.activity.lastLogin = timestampToDate(data.activity.lastLogin);
    }
    if (data.resetPassword && data.resetPassword.expires) {
      data.resetPassword.expires = timestampToDate(data.resetPassword.expires);
    }
    
    return new User({ id: doc.id, ...data });
  }

  // Convert User instance to Firestore data
  toFirestore() {
    const data = { ...this };
    delete data.id;
    return data;
  }

  // Virtual for full name
  get fullName() {
    if (this.profile && this.profile.firstName && this.profile.lastName) {
      return `${this.profile.firstName} ${this.profile.lastName}`;
    }
    return '';
  }

  // Hash password before saving
  async hashPassword() {
    if (this.password) {
      const salt = await bcrypt.genSalt(12);
      this.password = await bcrypt.hash(this.password, salt);
    }
  }

  // Compare password
  async comparePassword(candidatePassword) {
    if (!this.password) return false;
    return bcrypt.compare(candidatePassword, this.password);
  }

  // Update last login
  async updateLastLogin() {
    this.activity.lastLogin = new Date();
    this.activity.loginCount = (this.activity.loginCount || 0) + 1;
    this.updatedAt = new Date();
    
    if (this.id) {
      const db = getFirestore();
      await db.collection('users').doc(this.id).update({
        'activity.lastLogin': this.activity.lastLogin,
        'activity.loginCount': this.activity.loginCount,
        updatedAt: this.updatedAt
      });
    }
    return this;
  }

  // Check if user can verify resources
  canVerifyResources() {
    return this.role === 'admin' || 
           (this.role === 'ngo' && this.verification.organization.isVerified);
  }

  // Generate password reset token
  generatePasswordResetToken() {
    const token = crypto.randomBytes(32).toString('hex');
    
    this.resetPassword.token = token;
    this.resetPassword.expires = new Date(Date.now() + 3600000); // 1 hour
    
    return token;
  }

  // Calculate distance from a point
  distanceFrom(latitude, longitude) {
    if (!this.location || !this.location.coordinates) return Infinity;
    
    const [lng, lat] = this.location.coordinates;
    const R = 6371; // Earth's radius in kilometers
    
    const dLat = (latitude - lat) * Math.PI / 180;
    const dLng = (longitude - lng) * Math.PI / 180;
    
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat * Math.PI / 180) * Math.cos(latitude * Math.PI / 180) *
      Math.sin(dLng/2) * Math.sin(dLng/2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    const distance = R * c;
    
    return Math.round(distance * 0.621371 * 100) / 100; // Convert to miles
  }

  // Save user to Firestore
  async save(id = null) {
    const db = getFirestore();
    this.updatedAt = new Date();
    
    try {
      if (id) {
        await db.collection('users').doc(id).set(this.toFirestore(), { merge: true });
        this.id = id;
      } else {
        const docRef = await db.collection('users').add(this.toFirestore());
        this.id = docRef.id;
      }
      return this;
    } catch (error) {
      console.error('Error saving user:', error);
      throw error;
    }
  }

  // Update user
  async update(updates) {
    if (!this.id) throw new Error('Cannot update user without ID');
    
    const db = getFirestore();
    updates.updatedAt = new Date();
    
    try {
      await db.collection('users').doc(this.id).update(updates);
      Object.assign(this, updates);
      return this;
    } catch (error) {
      console.error('Error updating user:', error);
      throw error;
    }
  }

  // Delete user
  async delete() {
    if (!this.id) throw new Error('Cannot delete user without ID');
    
    const db = getFirestore();
    try {
      await db.collection('users').doc(this.id).delete();
      return true;
    } catch (error) {
      console.error('Error deleting user:', error);
      throw error;
    }
  }

  // Static methods
  static async findById(id) {
    const db = getFirestore();
    try {
      const doc = await db.collection('users').doc(id).get();
      return User.fromFirestore(doc);
    } catch (error) {
      console.error('Error finding user by ID:', error);
      throw error;
    }
  }

  static async findByEmail(email) {
    const db = getFirestore();
    try {
      const snapshot = await db.collection('users')
        .where('email', '==', email.toLowerCase())
        .limit(1)
        .get();
      
      if (snapshot.empty) return null;
      return User.fromFirestore(snapshot.docs[0]);
    } catch (error) {
      console.error('Error finding user by email:', error);
      throw error;
    }
  }

  static async findAll(filters = {}) {
    const db = getFirestore();
    let query = db.collection('users');
    
    if (filters.role) {
      query = query.where('role', '==', filters.role);
    }
    if (filters.status) {
      query = query.where('status', '==', filters.status);
    }
    
    try {
      const snapshot = await query.get();
      return snapshot.docs.map(doc => User.fromFirestore(doc));
    } catch (error) {
      console.error('Error finding users:', error);
      throw error;
    }
  }

  // Find nearby users (for admins/NGOs)
  static async findNearby(latitude, longitude, maxDistanceMiles = 50) {
    const db = getFirestore();
    try {
      // Get all active users first, then filter by distance
      const snapshot = await db.collection('users')
        .where('status', '==', 'active')
        .get();
      
      const users = snapshot.docs.map(doc => User.fromFirestore(doc));
      
      // Filter by distance
      const nearbyUsers = users
        .map(user => {
          const distance = user.distanceFrom(latitude, longitude);
          return { ...user, distance };
        })
        .filter(user => user.distance <= maxDistanceMiles)
        .sort((a, b) => a.distance - b.distance);
      
      return nearbyUsers;
    } catch (error) {
      console.error('Error finding nearby users:', error);
      throw error;
    }
  }

  // Validate user data
  static validate(data) {
    const validRoles = ['user', 'ngo', 'admin', 'volunteer'];
    const validStatuses = ['active', 'inactive', 'suspended', 'pending'];
    const validLanguages = ['en', 'es'];
    
    const errors = [];
    
    if (!data.email || !data.email.includes('@')) {
      errors.push('Valid email is required');
    }
    if (!data.password || data.password.length < 6) {
      errors.push('Password must be at least 6 characters');
    }
    if (data.role && !validRoles.includes(data.role)) {
      errors.push('Invalid role');
    }
    if (data.status && !validStatuses.includes(data.status)) {
      errors.push('Invalid status');
    }
    if (data.profile) {
      if (!data.profile.firstName || data.profile.firstName.trim().length === 0) {
        errors.push('First name is required');
      }
      if (!data.profile.lastName || data.profile.lastName.trim().length === 0) {
        errors.push('Last name is required');
      }
      if (data.profile.preferredLanguage && !validLanguages.includes(data.profile.preferredLanguage)) {
        errors.push('Invalid preferred language');
      }
    }
    
    return errors;
  }
}

module.exports = User;
