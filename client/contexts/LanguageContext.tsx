'use client'

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react'

type Language = 'en' | 'es'

interface LanguageContextType {
  language: Language
  setLanguage: (lang: Language) => void
  t: (key: string, params?: Record<string, string | number>) => string
  isRTL: boolean
}

// Simple translation dictionary
const translations = {
  en: {
    // Header
    'header.title': 'Google Storm',
    'header.subtitle': 'AI-Powered Community Help',
    'header.emergency_active': 'Emergency Mode Active',
    
    // Navigation
    'nav.home': 'Home',
    'nav.resources': 'Resources',
    'nav.emergency': 'Emergency',
    'nav.profile': 'Profile',
    
    // Emergency
    'emergency.activate': 'Emergency Mode',
    'emergency.deactivate': 'Normal Mode',
    'emergency.alert': 'Emergency Mode Active: Showing priority resources. For immediate danger, call 911.',
    'emergency.call_911': 'Call 911',
    
    // Resources
    'resources.title': 'Community Resources Near You',
    'resources.emergency_title': 'Emergency Resources Map',
    'resources.nearby': 'Nearby Resources',
    'resources.emergency_nearby': 'Emergency Resources',
    'resources.distance': '{{distance}} miles away',
    'resources.open_now': 'Open Now',
    'resources.closed': 'Closed',
    'resources.call': 'Call',
    'resources.directions': 'Directions',
    'resources.website': 'Website',
    
    // Resource types
    'resource.shelter': 'Shelter',
    'resource.food_bank': 'Food Bank',
    'resource.clinic': 'Clinic',
    'resource.volunteer': 'Volunteer',
    'resource.other': 'Other',
    
    // Chat
    'chat.placeholder': 'Ask for help... (e.g., "Where is the nearest shelter?")',
    'chat.send': 'Send',
    'chat.title': 'AI Assistant',
    'chat.typing': 'Typing...',
    'chat.error': 'Sorry, I encountered an error. Please try again.',
    'chat.offline': 'You are offline. Some features may not work.',
    
    // Quick actions
    'quick.find_shelter': 'Find Shelter',
    'quick.find_food': 'Find Food',
    'quick.medical_help': 'Medical Help',
    'quick.volunteer': 'Volunteer',
    
    // Auth
    'auth.login': 'Sign In',
    'auth.logout': 'Sign Out',
    'auth.register': 'Sign Up',
    'auth.email': 'Email',
    'auth.password': 'Password',
    'auth.first_name': 'First Name',
    'auth.last_name': 'Last Name',
    
    // Common
    'common.loading': 'Loading...',
    'common.error': 'Error',
    'common.retry': 'Retry',
    'common.cancel': 'Cancel',
    'common.save': 'Save',
    'common.close': 'Close',
    'common.search': 'Search',
    'common.filter': 'Filter',
    'common.location': 'Location',
    'common.phone': 'Phone',
    'common.email': 'Email',
    'common.website': 'Website',
    'common.address': 'Address',
    'common.hours': 'Hours',
    'common.services': 'Services',
  },
  es: {
    // Header
    'header.title': 'Google Storm',
    'header.subtitle': 'Ayuda Comunitaria con IA',
    'header.emergency_active': 'Modo de Emergencia Activo',
    
    // Navigation
    'nav.home': 'Inicio',
    'nav.resources': 'Recursos',
    'nav.emergency': 'Emergencia',
    'nav.profile': 'Perfil',
    
    // Emergency
    'emergency.activate': 'Modo de Emergencia',
    'emergency.deactivate': 'Modo Normal',
    'emergency.alert': 'Modo de Emergencia Activo: Mostrando recursos prioritarios. Para peligro inmediato, llama al 911.',
    'emergency.call_911': 'Llamar al 911',
    
    // Resources
    'resources.title': 'Recursos Comunitarios Cerca de Ti',
    'resources.emergency_title': 'Mapa de Recursos de Emergencia',
    'resources.nearby': 'Recursos Cercanos',
    'resources.emergency_nearby': 'Recursos de Emergencia',
    'resources.distance': 'A {{distance}} millas',
    'resources.open_now': 'Abierto Ahora',
    'resources.closed': 'Cerrado',
    'resources.call': 'Llamar',
    'resources.directions': 'Direcciones',
    'resources.website': 'Sitio Web',
    
    // Resource types
    'resource.shelter': 'Refugio',
    'resource.food_bank': 'Banco de Alimentos',
    'resource.clinic': 'Clínica',
    'resource.volunteer': 'Voluntario',
    'resource.other': 'Otro',
    
    // Chat
    'chat.placeholder': 'Pide ayuda... (ej: "¿Dónde está el refugio más cercano?")',
    'chat.send': 'Enviar',
    'chat.title': 'Asistente IA',
    'chat.typing': 'Escribiendo...',
    'chat.error': 'Lo siento, encontré un error. Por favor intenta de nuevo.',
    'chat.offline': 'Estás desconectado. Algunas funciones pueden no funcionar.',
    
    // Quick actions
    'quick.find_shelter': 'Encontrar Refugio',
    'quick.find_food': 'Encontrar Comida',
    'quick.medical_help': 'Ayuda Médica',
    'quick.volunteer': 'Voluntario',
    
    // Auth
    'auth.login': 'Iniciar Sesión',
    'auth.logout': 'Cerrar Sesión',
    'auth.register': 'Registrarse',
    'auth.email': 'Correo Electrónico',
    'auth.password': 'Contraseña',
    'auth.first_name': 'Primer Nombre',
    'auth.last_name': 'Apellido',
    
    // Common
    'common.loading': 'Cargando...',
    'common.error': 'Error',
    'common.retry': 'Reintentar',
    'common.cancel': 'Cancelar',
    'common.save': 'Guardar',
    'common.close': 'Cerrar',
    'common.search': 'Buscar',
    'common.filter': 'Filtrar',
    'common.location': 'Ubicación',
    'common.phone': 'Teléfono',
    'common.email': 'Correo',
    'common.website': 'Sitio Web',
    'common.address': 'Dirección',
    'common.hours': 'Horarios',
    'common.services': 'Servicios',
  }
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined)

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>('en')

  useEffect(() => {
    // Check for stored language preference
    const storedLanguage = localStorage.getItem('preferred_language') as Language
    if (storedLanguage && (storedLanguage === 'en' || storedLanguage === 'es')) {
      setLanguageState(storedLanguage)
    } else {
      // Detect browser language
      const browserLang = navigator.language.toLowerCase()
      if (browserLang.startsWith('es')) {
        setLanguageState('es')
      }
    }
  }, [])

  const setLanguage = (lang: Language) => {
    setLanguageState(lang)
    localStorage.setItem('preferred_language', lang)
    
    // Update document language
    document.documentElement.lang = lang
  }

  const t = (key: string, params?: Record<string, string | number>): string => {
    let translation = translations[language][key as keyof typeof translations[typeof language]] || key
    
    // Simple parameter replacement
    if (params) {
      Object.entries(params).forEach(([param, value]) => {
        translation = translation.replace(`{{${param}}}`, String(value))
      })
    }
    
    return translation
  }

  const value = {
    language,
    setLanguage,
    t,
    isRTL: false, // Neither English nor Spanish are RTL
  }

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  const context = useContext(LanguageContext)
  if (context === undefined) {
    throw new Error('useLanguage must be used within a LanguageProvider')
  }
  return context
}