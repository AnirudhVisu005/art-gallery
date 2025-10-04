'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { Artist, Artwork, ArtworkMedia } from '@/lib/supabase'
import { Users, Palette, Image, TrendingUp, Activity, Gavel } from 'lucide-react'

interface DashboardStats {
  totalArtists: number
  totalArtworks: number
  totalMedia: number
  totalAuctions: number
  liveAuctions: number
  recentArtists: Array<{ name: string; created_at: string }>
  recentArtworks: Array<{ title: string; created_at: string }>
  recentMedia: Array<{ url: string; created_at: string }>
  recentAuctions: Array<{ auction_id: number; status: string; created_at: string }>
}

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats>({
    totalArtists: 0,
    totalArtworks: 0,
    totalMedia: 0,
    totalAuctions: 0,
    liveAuctions: 0,
    recentArtists: [],
    recentArtworks: [],
    recentMedia: [],
    recentAuctions: []
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchDashboardData()
  }, [])

  const fetchDashboardData = async () => {
    try {
      setLoading(true)

      // Fetch total counts
      const [artistsResult, artworksResult, mediaResult, auctionsResult] = await Promise.all([
        supabase.from('artists').select('*', { count: 'exact', head: true }),
        supabase.from('artworks').select('*', { count: 'exact', head: true }),
        supabase.from('artwork_media').select('*', { count: 'exact', head: true }),
        supabase.from('auctions').select('*', { count: 'exact', head: true })
      ])

      // Fetch recent data
      const [recentArtistsResult, recentArtworksResult, recentMediaResult, recentAuctionsResult] = await Promise.all([
        supabase
          .from('artists')
          .select('name, created_at')
          .order('created_at', { ascending: false })
          .limit(3),
        supabase
          .from('artworks')
          .select('title, created_at')
          .order('created_at', { ascending: false })
          .limit(3),
        supabase
          .from('artwork_media')
          .select('url, created_at')
          .order('created_at', { ascending: false })
          .limit(3),
        supabase
          .from('auctions')
          .select('auction_id, status, created_at')
          .order('created_at', { ascending: false })
          .limit(3)
      ])

      // Count live auctions
      const liveAuctions = recentAuctionsResult.data?.filter(a => a.status === 'live').length || 0

      setStats({
        totalArtists: artistsResult.count || 0,
        totalArtworks: artworksResult.count || 0,
        totalMedia: mediaResult.count || 0,
        totalAuctions: auctionsResult.count || 0,
        liveAuctions,
        recentArtists: recentArtistsResult.data || [],
        recentArtworks: recentArtworksResult.data || [],
        recentMedia: recentMediaResult.data || [],
        recentAuctions: recentAuctionsResult.data || []
      })
    } catch (error) {
      console.error('Error fetching dashboard data:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-50 to-blue-100 flex items-center justify-center">
        <div className="text-center">
          <div className="loading-spinner mx-auto mb-4"></div>
          <p className="text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 to-blue-100 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">Dashboard</h1>
          <p className="text-gray-600">Welcome to your art gallery management system</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="card p-6">
            <div className="flex items-center">
              <div className="p-3 bg-blue-100 rounded-full mr-4">
                <Users className="h-8 w-8 text-blue-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">Total Artists</p>
                <p className="text-3xl font-bold text-gray-900">{stats.totalArtists}</p>
              </div>
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center">
              <div className="p-3 bg-purple-100 rounded-full mr-4">
                <Palette className="h-8 w-8 text-purple-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">Total Artworks</p>
                <p className="text-3xl font-bold text-gray-900">{stats.totalArtworks}</p>
              </div>
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center">
              <div className="p-3 bg-green-100 rounded-full mr-4">
                <Image className="h-8 w-8 text-green-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">Total Media</p>
                <p className="text-3xl font-bold text-gray-900">{stats.totalMedia}</p>
              </div>
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center">
              <div className="p-3 bg-red-100 rounded-full mr-4">
                <Gavel className="h-8 w-8 text-red-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">Total Auctions</p>
                <p className="text-3xl font-bold text-gray-900">{stats.totalAuctions}</p>
              </div>
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center">
              <div className="p-3 bg-orange-100 rounded-full mr-4">
                <Activity className="h-8 w-8 text-orange-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">Live Auctions</p>
                <p className="text-3xl font-bold text-orange-600">{stats.liveAuctions}</p>
              </div>
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center">
              <div className="p-3 bg-purple-100 rounded-full mr-4">
                <TrendingUp className="h-8 w-8 text-purple-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">Total Items</p>
                <p className="text-3xl font-bold text-gray-900">
                  {stats.totalArtists + stats.totalArtworks + stats.totalMedia + stats.totalAuctions}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Recent Artists */}
          <div className="card p-6">
            <div className="flex items-center mb-4">
              <Users className="h-5 w-5 text-blue-600 mr-2" />
              <h3 className="text-lg font-semibold text-gray-900">Recent Artists</h3>
            </div>
            <div className="space-y-3">
              {stats.recentArtists.length > 0 ? (
                stats.recentArtists.map((artist, index) => (
                  <div key={index} className="flex items-center justify-between">
                    <span className="text-gray-700">{artist.name}</span>
                    <span className="text-sm text-gray-500">
                      {artist.created_at ? new Date(artist.created_at).toLocaleDateString() : 'N/A'}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-gray-500 text-sm">No recent artists</p>
              )}
            </div>
          </div>

          {/* Recent Artworks */}
          <div className="card p-6">
            <div className="flex items-center mb-4">
              <Palette className="h-5 w-5 text-purple-600 mr-2" />
              <h3 className="text-lg font-semibold text-gray-900">Recent Artworks</h3>
            </div>
            <div className="space-y-3">
              {stats.recentArtworks.length > 0 ? (
                stats.recentArtworks.map((artwork, index) => (
                  <div key={index} className="flex items-center justify-between">
                    <span className="text-gray-700">{artwork.title}</span>
                    <span className="text-sm text-gray-500">
                      {artwork.created_at ? new Date(artwork.created_at).toLocaleDateString() : 'N/A'}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-gray-500 text-sm">No recent artworks</p>
              )}
            </div>
          </div>

          {/* Recent Media */}
          <div className="card p-6">
            <div className="flex items-center mb-4">
              <Image className="h-5 w-5 text-green-600 mr-2" />
              <h3 className="text-lg font-semibold text-gray-900">Recent Media</h3>
            </div>
            <div className="space-y-3">
              {stats.recentMedia.length > 0 ? (
                stats.recentMedia.map((media, index) => (
                  <div key={index} className="flex items-center justify-between">
                    <span className="text-gray-700 truncate">{media.url}</span>
                    <span className="text-sm text-gray-500">
                      {media.created_at ? new Date(media.created_at).toLocaleDateString() : 'N/A'}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-gray-500 text-sm">No recent media</p>
              )}
            </div>
          </div>
        </div>

        {/* Recent Auctions */}
        <div className="mt-8">
          <div className="card p-6">
            <div className="flex items-center mb-4">
              <Gavel className="h-5 w-5 text-red-600 mr-2" />
              <h3 className="text-lg font-semibold text-gray-900">Recent Auctions</h3>
            </div>
            <div className="space-y-3">
              {stats.recentAuctions && stats.recentAuctions.length > 0 ? (
                stats.recentAuctions.map((auction) => (
                  <div key={auction.auction_id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-b-0">
                    <div className="flex items-center">
                      <div className="w-2 h-2 bg-red-500 rounded-full mr-3"></div>
                      <div>
                        <p className="font-medium text-gray-900">Auction #{auction.auction_id}</p>
                        <p className="text-sm text-gray-500">
                          Status: <span className={`font-medium ${
                            auction.status === 'live' ? 'text-red-600' : 
                            auction.status === 'ended' ? 'text-gray-600' : 
                            'text-blue-600'
                          }`}>
                            {auction.status.toUpperCase()}
                          </span>
                        </p>
                      </div>
                    </div>
                    <span className="text-sm text-gray-500">
                      {auction.created_at ? new Date(auction.created_at).toLocaleDateString() : 'N/A'}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-gray-500 text-sm">No recent auctions</p>
              )}
            </div>
          </div>
        </div>

      </div>
    </div>
  )
}