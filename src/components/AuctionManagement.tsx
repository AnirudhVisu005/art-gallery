'use client'

import { useState, useEffect } from 'react'
import { supabase, Auction, Artwork, auctionQueries } from '@/lib/supabase'
import { Plus, Edit2, Trash2, Eye, Save, X, Gavel, Clock, DollarSign } from 'lucide-react'
import { 
  getAuctionStatusByTime, 
  shouldUpdateAuctionStatus, 
  updateAuctionStatusByTime,
  checkAndUpdateAllAuctionStatuses,
  formatTimeRemaining,
  getTimeUntilStart
} from '@/lib/utils'

type ViewMode = 'preview' | 'create' | 'edit'

export default function AuctionManagement() {
  const [auctions, setAuctions] = useState<Auction[]>([])
  const [artworks, setArtworks] = useState<Artwork[]>([])
  const [loading, setLoading] = useState(true)
  const [viewMode, setViewMode] = useState<ViewMode>('preview')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [formData, setFormData] = useState<Partial<Auction>>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [countdown, setCountdown] = useState<number | null>(null)
  const [isStartingAuction, setIsStartingAuction] = useState(false)

  const fetchData = async () => {
    try {
      setLoading(true)
      
      // Fetch auctions with artwork details
      const { data: auctionsData, error: auctionsError } = await supabase
        .from('auctions')
        .select(`
          *,
          artworks!inner (
            title,
            artists!inner (
              name
            )
          )
        `)
        .order('created_at', { ascending: false })

      if (auctionsError) throw auctionsError

      // Fetch available artworks (not sold)
      const { data: artworksData, error: artworksError } = await auctionQueries.getAvailableArtworks()

      if (artworksError) throw artworksError

      setAuctions(auctionsData || [])
      setArtworks(artworksData || [])
    } catch (error) {
      console.error('Error fetching data:', error)
      setError('Failed to fetch data')
    } finally {
      setLoading(false)
    }
  }

  const checkAndUpdateAuctionStatuses = async () => {
    try {
      const { updated, errors } = await checkAndUpdateAllAuctionStatuses()
      
      if (updated > 0) {
        // Refresh data to show updated statuses
        await fetchData()
        
        if (errors.length === 0) {
          setSuccess(`${updated} auction(s) status updated automatically`)
          setTimeout(() => setSuccess(null), 3000)
        }
      }
      
      if (errors.length > 0) {
        console.warn('Some auction status updates failed:', errors)
      }
    } catch (error) {
      console.error('Error checking auction statuses:', error)
    }
  }

  useEffect(() => {
    fetchData()
    
    // Set up automatic status checking every 30 seconds
    const statusCheckInterval = setInterval(async () => {
      await checkAndUpdateAuctionStatuses()
    }, 30000)

    return () => clearInterval(statusCheckInterval)
  }, [])

  const handleCreate = () => {
    setViewMode('create')
    setFormData({
      status: 'upcoming',
      start_price: 0,
      min_increment: 10,
      start_time: new Date().toISOString().slice(0, 16),
      end_time: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 16)
    })
    setError(null)
    setSuccess(null)
  }

  const handleEdit = (auction: Auction) => {
    setViewMode('edit')
    setEditingId(auction.auction_id)
    setFormData(auction)
    setError(null)
    setSuccess(null)
  }

  const handlePreview = () => {
    setViewMode('preview')
    setEditingId(null)
    setFormData({})
    setError(null)
    setSuccess(null)
  }

  const handleSave = async () => {
    try {
      setSaving(true)
      setError(null)

      // If status is 'live', start countdown before creating auction
      if (formData.status === 'live') {
        setIsStartingAuction(true)
        setCountdown(10)
        
        // Wait for countdown to complete
        await new Promise(resolve => {
          let currentCount = 10
          const countdownInterval = setInterval(() => {
            currentCount -= 1
            setCountdown(currentCount)
            
            if (currentCount <= 0) {
              clearInterval(countdownInterval)
              resolve(true)
            }
          }, 1000)
        })

        // Set start time to now for live auctions
        const now = new Date()
        formData.start_time = now.toISOString()
      }

      if (viewMode === 'create') {
        const { data, error } = await auctionQueries.createAuction({
          ...formData,
          created_by_admin_id: 1 // Demo admin ID
        } as Omit<Auction, 'auction_id' | 'created_at'>)

        if (error) {
          if (error.code === 'ARTWORK_NOT_AVAILABLE') {
            setError(error.message)
          } else {
            throw error
          }
          return
        }
        
        // Fetch the created auction with full details
        const { data: createdAuction, error: fetchError } = await supabase
          .from('auctions')
          .select(`
            *,
            artworks!inner (
              title,
              artists!inner (
                name
              )
            )
          `)
          .eq('auction_id', data?.[0]?.auction_id)
          .single()

        if (fetchError) throw fetchError
        
        setAuctions(prev => [createdAuction, ...prev])
        setSuccess('Auction created successfully!')
      } else if (viewMode === 'edit' && editingId) {
        // Check if artwork is still available for auction (if artwork_id changed)
        if (formData.artwork_id) {
          const { data: artwork, error: artworkError } = await supabase
            .from('artworks')
            .select('status, title')
            .eq('artwork_id', formData.artwork_id)
            .single()

          if (artworkError) throw artworkError

          if (artwork.status !== 'available') {
            setError(`Cannot update auction. Artwork "${artwork.title}" status is "${artwork.status}". Only available artworks can be auctioned.`)
            return
          }
        }

        const { error } = await supabase
          .from('auctions')
          .update(formData)
          .eq('auction_id', editingId)

        if (error) throw error

        setAuctions(prev => prev.map(auction => 
          auction.auction_id === editingId ? { ...auction, ...formData } : auction
        ))
        setSuccess('Auction updated successfully!')
      }

      setTimeout(() => {
        setViewMode('preview')
        setEditingId(null)
        setFormData({})
        setSuccess(null)
        setIsStartingAuction(false)
        setCountdown(null)
      }, 2000)

    } catch (error) {
      console.error('Error saving auction:', error)
      setError(`Failed to save auction: ${error instanceof Error ? error.message : 'Unknown error'}`)
      setIsStartingAuction(false)
      setCountdown(null)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this auction?')) return

    try {
      const { error } = await supabase
        .from('auctions')
        .delete()
        .eq('auction_id', id)

      if (error) throw error

      setAuctions(prev => prev.filter(auction => auction.auction_id !== id))
      setSuccess('Auction deleted successfully!')
    } catch (error) {
      console.error('Error deleting auction:', error)
      setError('Failed to delete auction')
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'live': return 'text-red-600 bg-red-100'
      case 'ended': return 'text-gray-600 bg-gray-100'
      case 'cancelled': return 'text-red-600 bg-red-100'
      case 'upcoming': return 'text-blue-600 bg-blue-100'
      default: return 'text-gray-600 bg-gray-100'
    }
  }

  const getDisplayStatus = (auction: Auction) => {
    const timeBasedStatus = getAuctionStatusByTime(auction)
    return timeBasedStatus
  }

  const getStatusDisplayText = (auction: Auction) => {
    const timeBasedStatus = getAuctionStatusByTime(auction)
    const currentStatus = auction.status
    
    // If the time-based status differs from stored status, show both
    if (timeBasedStatus !== currentStatus) {
      return `${timeBasedStatus.toUpperCase()} (was ${currentStatus.toUpperCase()})`
    }
    
    return timeBasedStatus.toUpperCase()
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 to-pink-100 flex items-center justify-center">
        <div className="text-center">
          <div className="loading-spinner mx-auto mb-4"></div>
          <p className="text-gray-600">Loading auctions...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-pink-100 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl font-bold text-gray-900 mb-2">Manage Auctions</h1>
              <p className="text-gray-600">Create, edit, and manage auction events</p>
              <p className="text-sm text-gray-500 mt-1">
                Status updates automatically based on start/end times
              </p>
            </div>
            <div className="flex gap-3">
              <button
                className={`btn-primary flex items-center gap-2 ${
                  viewMode === 'preview' ? 'bg-purple-600' : 'bg-gray-600'
                }`}
                onClick={handlePreview}
              >
                <Eye className="h-4 w-4" />
                Preview
              </button>
              <button
                className="btn-success flex items-center gap-2"
                onClick={handleCreate}
              >
                <Plus className="h-4 w-4" />
                Create Auction
              </button>
            </div>
          </div>
        </div>

        {/* Alerts */}
        {error && (
          <div className="mb-6 p-4 bg-red-100 border border-red-400 text-red-700 rounded-lg">
            {error}
          </div>
        )}
        {success && (
          <div className="mb-6 p-4 bg-green-100 border border-green-400 text-green-700 rounded-lg">
            {success}
          </div>
        )}

        {/* Create/Edit Form */}
        {(viewMode === 'create' || viewMode === 'edit') && (
          <div className="card p-6 mb-8">
            <h2 className="text-2xl font-semibold mb-6">
              {viewMode === 'create' ? 'Create New Auction' : 'Edit Auction'}
            </h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Artwork *
                </label>
                <select
                  className="input-field"
                  value={formData.artwork_id || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, artwork_id: parseInt(e.target.value) }))}
                >
                  <option value="">Select an available artwork</option>
                  {artworks.map(artwork => (
                    <option key={artwork.artwork_id} value={artwork.artwork_id}>
                      {artwork.title} - Available
                    </option>
                  ))}
                </select>
                <p className="text-sm text-gray-500 mt-1">
                  Only artworks with status "available" can be auctioned. Sold artworks are not shown.
                </p>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Status
                </label>
                <select
                  className="input-field"
                  value={formData.status || 'upcoming'}
                  onChange={(e) => setFormData(prev => ({ ...prev, status: e.target.value as any }))}
                >
                  <option value="upcoming">Upcoming</option>
                  <option value="live">Live</option>
                </select>
                <p className="text-xs text-gray-500 mt-1">
                  {formData.status === 'live' 
                    ? 'Live auctions start immediately after countdown' 
                    : 'Status will automatically update based on start/end times'
                  }
                </p>
              </div>
              
              {/* Only show Start Time if status is not 'live' */}
              {formData.status !== 'live' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Start Time
                  </label>
                  <input
                    type="datetime-local"
                    className="input-field"
                    value={formData.start_time || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, start_time: e.target.value }))}
                  />
                </div>
              )}
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  End Time
                </label>
                <input
                  type="datetime-local"
                  className="input-field"
                  value={formData.end_time || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, end_time: e.target.value }))}
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Start Price *
                </label>
                <input
                  type="number"
                  step="0.01"
                  className="input-field"
                  value={formData.start_price || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, start_price: parseFloat(e.target.value) }))}
                  placeholder="Enter starting price"
                />
              </div>
              
              {/* Reserve price removed: auctions are no-reserve by default */}
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Minimum Increment *
                </label>
                <input
                  type="number"
                  step="0.01"
                  className="input-field"
                  value={formData.min_increment || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, min_increment: parseFloat(e.target.value) }))}
                  placeholder="Enter minimum bid increment"
                />
              </div>
            </div>
            
            {/* Countdown Display for Live Auctions */}
            {isStartingAuction && countdown !== null && (
              <div className="mt-6 p-6 bg-red-50 border border-red-200 rounded-lg text-center">
                <div className="flex flex-col items-center gap-4">
                  <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center">
                    <Clock className="h-8 w-8 text-red-600 animate-pulse" />
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-red-800 mb-2">Auction Starting Soon!</h3>
                    <div className="text-4xl font-bold text-red-600">
                      {countdown}
                    </div>
                  </div>
                </div>
              </div>
            )}
            
            <div className="flex gap-3 mt-6">
              <button
                className="btn-primary flex items-center gap-2"
                onClick={handleSave}
                disabled={saving || !formData.artwork_id || !formData.start_price || !formData.min_increment || isStartingAuction}
              >
                {saving ? (
                  <div className="loading-spinner" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {isStartingAuction ? 'Starting Auction...' : saving ? 'Saving...' : 'Save Auction'}
              </button>
              
              <button
                className="btn-secondary flex items-center gap-2"
                onClick={handlePreview}
              >
                <X className="h-4 w-4" />
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Auctions Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
          {auctions.map((auction) => {
            const displayStatus = getDisplayStatus(auction)
            const statusText = getStatusDisplayText(auction)
            
            return (
              <div
                key={auction.auction_id}
                className="card p-6 hover:shadow-lg transition-shadow"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center">
                    <div className="p-3 bg-purple-100 rounded-full mr-4">
                      <Gavel className="h-6 w-6 text-purple-600" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">
                        #{auction.auction_id}
                      </h3>
                      <p className="text-sm text-gray-600">{auction.artworks?.title || 'Unknown Artwork'}</p>
                    </div>
                  </div>
                  
                  {viewMode === 'preview' && (
                    <div className="flex gap-2">
                      <button
                        className="p-2 text-purple-600 hover:bg-purple-100 rounded-lg transition-colors"
                        onClick={() => handleEdit(auction)}
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        className="p-2 text-red-600 hover:bg-red-100 rounded-lg transition-colors"
                        onClick={() => handleDelete(auction.auction_id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
                
                <div className="space-y-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-gray-500">Status:</span>
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(displayStatus)}`}>
                      {statusText}
                    </span>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="text-gray-500">Start Price:</span>
                    <span className="font-medium text-green-600">
                      ${auction.start_price.toLocaleString()}
                    </span>
                  </div>
                  
                  {auction.highest_bid_amount && (
                    <div className="flex items-center justify-between">
                      <span className="text-gray-500">Highest Bid:</span>
                      <span className="font-medium text-green-600">
                        ${auction.highest_bid_amount.toLocaleString()}
                      </span>
                    </div>
                  )}
                  
                  <div className="flex items-center justify-between">
                    <span className="text-gray-500">Start Time:</span>
                    <span className="text-gray-700">
                      {new Date(auction.start_time).toLocaleString()}
                    </span>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="text-gray-500">End Time:</span>
                    <span className="text-gray-700">
                      {new Date(auction.end_time).toLocaleString()}
                    </span>
                  </div>
                  
                  {displayStatus === 'upcoming' && (
                    <div className="flex items-center justify-between">
                      <span className="text-gray-500">Time Until Start:</span>
                      <span className="text-blue-600 font-medium">
                        {getTimeUntilStart(auction.start_time)}
                      </span>
                    </div>
                  )}
                  
                  {displayStatus === 'live' && (
                    <div className="flex items-center justify-between">
                      <span className="text-gray-500">Time Remaining:</span>
                      <span className="text-red-600 font-medium">
                        {formatTimeRemaining(auction.end_time)}
                      </span>
                    </div>
                  )}
                  
                  {displayStatus === 'ended' && (
                    <div className="flex items-center justify-between">
                      <span className="text-gray-500">Status:</span>
                      <span className="text-gray-600 font-medium">
                        Auction Ended
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {auctions.length === 0 && (
          <div className="text-center py-12">
            <Gavel className="h-16 w-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-600 mb-2">No auctions found</h3>
            <p className="text-gray-500">Create your first auction to get started</p>
          </div>
        )}
      </div>
    </div>
  )
}
