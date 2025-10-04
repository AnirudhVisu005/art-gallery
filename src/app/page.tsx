'use client'

import { useState } from 'react'
import Navigation from '@/components/Navigation'
import Dashboard from '@/components/Dashboard'
import ArtistsManagement from '@/components/ArtistsManagement'
import ArtworksManagement from '@/components/ArtworksManagement'
import MediaManagement from '@/components/MediaManagement'
import AuctionManagement from '@/components/AuctionManagement'
import LiveAuctionDashboard from '@/components/LiveAuctionDashboard'
import LiveAuctionDetails from '@/components/LiveAuctionDetails'
import TestPage from '@/components/TestPage'

export default function Home() {
  const [activeTab, setActiveTab] = useState('dashboard')
  const [selectedAuctionId, setSelectedAuctionId] = useState<number | null>(null)

  const renderContent = () => {
    try {
      switch (activeTab) {
        case 'dashboard':
          return <Dashboard />
        case 'artists':
          return <ArtistsManagement />
        case 'artworks':
          return <ArtworksManagement />
        case 'media':
          return <MediaManagement />
        case 'auctions':
          return <AuctionManagement />
        case 'live-auctions':
          return selectedAuctionId ? (
            <LiveAuctionDetails 
              auctionId={selectedAuctionId} 
              onBack={() => setSelectedAuctionId(null)} 
            />
          ) : (
            <LiveAuctionDashboard 
              onViewAuctionDetails={setSelectedAuctionId} 
            />
          )
        default:
          return <Dashboard />
      }
    } catch (error) {
      console.error('Error rendering content:', error)
      return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-gray-900 mb-4">Art Gallery Admin</h1>
            <p className="text-gray-600 mb-4">Loading your admin panel...</p>
            <div className="loading-spinner mx-auto"></div>
          </div>
        </div>
      )
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation activeTab={activeTab} onTabChange={setActiveTab} />
      
      <main className="lg:ml-64">
        <div key={activeTab}>
          {renderContent()}
        </div>
      </main>
    </div>
  )
}
