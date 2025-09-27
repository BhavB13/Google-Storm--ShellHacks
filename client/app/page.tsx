'use client'

import { useState, useEffect } from 'react'
import dynamic from 'next/dynamic'
import Header from '../components/Header'
import ChatBot from '../components/ChatBot'
import EmergencyButton from '../components/EmergencyButton'
import ResourceList from '../components/ResourceList'
import LoadingSpinner from '../components/LoadingSpinner'
import { useLocation } from '../contexts/LocationContext'
import { useLanguage } from '../contexts/LanguageContext'

// Dynamic import to avoid SSR issues with Google Maps
const GoogleMap = dynamic(() => import('../components/GoogleMap').then(mod => ({ default: mod.default })), {
  ssr: false,
  loading: () => <div className="h-96 bg-gray-200 animate-pulse rounded-lg flex items-center justify-center text-gray-500">Loading Map...</div>
})

// Fallback demo map for development
const DemoMap = dynamic(() => import('../components/DemoMap'), {
  ssr: false,
  loading: () => <div className="h-96 bg-gray-200 animate-pulse rounded-lg flex items-center justify-center text-gray-500">Loading Demo Map...</div>
})

interface Resource {
  _id: string
  name: string
  type: string
  location: {
    coordinates: [number, number]
    address: string
    city: string
  }
  contact: {
    phone?: string
    email?: string
    website?: string
  }
  services: string[]
  isEmergencyResource: boolean
  distance?: number
  isCurrentlyOpen?: boolean
}

