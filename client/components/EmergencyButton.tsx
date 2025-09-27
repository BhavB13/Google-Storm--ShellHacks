'use client'

interface EmergencyButtonProps {
  isEmergencyMode: boolean
  onToggle: () => void
}

export default function EmergencyButton({ isEmergencyMode, onToggle }: EmergencyButtonProps) {
  return (
    <div className="fixed bottom-4 right-4 z-40">
      <button
        onClick={onToggle}
        className={`flex items-center space-x-2 px-4 py-3 rounded-full font-semibold text-white shadow-lg transition-all duration-300 transform hover:scale-105 ${
          isEmergencyMode
            ? 'bg-red-600 hover:bg-red-700 animate-pulse'
            : 'bg-gray-600 hover:bg-gray-700'
        }`}
        title={isEmergencyMode ? 'Exit Emergency Mode' : 'Activate Emergency Mode'}
      >
        {isEmergencyMode ? (
          <>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
            <span className="hidden sm:inline">Exit Emergency</span>
          </>
        ) : (
          <>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
            <span className="hidden sm:inline">Emergency</span>
          </>
        )}
      </button>

      {/* Emergency Mode Banner */}
      {isEmergencyMode && (
        <div className="fixed top-0 left-0 right-0 bg-red-600 text-white p-2 z-50 text-center font-semibold animate-pulse">
          🚨 EMERGENCY MODE ACTIVE - Showing priority resources 🚨
        </div>
      )}

      {/* Quick 911 Button when in emergency mode */}
      {isEmergencyMode && (
        <div className="fixed bottom-20 right-4">
          <a
            href="tel:911"
            className="flex items-center justify-center w-12 h-12 bg-red-800 hover:bg-red-900 text-white rounded-full shadow-lg transition-colors duration-200"
            title="Call 911"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
            </svg>
          </a>
        </div>
      )}
    </div>
  )
}