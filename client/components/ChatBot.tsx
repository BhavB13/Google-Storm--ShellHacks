'use client'

import { useState, useRef, useEffect } from 'react'

interface ChatBotProps {
  isOpen: boolean
  onClose: () => void
  userLocation: { lat: number; lng: number } | null
  isEmergencyMode: boolean
}

interface Message {
  id: string
  type: 'user' | 'ai'
  content: string
  timestamp: Date
  language?: string
}

export default function ChatBot({ isOpen, onClose, userLocation, isEmergencyMode }: ChatBotProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      type: 'ai',
      content: isEmergencyMode 
        ? 'I\'m here to help with emergency resources. What do you need right now?' 
        : 'Hi! I can help you find community resources like shelters, food banks, and clinics. What are you looking for?',
      timestamp: new Date()
    }
  ])
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [language, setLanguage] = useState('en')
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const sendMessage = async () => {
    if (!inputValue.trim()) return

    const userMessage: Message = {
      id: Date.now().toString(),
      type: 'user',
      content: inputValue,
      timestamp: new Date()
    }

    setMessages(prev => [...prev, userMessage])
    setInputValue('')
    setIsLoading(true)

    try {
      // Simulate AI response for demo
      const demoResponse = getDemoResponse(inputValue, language, isEmergencyMode)
      
      setTimeout(() => {
        const aiMessage: Message = {
          id: Date.now().toString(),
          type: 'ai',
          content: demoResponse,
          timestamp: new Date(),
          language
        }
        setMessages(prev => [...prev, aiMessage])
        setIsLoading(false)
      }, 1000)

    } catch (error) {
      console.error('Chat error:', error)
      const errorMessage: Message = {
        id: Date.now().toString(),
        type: 'ai',
        content: 'I\'m sorry, I\'m having trouble right now. Please try again or call 911 for emergencies.',
        timestamp: new Date()
      }
      setMessages(prev => [...prev, errorMessage])
      setIsLoading(false)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  const quickActions = [
    { text: 'Find shelter', emoji: '🏠' },
    { text: 'Find food', emoji: '🍽️' },
    { text: 'Medical help', emoji: '🏥' },
    { text: 'Volunteer', emoji: '🤝' }
  ]

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-end md:items-center md:justify-end">
      <div className="bg-white w-full h-full md:w-96 md:h-[600px] md:m-4 md:rounded-lg shadow-xl flex flex-col">
        {/* Header */}
        <div className={`p-4 border-b ${isEmergencyMode ? 'bg-red-50' : 'bg-blue-50'}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                isEmergencyMode ? 'bg-red-500' : 'bg-blue-500'
              }`}>
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">AI Assistant</h3>
                <p className="text-sm text-gray-600">
                  {isEmergencyMode ? 'Emergency Mode' : 'Community Help'}
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <select 
                value={language} 
                onChange={(e) => setLanguage(e.target.value)}
                className="text-sm border rounded px-2 py-1"
              >
                <option value="en">EN</option>
                <option value="es">ES</option>
              </select>
              <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((message) => (
            <div key={message.id} className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] p-3 rounded-lg ${
                message.type === 'user' 
                  ? 'bg-blue-500 text-white' 
                  : isEmergencyMode 
                    ? 'bg-red-50 text-red-900 border border-red-200'
                    : 'bg-gray-100 text-gray-900'
              }`}>
                <p className="text-sm">{message.content}</p>
                <p className="text-xs opacity-70 mt-1">
                  {message.timestamp.toLocaleTimeString()}
                </p>
              </div>
            </div>
          ))}
          
          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-gray-100 p-3 rounded-lg">
                <div className="flex space-x-1">
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{animationDelay: '0.1s'}}></div>
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Quick Actions */}
        <div className="p-4 border-t bg-gray-50">
          <div className="grid grid-cols-2 gap-2 mb-3">
            {quickActions.map((action, index) => (
              <button
                key={index}
                onClick={() => setInputValue(action.text)}
                className="flex items-center space-x-2 p-2 text-sm bg-white border rounded-lg hover:bg-gray-50 transition-colors"
              >
                <span>{action.emoji}</span>
                <span>{action.text}</span>
              </button>
            ))}
          </div>

          {/* Input */}
          <div className="flex space-x-2">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder={language === 'es' ? '¿En qué puedo ayudarte?' : 'How can I help you?'}
              className="flex-1 px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={isLoading}
            />
            <button
              onClick={sendMessage}
              disabled={!inputValue.trim() || isLoading}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                isEmergencyMode
                  ? 'bg-red-600 hover:bg-red-700 text-white'
                  : 'bg-blue-600 hover:bg-blue-700 text-white'
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// Demo responses for when API is not available
function getDemoResponse(input: string, language: string, isEmergencyMode: boolean): string {
  const inputLower = input.toLowerCase()
  
  if (language === 'es') {
    if (inputLower.includes('refugio') || inputLower.includes('shelter')) {
      return 'Encontré el Refugio de Emergencia de Miami a 0.8 millas de distancia en 123 Biscayne Blvd. Está abierto 24/7 con 45 camas disponibles. ¿Te gustaría que te ayude con las direcciones?'
    }
    if (inputLower.includes('comida') || inputLower.includes('food')) {
      return 'Feeding South Florida está a 1.2 millas de distancia. Están abiertos hasta las 5 PM hoy y ofrecen distribución de alimentos y programas para personas mayores. También tienen servicios en español.'
    }
    if (inputLower.includes('médico') || inputLower.includes('clínica') || inputLower.includes('medical')) {
      return 'La Clínica de Salud Camillus ofrece atención médica gratuita a 2.1 millas. Están abiertos de 8 AM a 4 PM, de lunes a viernes. Ofrecen atención primaria, salud mental y asistencia con medicamentos.'
    }
    return 'Estoy aquí para ayudarte a encontrar recursos comunitarios en Miami. Puedo ayudarte con refugios, bancos de alimentos, clínicas médicas y oportunidades de voluntariado. ¿Qué necesitas específicamente?'
  }
  
  // English responses
  if (inputLower.includes('shelter') || inputLower.includes('housing')) {
    return 'I found Miami Emergency Shelter 0.8 miles away at 123 Biscayne Blvd. It\'s open 24/7 with 45 beds currently available. They provide emergency housing, meals, and medical care. Would you like directions?'
  }
  if (inputLower.includes('food') || inputLower.includes('hungry') || inputLower.includes('meal')) {
    return 'Feeding South Florida is 1.2 miles away and open until 5 PM today. They offer food distribution, mobile food pantries, and senior food programs. They also have bilingual staff to assist you.'
  }
  if (inputLower.includes('medical') || inputLower.includes('doctor') || inputLower.includes('health') || inputLower.includes('clinic')) {
    return 'Camillus Health Concern provides free medical care 2.1 miles away. They\'re open 8 AM to 4 PM, Monday through Friday. Services include primary care, mental health, dental care, and prescription assistance.'
  }
  if (inputLower.includes('volunteer') || inputLower.includes('help others')) {
    return 'There are several volunteer opportunities nearby! The Red Cross needs volunteers for disaster relief, and local food banks always need help with distribution. Would you like specific contact information?'
  }
  if (isEmergencyMode) {
    return 'This is emergency mode. For immediate danger, call 911. I can help you find nearby emergency shelters, medical facilities, and safe locations. What specific emergency help do you need?'
  }
  
  return 'I\'m here to help you find community resources in Miami. I can assist with shelters, food banks, medical clinics, and volunteer opportunities. What specifically are you looking for today?'
}