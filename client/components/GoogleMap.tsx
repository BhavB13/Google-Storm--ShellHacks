'use client'

import { useEffect, useRef, useState } from 'react'
import LoadingSpinner from './LoadingSpinner'

// Google Maps type declarations
declare global {
  interface Window {
    google?: typeof google;
    getDirections?: (address: string) => void;
  }
}

declare namespace google {
  namespace maps {
    class Map {
      constructor(mapDiv: Element, opts?: MapOptions);
      setCenter(latlng: LatLng | LatLngLiteral): void;
      setZoom(zoom: number): void;
    }
    class Marker {
      constructor(opts?: MarkerOptions);
      setMap(map: Map | null): void;
      addListener(eventName: string, handler: () => void): void;
    }
    class InfoWindow {
      constructor(opts?: InfoWindowOptions);
      open(map?: Map, anchor?: Marker): void;
    }
    class Size {
      constructor(width: number, height: number);
    }
    class Point {
      constructor(x: number, y: number);
    }
    enum Animation {
      BOUNCE = 1,
      DROP = 2
    }
    interface MapOptions {
      center?: LatLng | LatLngLiteral;
      zoom?: number;
      styles?: MapTypeStyle[];
      mapTypeControl?: boolean;
      streetViewControl?: boolean;
      fullscreenControl?: boolean;
      zoomControl?: boolean;
    }
    interface MarkerOptions {
      position?: LatLng | LatLngLiteral;
      map?: Map;
      title?: string;
      icon?: string | Icon | Symbol;
      animation?: Animation;
    }
    interface InfoWindowOptions {
      content?: string | Element;
    }
    interface LatLng {
      lat(): number;
      lng(): number;
    }
    interface LatLngLiteral {
      lat: number;
      lng: number;
    }
    interface Icon {
      url: string;
      scaledSize?: Size;
      anchor?: Point;
    }
    interface Symbol {
      path: string;
      fillColor: string;
      strokeColor: string;
      scale: number;
    }
    interface MapTypeStyle {
      featureType?: string;
      elementType?: string;
      stylers?: MapTypeStyler[];
    }
    interface MapTypeStyler {
      color?: string;
      visibility?: string;
    }
  }
}

interface GoogleMapProps {
  center?: { lat: number; lng: number }
  zoom?: number
  resources: Array<{
    id: string
    name: string
    type: 'shelter' | 'food' | 'medical' | 'other'
    address: string
    location: { lat: number; lng: number }
    isOpen: boolean
    distance?: number
  }>
  userLocation: { lat: number; lng: number } | null
  isEmergencyMode: boolean
  onResourceSelect: (resource: any) => void
}