export default function HomePage() {
  const [isEmergencyMode, setIsEmergencyMode] = useState(false)
  const [userLocation, setUserLocation] = useState<{lat: number, lng: number} | null>(null)
  const [resources, setResources] = useState<Resource[]>([])
  const [loading, setLoading] = useState(true)
  const [isChatOpen, setIsChatOpen] = useState(false)
  const [selectedResource, setSelectedResource] = useState<Resource | null>(null)
  const [mapError, setMapError] = useState(false)

  useEffect(() => {
    // Get user location
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const location = {
            lat: position.coords.latitude,
            lng: position.coords.longitude
          }
          setUserLocation(location)
          fetchNearbyResources(location)
        },
        (error) => {
          console.error('Error getting location:', error)
          // Default to Miami coordinates for demo
          const miamiLocation = { lat: 25.7617, lng: -80.1918 }
          setUserLocation(miamiLocation)
          fetchNearbyResources(miamiLocation)
        }
      )
    } else {
      // Default to Miami coordinates for demo
      const miamiLocation = { lat: 25.7617, lng: -80.1918 }
      setUserLocation(miamiLocation)
      fetchNearbyResources(miamiLocation)
    }
  }, [])

  const fetchNearbyResources = async (location: {lat: number, lng: number}) => {
    try {
      setLoading(true)
      const queryParams = new URLSearchParams({
        lat: location.lat.toString(),
        lng: location.lng.toString(),
        maxDistance: '25',
        emergency: isEmergencyMode.toString()
      })

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/resources/nearby?${queryParams}`)
      const data = await response.json()

      if (data.success) {
        setResources(data.data)
      } else {
        // Demo data if API is not available
        setResources(getDemoResources(location))
      }
    } catch (error) {
      console.error('Error fetching resources:', error)
      // Fallback to demo data
      setResources(getDemoResources(location))
    } finally {
      setLoading(false)
    }
  }

  const handleEmergencyToggle = () => {
    setIsEmergencyMode(!isEmergencyMode)
    if (userLocation) {
      fetchNearbyResources(userLocation)
    }
  }

  const handleResourceSelect = (resource: Resource) => {
    setSelectedResource(resource)
  }

  // Transform resources for ResourceList component interface
  const transformResources = (resources: Resource[]) => {
    return resources.map(resource => ({
      id: resource._id,
      name: resource.name,
      type: resource.type === 'food_bank' ? 'food' as const : 
            resource.type === 'clinic' ? 'medical' as const :
            resource.type === 'shelter' ? 'shelter' as const : 'other' as const,
      address: resource.location.address,
      phone: resource.contact?.phone,
      hours: resource.isEmergencyResource ? '24/7' : 'Call for hours',
      description: resource.services?.join(', ') || 'Community resource',
      distance: resource.distance,
      isOpen: resource.isCurrentlyOpen ?? true,
      capacity: undefined, // Will be added later
      verified: true, // Simplified for demo
      lastUpdated: new Date()
    }))
  }

  // Transform resources for GoogleMap component interface  
  const transformResourcesForMap = (resources: Resource[]) => {
    return resources.map(resource => ({
      id: resource._id,
      name: resource.name,
      type: resource.type === 'food_bank' ? 'food' as const : 
            resource.type === 'clinic' ? 'medical' as const :
            resource.type === 'shelter' ? 'shelter' as const : 'other' as const,
      address: resource.location.address,
      location: {
        lat: resource.location.coordinates[1],
        lng: resource.location.coordinates[0]
      },
      isOpen: resource.isCurrentlyOpen ?? true,
      distance: resource.distance
    }))
  }

  return (
    <div className={`min-h-screen ${isEmergencyMode ? 'emergency-mode' : 'bg-gray-50'}`}>
      <Header 
        isEmergencyMode={isEmergencyMode}
        onLanguageChange={(lang) => console.log('Language changed to:', lang)}
      />
      
      <main className="container mx-auto px-4 py-6">
        {/* Emergency Alert */}
        {isEmergencyMode && (
          <div className="bg-emergency-100 border-l-4 border-emergency-500 p-4 mb-6 rounded">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-emergency-500" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm text-emergency-800">
                  <strong>Emergency Mode Active:</strong> Showing priority resources. For immediate danger, call 911.
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Map Section */}
          <div className="lg:col-span-2">
            <div className="card">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-semibold text-gray-900">
                  {isEmergencyMode ? 'Emergency Resources Map' : 'Community Resources Near You'}
                </h2>
                <EmergencyButton 
                  isEmergencyMode={isEmergencyMode}
                  onToggle={handleEmergencyToggle}
                />
              </div>
              
              {userLocation ? (
                !mapError ? (
                  <GoogleMap
                    center={userLocation}
                    resources={transformResourcesForMap(resources)}
                    userLocation={userLocation}
                    onResourceSelect={(mapResource) => {
                      const originalResource = resources.find(r => r._id === mapResource.id)
                      if (originalResource) handleResourceSelect(originalResource)
                    }}
                    isEmergencyMode={isEmergencyMode}
                  />
                ) : (
                  <DemoMap
                    center={userLocation}
                    resources={transformResourcesForMap(resources)}
                    userLocation={userLocation}
                    onResourceSelect={(mapResource) => {
                      const originalResource = resources.find(r => r._id === mapResource.id)
                      if (originalResource) handleResourceSelect(originalResource)
                    }}
                    isEmergencyMode={isEmergencyMode}
                  />
                )
              ) : (
                <div className="h-96 bg-gray-200 animate-pulse rounded-lg flex items-center justify-center">
                  <LoadingSpinner />
                </div>
              )}
            </div>
          </div>

          {/* Resource List */}
          <div className="space-y-6">
            <div className="card">
              <h3 className="text-lg font-semibold mb-4">
                {isEmergencyMode ? 'Emergency Resources' : 'Nearby Resources'}
              </h3>
              
              {loading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-20 bg-gray-200 animate-pulse rounded"></div>
                  ))}
                </div>
              ) : (
                <ResourceList 
                  resources={transformResources(resources)}
                  userLocation={userLocation}
                  onResourceSelect={(resource) => {
                    const originalResource = resources.find(r => r._id === resource.id)
                    if (originalResource) handleResourceSelect(originalResource)
                  }}
                  isEmergencyMode={isEmergencyMode}
                />
              )}
            </div>

            {/* Quick Actions */}
            <div className="card">
              <h3 className="text-lg font-semibold mb-4">Quick Help</h3>
              <div className="grid grid-cols-2 gap-3">
                <button 
                  className="btn-secondary text-sm py-3"
                  onClick={() => setIsChatOpen(true)}
                >
                  🏠 Find Shelter
                </button>
                <button 
                  className="btn-secondary text-sm py-3"
                  onClick={() => setIsChatOpen(true)}
                >
                  🍽️ Find Food
                </button>
                <button 
                  className="btn-secondary text-sm py-3"
                  onClick={() => setIsChatOpen(true)}
                >
                  🏥 Medical Help
                </button>
                <button 
                  className="btn-secondary text-sm py-3"
                  onClick={() => setIsChatOpen(true)}
                >
                  🤝 Volunteer
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* AI Chatbot */}
      <ChatBot 
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        userLocation={userLocation}
        isEmergencyMode={isEmergencyMode}
      />

      {/* Floating Chat Button */}
      {!isChatOpen && (
        <button
          onClick={() => setIsChatOpen(true)}
          className="fixed bottom-6 right-6 bg-primary-600 hover:bg-primary-700 text-white p-4 rounded-full shadow-lg transition-all duration-200 z-50"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
        </button>
      )}
    </div>
  )
}

// Demo data for when API is not available
function getDemoResources(location: {lat: number, lng: number}): Resource[] {
  return [
    {
      _id: '1',
      name: 'Miami Emergency Shelter',
      type: 'shelter',
      location: {
        coordinates: [location.lng + 0.01, location.lat + 0.01],
        address: '123 Emergency Ave',
        city: 'Miami'
      },
      contact: {
        phone: '(305) 555-0100',
        website: 'www.miamishelter.org'
      },
      services: ['Emergency Housing', 'Meals', 'Medical Care'],
      isEmergencyResource: true,
      distance: 0.8,
      isCurrentlyOpen: true
    },
    {
      _id: '2',
      name: 'Community Food Bank',
      type: 'food_bank',
      location: {
        coordinates: [location.lng - 0.02, location.lat + 0.015],
        address: '456 Food Drive St',
        city: 'Miami'
      },
      contact: {
        phone: '(305) 555-0200',
        email: 'help@foodbank.org'
      },
      services: ['Food Distribution', 'Hot Meals', 'Grocery Assistance'],
      isEmergencyResource: false,
      distance: 1.2,
      isCurrentlyOpen: true
    },
    {
      _id: '3',
      name: 'Free Health Clinic',
      type: 'clinic',
      location: {
        coordinates: [location.lng + 0.03, location.lat - 0.01],
        address: '789 Health Way',
        city: 'Miami'
      },
      contact: {
        phone: '(305) 555-0300',
        website: 'www.freeclinic.org'
      },
      services: ['Primary Care', 'Mental Health', 'Prescription Assistance'],
      isEmergencyResource: false,
      distance: 2.1,
      isCurrentlyOpen: false
    }
  ]
}