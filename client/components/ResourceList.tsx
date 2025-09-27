'use client'

import { useState } from 'react'

interface Resource {
  id: string
  name: string
  type: 'shelter' | 'food' | 'medical' | 'other'
  address: string
  phone?: string
  hours: string
  description: string
  distance?: number
  isOpen: boolean
  capacity?: {
    current: number
    max: number
  }
  verified: boolean
  lastUpdated: Date
}

interface ResourceListProps {
  resources: Resource[]
  isEmergencyMode: boolean
  userLocation: { lat: number; lng: number } | null
  onResourceSelect: (resource: Resource) => void
}

export default function ResourceList({ resources, isEmergencyMode, userLocation, onResourceSelect }: ResourceListProps) {
  const [selectedType, setSelectedType] = useState<string>('all')
  const [sortBy, setSortBy] = useState<'distance' | 'name' | 'availability'>('distance')

  const resourceTypes = [
    { value: 'all', label: 'All Resources', icon: '🏢' },
    { value: 'shelter', label: 'Shelters', icon: '🏠' },
    { value: 'food', label: 'Food Banks', icon: '🍽️' },
    { value: 'medical', label: 'Medical', icon: '🏥' },
    { value: 'other', label: 'Other', icon: '🤝' }
  ]

  const filteredResources = resources.filter(resource => {
    if (selectedType === 'all') return true
    return resource.type === selectedType
  })

  const sortedResources = [...filteredResources].sort((a, b) => {
    switch (sortBy) {
      case 'distance':
        return (a.distance || 999) - (b.distance || 999)
      case 'name':
        return a.name.localeCompare(b.name)
      case 'availability':
        if (a.capacity && b.capacity) {
          const aAvailability = (a.capacity.max - a.capacity.current) / a.capacity.max
          const bAvailability = (b.capacity.max - b.capacity.current) / b.capacity.max
          return bAvailability - aAvailability
        }
        return a.isOpen ? -1 : 1
      default:
        return 0
    }
  })

  const getResourceIcon = (type: string) => {
    switch (type) {
      case 'shelter': return '🏠'
      case 'food': return '🍽️'
      case 'medical': return '🏥'
      default: return '🤝'
    }
  }

  const getStatusColor = (resource: Resource) => {
    if (isEmergencyMode) {
      if (resource.type === 'shelter' && resource.capacity) {
        const availability = (resource.capacity.max - resource.capacity.current) / resource.capacity.max
        if (availability > 0.5) return 'text-green-600'
        if (availability > 0.2) return 'text-yellow-600'
        return 'text-red-600'
      }
    }
    return resource.isOpen ? 'text-green-600' : 'text-red-600'
  }

  return (
    <div className="bg-white shadow-lg rounded-lg overflow-hidden">
      {/* Header */}
      <div className={`p-4 border-b ${isEmergencyMode ? 'bg-red-50' : 'bg-gray-50'}`}>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold text-gray-900">
            {isEmergencyMode ? '🚨 Emergency Resources' : 'Community Resources'}
          </h2>
          <span className="text-sm text-gray-600">
            {sortedResources.length} resources found
          </span>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="flex-1 px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {resourceTypes.map(type => (
              <option key={type.value} value={type.value}>
                {type.icon} {type.label}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'distance' | 'name' | 'availability')}
            className="flex-1 px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="distance">Sort by Distance</option>
            <option value="name">Sort by Name</option>
            <option value="availability">Sort by Availability</option>
          </select>
        </div>
      </div>

      {/* Resource List */}
      <div className="max-h-96 overflow-y-auto">
        {sortedResources.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            <svg className="w-12 h-12 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
            <p>No resources found matching your criteria.</p>
            <p className="text-sm mt-2">Try adjusting your filters or search area.</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {sortedResources.map((resource) => (
              <div
                key={resource.id}
                onClick={() => onResourceSelect(resource)}
                className="p-4 hover:bg-gray-50 cursor-pointer transition-colors"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-2">
                      <span className="text-lg">{getResourceIcon(resource.type)}</span>
                      <h3 className="font-semibold text-gray-900">{resource.name}</h3>
                      {resource.verified && (
                        <svg className="w-4 h-4 text-blue-500" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                        </svg>
                      )}
                    </div>
                    
                    <p className="text-gray-600 text-sm mb-2">{resource.description}</p>
                    
                    <div className="space-y-1 text-sm">
                      <div className="flex items-center space-x-2">
                        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        <span className="text-gray-600">{resource.address}</span>
                        {resource.distance !== undefined && (
                          <span className="text-blue-600 font-medium">
                            ({resource.distance.toFixed(1)} mi)
                          </span>
                        )}
                      </div>
                      
                      {resource.phone && (
                        <div className="flex items-center space-x-2">
                          <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                          </svg>
                          <a href={`tel:${resource.phone}`} className="text-blue-600 hover:underline">
                            {resource.phone}
                          </a>
                        </div>
                      )}
                      
                      <div className="flex items-center space-x-2">
                        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span className="text-gray-600">{resource.hours}</span>
                        <span className={`font-medium ${getStatusColor(resource)}`}>
                          {resource.isOpen ? 'Open' : 'Closed'}
                        </span>
                      </div>
                    </div>

                    {/* Capacity indicator for shelters */}
                    {resource.capacity && (
                      <div className="mt-2">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-gray-600">Capacity</span>
                          <span className={`font-medium ${getStatusColor(resource)}`}>
                            {resource.capacity.current}/{resource.capacity.max} occupied
                          </span>
                        </div>
                        <div className="mt-1 w-full bg-gray-200 rounded-full h-2">
                          <div
                            className={`h-2 rounded-full ${
                              resource.capacity.current / resource.capacity.max > 0.8
                                ? 'bg-red-500'
                                : resource.capacity.current / resource.capacity.max > 0.6
                                ? 'bg-yellow-500'
                                : 'bg-green-500'
                            }`}
                            style={{
                              width: `${(resource.capacity.current / resource.capacity.max) * 100}%`
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="ml-3 flex flex-col items-end space-y-2">
                    {isEmergencyMode && (
                      <span className="bg-red-100 text-red-800 text-xs px-2 py-1 rounded-full">
                        Priority
                      </span>
                    )}
                    <button className="text-blue-600 hover:text-blue-800 transition-colors">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                  </div>
                </div>

                <div className="mt-2 text-xs text-gray-500">
                  Last updated: {resource.lastUpdated.toLocaleDateString()}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}