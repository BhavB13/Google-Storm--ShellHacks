'use client'

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react'

interface LocationContextType {
  userLocation: { lat: number; lng: number } | null
  isLocationLoading: boolean
  locationError: string | null
  getCurrentLocation: () => Promise<{ lat: number; lng: number } | null>
  setUserLocation: (location: { lat: number; lng: number } | null) => void
  watchLocation: boolean
  setWatchLocation: (watch: boolean) => void
}

const LocationContext = createContext<LocationContextType | undefined>(undefined)

export function LocationProvider({ children }: { children: ReactNode }) {
  const [userLocation, setUserLocationState] = useState<{ lat: number; lng: number } | null>(null)
  const [isLocationLoading, setIsLocationLoading] = useState(false)
  const [locationError, setLocationError] = useState<string | null>(null)
  const [watchLocation, setWatchLocation] = useState(true)
  const [watchId, setWatchId] = useState<number | null>(null)

  const getCurrentLocation = (): Promise<{ lat: number; lng: number } | null> => {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        setLocationError('Geolocation is not supported by this browser')
        resolve(null)
        return
      }

      setIsLocationLoading(true)
      setLocationError(null)

      navigator.geolocation.getCurrentPosition(
        (position) => {
          const location = {
            lat: position.coords.latitude,
            lng: position.coords.longitude
          }
          setUserLocationState(location)
          setIsLocationLoading(false)
          resolve(location)
        },
        (error) => {
          let errorMessage = 'Unable to get your location'
          switch (error.code) {
            case error.PERMISSION_DENIED:
              errorMessage = 'Location access denied by user'
              break
            case error.POSITION_UNAVAILABLE:
              errorMessage = 'Location information unavailable'
              break
            case error.TIMEOUT:
              errorMessage = 'Location request timed out'
              break
          }
          setLocationError(errorMessage)
          setIsLocationLoading(false)
          
          // Fallback to Miami coordinates for demo
          const fallbackLocation = { lat: 25.7617, lng: -80.1918 }
          setUserLocationState(fallbackLocation)
          resolve(fallbackLocation)
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 300000 // 5 minutes
        }
      )
    })
  }

  const setUserLocation = (location: { lat: number; lng: number } | null) => {
    setUserLocationState(location)
    setLocationError(null)
  }

  const startWatching = () => {
    if (!navigator.geolocation || watchId) return

    const id = navigator.geolocation.watchPosition(
      (position) => {
        const location = {
          lat: position.coords.latitude,
          lng: position.coords.longitude
        }
        setUserLocationState(location)
        setLocationError(null)
      },
      (error) => {
        console.error('Location watch error:', error)
        // Don't set error for watch failures to avoid spam
      },
      {
        enableHighAccuracy: false,
        timeout: 30000,
        maximumAge: 600000 // 10 minutes
      }
    )

    setWatchId(id)
  }

  const stopWatching = () => {
    if (watchId && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchId)
      setWatchId(null)
    }
  }

  useEffect(() => {
    // Get initial location
    getCurrentLocation()

    return () => {
      stopWatching()
    }
  }, [])

  useEffect(() => {
    if (watchLocation && userLocation && !watchId) {
      startWatching()
    } else if (!watchLocation && watchId) {
      stopWatching()
    }
  }, [watchLocation, userLocation, watchId])

  const value = {
    userLocation,
    isLocationLoading,
    locationError,
    getCurrentLocation,
    setUserLocation,
    watchLocation,
    setWatchLocation,
  }

  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>
}

export function useLocation() {
  const context = useContext(LocationContext)
  if (context === undefined) {
    throw new Error('useLocation must be used within a LocationProvider')
  }
  return context
}