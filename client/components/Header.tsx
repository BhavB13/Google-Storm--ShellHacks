interface HeaderProps {
  isEmergencyMode: boolean
  onLanguageChange: (language: string) => void
}

export default function Header({ isEmergencyMode, onLanguageChange }: HeaderProps) {
  return (
    <header className={`bg-white shadow-md ${isEmergencyMode ? 'border-b-4 border-emergency-500' : ''}`}>
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          {/* Logo */}
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-primary-600 rounded-lg flex items-center justify-center">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">Google Storm</h1>
              <p className="text-sm text-gray-600">AI-Powered Community Help</p>
            </div>
          </div>

          {/* Emergency Status */}
          {isEmergencyMode && (
            <div className="hidden md:flex items-center bg-emergency-100 px-4 py-2 rounded-lg">
              <div className="animate-pulse w-3 h-3 bg-emergency-500 rounded-full mr-2"></div>
              <span className="text-emergency-800 font-medium">Emergency Mode Active</span>
            </div>
          )}

          {/* Language Selector */}
          <div className="flex items-center space-x-4">
            <select 
              onChange={(e) => onLanguageChange(e.target.value)}
              className="border border-gray-300 rounded px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="en">English</option>
              <option value="es">Español</option>
            </select>
            
            {/* Menu Button for Mobile */}
            <button className="md:hidden p-2">
              <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </header>
  )
}