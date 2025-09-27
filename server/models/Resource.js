// @ts-nocheck
const { getFirestore, timestampToDate } = require('../config/firebase');

class Resource {
  constructor(data) {
    this.name = data.name;
    this.type = data.type;
    this.description = data.description;
    this.location = data.location;
    this.contact = data.contact;
    this.schedule = data.schedule;
    this.capacity = data.capacity;
    this.currentOccupancy = data.currentOccupancy || 0;
    this.amenities = data.amenities || [];
    this.requirements = data.requirements || [];
    this.languages = data.languages || [];
    this.status = data.status || 'pending_verification';
    this.isEmergencyResource = data.isEmergencyResource || false;
    this.emergencyTypes = data.emergencyTypes || [];
    this.lastVerified = data.lastVerified || new Date();
    this.addedBy = data.addedBy;
    this.verifiedBy = data.verifiedBy;
    this.metadata = data.metadata || {
      source: 'user_submission',
      accuracy: 0.8,
      lastUpdated: new Date()
    };
    this.createdAt = data.createdAt || new Date();
    this.updatedAt = data.updatedAt || new Date();
    this.id = data.id;
  }

  static fromFirestore(doc) {
    if (!doc.exists) return null;
    const data = doc.data();
    
    if (data.createdAt) data.createdAt = timestampToDate(data.createdAt);
    if (data.updatedAt) data.updatedAt = timestampToDate(data.updatedAt);
    if (data.lastVerified) data.lastVerified = timestampToDate(data.lastVerified);
    if (data.metadata && data.metadata.lastUpdated) {
      data.metadata.lastUpdated = timestampToDate(data.metadata.lastUpdated);
    }
    
    return new Resource({ id: doc.id, ...data });
  }

  toFirestore() {
    const data = { ...this };
    delete data.id;
    return data;
  }

  distanceFrom(latitude, longitude) {
    if (!this.location || !this.location.coordinates) return Infinity;
    
    const [lng, lat] = this.location.coordinates;
    const R = 6371;
    
    const dLat = (latitude - lat) * Math.PI / 180;
    const dLng = (longitude - lng) * Math.PI / 180;
    
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat * Math.PI / 180) * Math.cos(latitude * Math.PI / 180) *
      Math.sin(dLng/2) * Math.sin(dLng/2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    const distance = R * c;
    
    return Math.round(distance * 0.621371 * 100) / 100;
  }

  async save(id = null) {
    const db = getFirestore();
    this.updatedAt = new Date();
    this.metadata.lastUpdated = new Date();
    
    try {
      if (id) {
        await db.collection('resources').doc(id).set(this.toFirestore(), { merge: true });
        this.id = id;
      } else {
        const docRef = await db.collection('resources').add(this.toFirestore());
        this.id = docRef.id;
      }
      return this;
    } catch (error) {
      console.error('Error saving resource:', error);
      throw error;
    }
  }

  async update(updates) {
    if (!this.id) throw new Error('Cannot update resource without ID');
    
    const db = getFirestore();
    updates.updatedAt = new Date();
    updates['metadata.lastUpdated'] = new Date();
    
    try {
      await db.collection('resources').doc(this.id).update(updates);
      Object.assign(this, updates);
      return this;
    } catch (error) {
      console.error('Error updating resource:', error);
      throw error;
    }
  }

  async delete() {
    if (!this.id) throw new Error('Cannot delete resource without ID');
    
    const db = getFirestore();
    try {
      await db.collection('resources').doc(this.id).delete();
      return true;
    } catch (error) {
      console.error('Error deleting resource:', error);
      throw error;
    }
  }

  static async findById(id) {
    const db = getFirestore();
    try {
      const doc = await db.collection('resources').doc(id).get();
      return Resource.fromFirestore(doc);
    } catch (error) {
      console.error('Error finding resource by ID:', error);
      throw error;
    }
  }

  static async findAll(filters = {}) {
    const db = getFirestore();
    let query = db.collection('resources');
    
    if (filters.status) {
      query = query.where('status', '==', filters.status);
    }
    if (filters.type && filters.type !== 'all') {
      query = query.where('type', '==', filters.type);
    }
    if (filters.isEmergencyResource !== undefined) {
      query = query.where('isEmergencyResource', '==', filters.isEmergencyResource);
    }
    
    try {
      const snapshot = await query.get();
      return snapshot.docs.map(doc => Resource.fromFirestore(doc));
    } catch (error) {
      console.error('Error finding resources:', error);
      throw error;
    }
  }

  static async findNearby(latitude, longitude, maxDistanceMiles = 10, type = null) {
    const db = getFirestore();
    let query = db.collection('resources').where('status', '==', 'active');
    
    if (type && type !== 'all') {
      query = query.where('type', '==', type);
    }
    
    try {
      const snapshot = await query.get();
      const resources = snapshot.docs.map(doc => Resource.fromFirestore(doc));
      
      const nearbyResources = resources
        .map(resource => {
          const distance = resource.distanceFrom(latitude, longitude);
          return { ...resource, distance };
        })
        .filter(resource => resource.distance <= maxDistanceMiles)
        .sort((a, b) => a.distance - b.distance);
      
      return nearbyResources;
    } catch (error) {
      console.error('Error finding nearby resources:', error);
      throw error;
    }
  }

  static validate(data) {
    const validTypes = ['shelter', 'food_bank', 'clinic', 'volunteer', 'other'];
    const validStatuses = ['active', 'inactive', 'temporarily_closed', 'pending_verification'];
    const validEmergencyTypes = ['hurricane', 'flood', 'earthquake', 'fire', 'general'];
    
    const errors = [];
    
    if (!data.name || data.name.trim().length === 0) {
      errors.push('Name is required');
    }
    if (!data.type || !validTypes.includes(data.type)) {
      errors.push('Valid type is required');
    }
    if (!data.location || !data.location.address || !data.location.coordinates) {
      errors.push('Location with address and coordinates is required');
    }
    if (data.location && data.location.coordinates) {
      const [lng, lat] = data.location.coordinates;
      if (lng < -180 || lng > 180 || lat < -90 || lat > 90) {
        errors.push('Invalid coordinates');
      }
    }
    if (data.status && !validStatuses.includes(data.status)) {
      errors.push('Invalid status');
    }
    if (data.emergencyTypes) {
      const invalidTypes = data.emergencyTypes.filter(type => !validEmergencyTypes.includes(type));
      if (invalidTypes.length > 0) {
        errors.push(`Invalid emergency types: ${invalidTypes.join(', ')}`);
      }
    }
    
    return errors;
  }
}

module.exports = Resource;
