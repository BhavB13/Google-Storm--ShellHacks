'use client'

import { useEffect, useState } from 'react'

interface MapResource {
  id: string
  name: string
  type: 'shelter' | 'food' | 'medical' | 'other'
  address: string
  location: { lat: number; lng: number }
  isOpen: boolean
  distance?: number
}

interface DemoMapProps {
  center?: { lat: number; lng: number }
  resources: MapResource[]
  userLocation: { lat: number; lng: number } | null
  isEmergencyMode: boolean
  onResourceSelect: (resource: any) => void
}

export default function DemoMap({
  center = { lat: 25.7617, lng: -80.1918 },
  resources,
  userLocation,
  isEmergencyMode,
  onResourceSelect
}: DemoMapProps) {
  const [selectedResource, setSelectedResource] = useState<MapResource | null>(null)

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'shelter': return '🏠'
      case 'food': return '🍽️'
      case 'medical': return '🏥'
      default: return '📍'
    }
  }

  const getTypeColor = (type: string, isOpen: boolean) => {
    if (!isOpen) return 'bg-gray-400'
    switch (type) {
      case 'shelter': return 'bg-blue-500'
      case 'food': return 'bg-green-500'  
      case 'medical': return 'bg-red-500'
      default: return 'bg-purple-500'
    }
  }

  return (
    <div className={`relative w-full h-96 rounded-lg overflow-hidden ${
      isEmergencyMode ? 'bg-red-50 border-2 border-red-200' : 'bg-blue-50 border-2 border-blue-200'
    }`}>
      {/* Map Header */}
      <div className="absolute top-0 left-0 right-0 z-10 bg-white/90 backdrop-blur-sm p-4 border-b">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-gray-800">
            {isEmergencyMode ? '🚨 Emergency Map View' : '🗺️ Community Resources Map'}
          </h3>
          <div className="text-sm text-gray-600">
            📍 {userLocation ? 'Location Found' : 'Location Pending'}
          </div>
        </div>
      </div>

      {/* Map Area */}
      <div className="pt-20 h-full flex items-center justify-center">
        <div className="text-center max-w-md">
          <div className="text-6xl mb-4">🗺️</div>
          <h3 className="text-lg font-semibold text-gray-700 mb-2">
            Interactive Map Demo
          </h3>
          <p className="text-sm text-gray-600 mb-4">
            Google Maps will load here with a valid API key. Currently showing demo mode.
          </p>
          <div className="text-xs text-gray-500">
            Center: {center.lat.toFixed(4)}, {center.lng.toFixed(4)}
          </div>
        </div>
      </div>

      {/* Resource Overlay */}
      <div className="absolute bottom-0 left-0 right-0 bg-white/95 backdrop-blur-sm p-4 border-t max-h-32 overflow-y-auto">
        <div className="flex gap-2 flex-wrap">
          {resources.slice(0, 6).map((resource) => (
            <button
              key={resource.id}
              onClick={() => onResourceSelect(resource)}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-white transition-all hover:scale-105 ${
                getTypeColor(resource.type, resource.isOpen)
              } ${selectedResource?.id === resource.id ? 'ring-2 ring-white' : ''}`}
            >
              <span className="text-lg">{getTypeIcon(resource.type)}</span>
              <span className="truncate max-w-20">{resource.name}</span>
              {resource.distance && (
                <span className="text-xs opacity-75">
                  {resource.distance.toFixed(1)}mi
                </span>
              )}
            </button>
          ))}
          {resources.length > 6 && (
            <div className="flex items-center px-3 py-2 bg-gray-500 text-white rounded-lg text-sm">
              +{resources.length - 6} more
            </div>
          )}
        </div>
      </div>
    </div>
  )
}