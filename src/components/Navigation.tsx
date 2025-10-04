'use client'

import { useState } from 'react'
import { 
  LayoutDashboard, 
  Users, 
  Palette, 
  Image, 
  Menu, 
  X,
  Settings,
  LogOut,
  Gavel,
  ChevronDown
} from 'lucide-react'

interface NavigationProps {
  activeTab: string
  onTabChange: (tab: string) => void
}

export default function Navigation({ activeTab, onTabChange }: NavigationProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [auctionDropdownOpen, setAuctionDropdownOpen] = useState(false)

  const tabs = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'artists', label: 'Artists', icon: Users },
    { id: 'artworks', label: 'Artworks', icon: Palette },
    { id: 'media', label: 'Media', icon: Image },
  ]

  const auctionTabs = [
    { id: 'auctions', label: 'Manage Auctions', icon: Gavel },
    { id: 'live-auctions', label: 'Live Auction Dashboard', icon: Gavel },
  ]

  const handleTabChange = (tabId: string) => {
    onTabChange(tabId)
    setIsOpen(false)
  }

  return (
    <>
      {/* Mobile Menu Button */}
      <button
        className="lg:hidden fixed top-4 left-4 z-50 p-3 bg-white rounded-lg shadow-lg"
        onClick={() => setIsOpen(!isOpen)}
      >
        {isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
      </button>

      {/* Mobile Overlay */}
      {isOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black bg-opacity-50 z-40"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Navigation Sidebar */}
      <nav
        className={`fixed left-0 top-0 h-full w-64 bg-white shadow-xl z-50 transform transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0`}
      >
        <div className="p-6">
          {/* Logo */}
          <div className="mb-8">
            <h1 className="text-2xl font-bold text-gray-900">Art Gallery</h1>
            <p className="text-sm text-gray-600">Admin Panel</p>
          </div>

          {/* Navigation Items */}
          <div className="space-y-2">
            {tabs.map((tab) => {
              const Icon = tab.icon
              const isActive = activeTab === tab.id
              
              return (
                <button
                  key={tab.id}
                  className={`w-full flex items-center px-4 py-3 rounded-lg text-left transition-colors ${
                    isActive
                      ? 'bg-blue-100 text-blue-700'
                      : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                  }`}
                  onClick={() => handleTabChange(tab.id)}
                >
                  <Icon className={`h-5 w-5 mr-3 ${isActive ? 'text-blue-600' : 'text-gray-500'}`} />
                  <span className="font-medium">{tab.label}</span>
                  {isActive && (
                    <div className="ml-auto w-2 h-2 bg-blue-600 rounded-full" />
                  )}
                </button>
              )
            })}

            {/* Live Auctions Dropdown */}
            <div className="relative">
              <button
                className={`w-full flex items-center justify-between px-4 py-3 rounded-lg text-left transition-colors ${
                  activeTab === 'auctions' || activeTab === 'live-auctions'
                    ? 'bg-red-100 text-red-700'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                }`}
                onClick={() => setAuctionDropdownOpen(!auctionDropdownOpen)}
              >
                <div className="flex items-center">
                  <Gavel className={`h-5 w-5 mr-3 ${activeTab === 'auctions' || activeTab === 'live-auctions' ? 'text-red-600' : 'text-gray-500'}`} />
                  <span className="font-medium">Live Auctions</span>
                </div>
                <ChevronDown className={`h-4 w-4 transition-transform ${auctionDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {auctionDropdownOpen && (
                <div className="ml-4 mt-2 space-y-1">
                  {auctionTabs.map((tab) => {
                    const Icon = tab.icon
                    const isActive = activeTab === tab.id
                    
                    return (
                      <button
                        key={tab.id}
                        className={`w-full flex items-center px-4 py-2 rounded-lg text-left transition-colors text-sm ${
                          isActive
                            ? 'bg-red-100 text-red-700'
                            : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                        }`}
                        onClick={() => {
                          handleTabChange(tab.id)
                          setAuctionDropdownOpen(false)
                        }}
                      >
                        <Icon className={`h-4 w-4 mr-3 ${isActive ? 'text-red-600' : 'text-gray-500'}`} />
                        <span className="font-medium">{tab.label}</span>
                        {isActive && (
                          <div className="ml-auto w-2 h-2 bg-red-600 rounded-full" />
                        )}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Bottom Actions */}
          <div className="mt-8 pt-6 border-t border-gray-200">
            <button className="w-full flex items-center px-4 py-3 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors">
              <Settings className="h-5 w-5 mr-3" />
              <span className="font-medium">Settings</span>
            </button>
            
            <button className="w-full flex items-center px-4 py-3 rounded-lg text-red-600 hover:bg-red-100 transition-colors mt-2">
              <LogOut className="h-5 w-5 mr-3" />
              <span className="font-medium">Logout</span>
            </button>
          </div>
        </div>
      </nav>

      {/* Desktop Spacer */}
      <div className="hidden lg:block w-64" />
    </>
  )
}