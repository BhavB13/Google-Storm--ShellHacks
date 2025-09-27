import '../styles/globals.css'
import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import { AuthProvider } from '../contexts/AuthContext'
import { LocationProvider } from '../contexts/LocationContext'
import { LanguageProvider } from '../contexts/LanguageContext'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Google Storm - AI-Powered Community Help',
  description: 'Find shelters, food banks, clinics, and volunteer opportunities with AI assistance and real-time maps.',
  keywords: 'emergency, shelter, food bank, clinic, community, help, disaster relief, Miami, hurricane',
  authors: [{ name: 'Google Storm Team' }],
  metadataBase: new URL('https://google-storm.vercel.app'),
  openGraph: {
    title: 'Google Storm - AI-Powered Community Help',
    description: 'Your AI-powered navigator for community resources during emergencies and everyday challenges.',
    type: 'website',
    locale: 'en_US',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#2563eb' },
    { media: '(prefers-color-scheme: dark)', color: '#1e40af' }
  ]
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <script
          async
          src={`https://maps.googleapis.com/maps/api/js?key=${process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}&libraries=places,geometry`}
        />
      </head>
      <body className={inter.className}>
        <LanguageProvider>
          <AuthProvider>
            <LocationProvider>
              <div id="root">{children}</div>
              <div id="modal-root" />
            </LocationProvider>
          </AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  )
}