export default function GoogleMap({
  center = { lat: 25.7617, lng: -80.1918 }, // Miami default
  zoom = 12,
  resources,
  userLocation,
  isEmergencyMode,
  onResourceSelect
}: GoogleMapProps) {
  const mapRef = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<google.maps.Map | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const markersRef = useRef<google.maps.Marker[]>([])
  const userMarkerRef = useRef<google.maps.Marker | null>(null)

  // Initialize Google Map
  useEffect(() => {
    const initMap = async () => {
      try {
        // Check if Google Maps is already loaded
        if (typeof window !== 'undefined' && window.google && window.google.maps) {
          createMap()
          return
        }

        // For demo purposes, we'll simulate a map since we don't have API keys yet
        setTimeout(() => {
          setIsLoading(false)
          setError('Google Maps API key not configured. Showing demo map.')
        }, 1000)
        
      } catch (err) {
        console.error('Error initializing map:', err)
        setError('Failed to load Google Maps')
        setIsLoading(false)
      }
    }

    const createMap = () => {
      if (!mapRef.current) return

      const mapInstance = new google.maps.Map(mapRef.current, {
        center: userLocation || center,
        zoom,
        styles: isEmergencyMode ? emergencyMapStyles : defaultMapStyles,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true,
        zoomControl: true
      })

      setMap(mapInstance)
      setIsLoading(false)
    }

    initMap()
  }, [center, zoom, userLocation, isEmergencyMode])

  // Update markers when resources change
  useEffect(() => {
    if (!map) return

    // Clear existing markers
    markersRef.current.forEach(marker => marker.setMap(null))
    markersRef.current = []

    // Add resource markers
    resources.forEach(resource => {
      const marker = new google.maps.Marker({
        position: resource.location,
        map,
        title: resource.name,
        icon: getMarkerIcon(resource.type, resource.isOpen, isEmergencyMode),
        animation: isEmergencyMode ? google.maps.Animation.BOUNCE : undefined
      })

      const infoWindow = new google.maps.InfoWindow({
        content: createInfoWindowContent(resource)
      })

      marker.addListener('click', () => {
        infoWindow.open(map, marker)
        onResourceSelect(resource)
      })

      markersRef.current.push(marker)
    })

    // Add user location marker
    if (userLocation) {
      if (userMarkerRef.current) {
        userMarkerRef.current.setMap(null)
      }

      userMarkerRef.current = new google.maps.Marker({
        position: userLocation,
        map,
        title: 'Your Location',
        icon: {
          url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(`
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="12" cy="12" r="8" fill="#4285F4" stroke="white" stroke-width="2"/>
              <circle cx="12" cy="12" r="3" fill="white"/>
            </svg>
          `),
          scaledSize: new google.maps.Size(24, 24),
          anchor: new google.maps.Point(12, 12)
        }
      })
    }
  }, [map, resources, userLocation, isEmergencyMode, onResourceSelect])

  const getMarkerIcon = (type: string, isOpen: boolean, emergency: boolean) => {
    const baseColor = emergency ? '#DC2626' : isOpen ? '#059669' : '#6B7280'
    let symbol = '📍'
    
    switch (type) {
      case 'shelter': symbol = '🏠'; break
      case 'food': symbol = '🍽️'; break
      case 'medical': symbol = '🏥'; break
      default: symbol = '🤝'; break
    }

    return {
      url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
        <svg width="32" height="40" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M16 0C7.163 0 0 7.163 0 16C0 24.837 16 40 16 40C16 40 32 24.837 32 16C32 7.163 24.837 0 16 0Z" fill="${baseColor}"/>
          <circle cx="16" cy="16" r="10" fill="white"/>
          <text x="16" y="20" text-anchor="middle" font-size="12" fill="${baseColor}">${symbol}</text>
        </svg>
      `)}`,
      scaledSize: new google.maps.Size(32, 40),
      anchor: new google.maps.Point(16, 40)
    }
  }

  const createInfoWindowContent = (resource: any) => {
    return `
      <div class="p-3 max-w-xs">
        <h3 class="font-bold text-lg mb-2">${resource.name}</h3>
        <p class="text-sm text-gray-600 mb-2">${resource.address}</p>
        <div class="flex items-center space-x-2 mb-2">
          <span class="inline-block w-3 h-3 rounded-full ${resource.isOpen ? 'bg-green-500' : 'bg-red-500'}"></span>
          <span class="text-sm font-medium">${resource.isOpen ? 'Open' : 'Closed'}</span>
        </div>
        ${resource.distance ? `<p class="text-sm text-blue-600">${resource.distance.toFixed(1)} miles away</p>` : ''}
        <button onclick="window.getDirections('${resource.address}')" class="mt-2 px-3 py-1 bg-blue-500 text-white text-sm rounded hover:bg-blue-600">
          Get Directions
        </button>
      </div>
    `
  }

  // Demo map styles
  const defaultMapStyles = [
    {
      featureType: 'poi',
      elementType: 'labels',
      stylers: [{ visibility: 'off' }]
    }
  ]

  const emergencyMapStyles = [
    {
      featureType: 'all',
      elementType: 'geometry',
      stylers: [{ color: '#fef2f2' }]
    },
    {
      featureType: 'road',
      elementType: 'geometry',
      stylers: [{ color: '#fca5a5' }]
    },
    {
      featureType: 'poi',
      elementType: 'labels',
      stylers: [{ visibility: 'off' }]
    }
  ]

  // Demo fallback when Google Maps isn't available
  if (error && !map) {
    return (
      <div className="w-full h-full bg-gray-100 rounded-lg flex flex-col items-center justify-center p-8">
        <div className="text-center mb-6">
          <svg className="w-16 h-16 mx-auto mb-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
          </svg>
          <h3 className="text-lg font-semibold text-gray-700 mb-2">Map Preview</h3>
          <p className="text-sm text-gray-500 mb-4">{error}</p>
        </div>

        {/* Demo resource grid */}
        <div className="w-full max-w-md space-y-3">
          {resources.slice(0, 3).map((resource, index) => (
            <div
              key={resource.id}
              onClick={() => onResourceSelect(resource)}
              className="flex items-center space-x-3 p-3 bg-white rounded-lg shadow cursor-pointer hover:shadow-md transition-shadow"
            >
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-sm ${
                isEmergencyMode ? 'bg-red-500' : resource.isOpen ? 'bg-green-500' : 'bg-gray-500'
              }`}>
                {resource.type === 'shelter' ? '🏠' : 
                 resource.type === 'food' ? '🍽️' : 
                 resource.type === 'medical' ? '🏥' : '🤝'}
              </div>
              <div className="flex-1">
                <p className="font-medium text-gray-900">{resource.name}</p>
                <p className="text-sm text-gray-500">{resource.address}</p>
                {resource.distance && (
                  <p className="text-xs text-blue-600">{resource.distance.toFixed(1)} miles</p>
                )}
              </div>
              <div className={`text-xs px-2 py-1 rounded-full ${
                resource.isOpen ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
              }`}>
                {resource.isOpen ? 'Open' : 'Closed'}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 text-center">
          <p className="text-sm text-gray-600 mb-2">
            To enable interactive maps, add your Google Maps API key to the .env file
          </p>
          <code className="text-xs bg-gray-200 px-2 py-1 rounded">
            NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=your_api_key_here
          </code>
        </div>
      </div>
    )
  }

  return (
    <div className="relative w-full h-full">
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-50 rounded-lg z-10">
          <LoadingSpinner size="lg" message="Loading map..." />
        </div>
      )}
      
      <div
        ref={mapRef}
        className="w-full h-full rounded-lg"
        style={{ minHeight: '400px' }}
      />
      
      {/* Map controls overlay */}
      <div className="absolute top-4 left-4 bg-white rounded-lg shadow-lg p-2 space-y-2">
        <button
          onClick={() => {
            if (map && userLocation) {
              map.setCenter(userLocation)
              map.setZoom(15)
            }
          }}
          className="flex items-center space-x-2 px-3 py-2 text-sm bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors"
          title="Center on your location"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
          </svg>
          <span>My Location</span>
        </button>
        
        <div className="text-xs text-gray-600 px-2">
          {resources.length} resources shown
        </div>
      </div>

      {/* Emergency mode indicator */}
      {isEmergencyMode && (
        <div className="absolute top-4 right-4 bg-red-600 text-white px-3 py-2 rounded-lg shadow-lg text-sm font-semibold animate-pulse">
          🚨 Emergency Mode
        </div>
      )}
    </div>
  )
}

// Global function for info window buttons (when Google Maps is available)
if (typeof window !== 'undefined') {
  (window as any).getDirections = (address: string) => {
    const encodedAddress = encodeURIComponent(address)
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${encodedAddress}`, '_blank')
  }
}