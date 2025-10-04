'use client'

import { useState, useEffect } from 'react'
import { supabase, Auction, Bid } from '@/lib/supabase'
import { ArrowLeft, Clock, DollarSign, Users, Pause, Play, Square, AlertTriangle, Gavel, TrendingUp } from 'lucide-react'
import { 
  getAuctionStatusByTime, 
  shouldUpdateAuctionStatus, 
  updateAuctionStatusByTime,
  formatTimeRemaining,
  getTimeUntilStart
} from '@/lib/utils'

interface LiveAuctionDetailsProps {
  auctionId: number
  onBack: () => void
}

export default function LiveAuctionDetails({ auctionId, onBack }: LiveAuctionDetailsProps) {
  const [auction, setAuction] = useState<Auction | null>(null)
  const [bids, setBids] = useState<Bid[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [timeRemaining, setTimeRemaining] = useState('')
  const [isPaused, setIsPaused] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)

  const fetchAuctionDetails = async () => {
    try {
      // Fetch auction details
      const { data: auctionData, error: auctionError } = await supabase
        .from('auctions')
        .select(`
          *,
          artworks (
            title,
            description,
            artists (
              name
            )
          )
        `)
        .eq('auction_id', auctionId)
        .single()

      if (auctionError) throw auctionError

      // Fetch bids
      const { data: bidsData, error: bidsError } = await supabase
        .from('bids')
        .select(`
          *,
          user_profiles (
            full_name
          )
        `)
        .eq('auction_id', auctionId)
        .order('bid_time', { ascending: false })

      if (bidsError) throw bidsError

      setAuction(auctionData)
      setBids(bidsData || [])
      setIsPaused(auctionData?.status === 'paused')
    } catch (error) {
      console.error('Error fetching auction details:', error)
      setError('Failed to fetch auction details')
    } finally {
      setLoading(false)
    }
  }

  const updateTimeRemaining = () => {
    if (!auction) return

    const displayStatus = getAuctionStatusByTime(auction)
    
    if (displayStatus === 'upcoming') {
      setTimeRemaining(getTimeUntilStart(auction.start_time))
    } else if (displayStatus === 'live') {
      setTimeRemaining(formatTimeRemaining(auction.end_time))
    } else {
      setTimeRemaining('Ended')
    }
  }

  useEffect(() => {
    fetchAuctionDetails()
    // Set up real-time updates every 2 seconds
    const interval = setInterval(async () => {
      // Check and update auction status first
      await updateAuctionStatusByTime(auctionId)
      fetchAuctionDetails()
      updateTimeRemaining()
      
      // Stop monitoring if auction is ended or cancelled
      if (auction) {
        const displayStatus = getAuctionStatusByTime(auction)
        if (displayStatus === 'ended' || auction.status === 'cancelled') {
          clearInterval(interval)
          setTimeRemaining(displayStatus === 'ended' ? 'Auction Ended' : 'Auction Cancelled')
        }
      }
    }, 2000)
    return () => clearInterval(interval)
  }, [auctionId, auction])

  // Auto-return to dashboard when auction ends or is cancelled
  useEffect(() => {
    if (!auction) return
    const status = getAuctionStatusByTime(auction)
    if (status === 'ended' || auction.status === 'cancelled') {
      const timeout = setTimeout(() => {
        onBack()
      }, 1500)
      return () => clearTimeout(timeout)
    }
  }, [auction])

  const getDisplayStatus = (auction: Auction) => {
    // For paused auctions, return the database status
    if (auction.status === 'paused') {
      return 'paused'
    }
    return getAuctionStatusByTime(auction)
  }

  const getStatusDisplayText = (auction: Auction) => {
    const timeBasedStatus = getAuctionStatusByTime(auction)
    const currentStatus = auction.status
    
    // For paused auctions, always show the database status
    if (currentStatus === 'paused') {
      return 'PAUSED'
    }
    
    // If the time-based status differs from stored status, show both
    if (timeBasedStatus !== currentStatus) {
      return `${timeBasedStatus.toUpperCase()} (was ${currentStatus.toUpperCase()})`
    }
    
    return timeBasedStatus.toUpperCase()
  }

  const handleAuctionAction = async (action: string) => {
    if (!auction || actionLoading) return

    try {
      setActionLoading(true)
      
      // Add confirmation for destructive actions
      if (action === 'end' || action === 'cancel') {
        const confirmMessage = action === 'end' 
          ? 'Are you sure you want to end this auction? This action cannot be undone.'
          : 'Are you sure you want to cancel this auction? This action cannot be undone.'
        
        if (!confirm(confirmMessage)) {
          setActionLoading(false)
          return
        }
      }

      let newStatus = auction.status
      let successMessage = ''

      switch (action) {
        case 'pause':
          newStatus = 'paused'
          successMessage = 'Auction paused successfully'
          break
        case 'resume':
          newStatus = 'live'
          successMessage = 'Auction resumed successfully'
          break
        case 'end':
          await endAuctionWithWinner(auctionId)
          successMessage = 'Auction ended successfully'
          break
        case 'cancel':
          await cancelAuction(auctionId)
          successMessage = 'Auction cancelled successfully'
          break
        case 'extend':
          // Extend by 10 minutes
          const newEndTime = new Date(auction.end_time)
          newEndTime.setMinutes(newEndTime.getMinutes() + 10)
          
          await supabase
            .from('auctions')
            .update({ 
              status: 'live',
              end_time: newEndTime.toISOString()
            })
            .eq('auction_id', auctionId)
          
          fetchAuctionDetails()
          setSuccess('Auction extended by 10 minutes')
          setTimeout(() => setSuccess(null), 3000)
          setActionLoading(false)
          return
      }

      await supabase
        .from('auctions')
        .update({ status: newStatus })
        .eq('auction_id', auctionId)

      fetchAuctionDetails()
      
      // Show success message
      setSuccess(successMessage)
      setTimeout(() => setSuccess(null), 3000)
      
    } catch (error) {
      console.error('Error updating auction:', error)
      setError(`Failed to ${action} auction: ${error instanceof Error ? error.message : 'Unknown error'}`)
      setTimeout(() => setError(null), 5000)
    } finally {
      setActionLoading(false)
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'live': return 'text-red-600 bg-red-100'
      case 'paused': return 'text-yellow-600 bg-yellow-100'
      case 'ended': return 'text-gray-600 bg-gray-100'
      case 'cancelled': return 'text-red-600 bg-red-100'
      case 'upcoming': return 'text-blue-600 bg-blue-100'
      default: return 'text-gray-600 bg-gray-100'
    }
  }

  const formatBidTime = (bidTime: string) => {
    return new Date(bidTime).toLocaleTimeString()
  }

  const endAuctionWithWinner = async (auctionId: number) => {
    try {
      console.log('Ending auction:', auctionId)
      
      // Get the highest bid (winner)
      const { data: highestBid, error: bidError } = await supabase
        .from('bids')
        .select('user_id, amount')
        .eq('auction_id', auctionId)
        .order('amount', { ascending: false })
        .order('bid_time', { ascending: true })
        .limit(1)
        .single()

      console.log('Highest bid:', highestBid, 'Error:', bidError)

      if (bidError && bidError.code !== 'PGRST116') {
        throw bidError
      }

      // Update auction status to ended
      const { error: updateError } = await supabase
        .from('auctions')
        .update({ status: 'ended' })
        .eq('auction_id', auctionId)

      if (updateError) {
        console.error('Error updating auction status:', updateError)
        throw updateError
      }

      console.log('Auction status updated to ended')

      // Update artwork status based on whether there's a winner
      const { data: auctionData, error: auctionError } = await supabase
        .from('auctions')
        .select('artwork_id')
        .eq('auction_id', auctionId)
        .single()

      if (auctionError) {
        console.error('Error fetching auction artwork:', auctionError)
      } else if (auctionData) {
        const newArtworkStatus = highestBid ? 'sold' : 'available'
        const { error: artworkError } = await supabase
          .from('artworks')
          .update({ status: newArtworkStatus })
          .eq('artwork_id', auctionData.artwork_id)

        if (artworkError) {
          console.error(`Error updating artwork status to ${newArtworkStatus}:`, artworkError)
        } else {
          console.log(`Artwork status updated to ${newArtworkStatus}`)
        }
      }

      // If there's a winner, create an order
      if (highestBid) {
        console.log('Creating order for winner:', highestBid)
        
        const { data: auctionData, error: auctionError } = await supabase
          .from('auctions')
          .select('artwork_id')
          .eq('auction_id', auctionId)
          .single()

        console.log('Auction data:', auctionData, 'Error:', auctionError)

        if (auctionError) {
          console.error('Error getting auction data:', auctionError)
          throw auctionError
        }

        if (auctionData) {
          const { data: orderData, error: orderError } = await supabase
            .from('orders')
            .insert({
              auction_id: auctionId,
              artwork_id: auctionData.artwork_id,
              winner_user_id: highestBid.user_id,
              final_price: highestBid.amount,
              payment_status: 'pending'
            })
            .select()

          console.log('Order created:', orderData, 'Error:', orderError)

          if (orderError) {
            console.error('Error creating order:', orderError)
            throw orderError
          }

          // Mark artwork as sold
          const { error: artworkUpdateError } = await supabase
            .from('artworks')
            .update({ status: 'sold' })
            .eq('artwork_id', auctionData.artwork_id)

          if (artworkUpdateError) {
            console.error('Error updating artwork status:', artworkUpdateError)
            // Don't throw here as the order was created successfully
          } else {
            console.log('Artwork marked as sold:', auctionData.artwork_id)
          }
        }
      } else {
        console.log('No bids found for auction:', auctionId)
      }

      // Refresh auction data
      fetchAuctionDetails()
    } catch (error) {
      console.error('Error ending auction:', error)
      throw error
    }
  }

  const cancelAuction = async (auctionId: number) => {
    try {
      // Get artwork_id before cancelling
      const { data: auctionData, error: auctionError } = await supabase
        .from('auctions')
        .select('artwork_id')
        .eq('auction_id', auctionId)
        .single()

      if (auctionError) {
        console.error('Error getting auction data:', auctionError)
        throw auctionError
      }

      // Update auction status to cancelled
      const { error: updateError } = await supabase
        .from('auctions')
        .update({ status: 'cancelled' })
        .eq('auction_id', auctionId)

      if (updateError) throw updateError

      // Mark artwork as available again
      if (auctionData) {
        const { error: artworkUpdateError } = await supabase
          .from('artworks')
          .update({ status: 'available' })
          .eq('artwork_id', auctionData.artwork_id)

        if (artworkUpdateError) {
          console.error('Error updating artwork status:', artworkUpdateError)
          // Don't fail the cancellation if artwork update fails
        } else {
          console.log('Artwork marked as available:', auctionData.artwork_id)
        }
      }

      // Refresh auction data
      fetchAuctionDetails()
    } catch (error) {
      console.error('Error cancelling auction:', error)
      throw error
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-50 to-orange-100 flex items-center justify-center">
        <div className="text-center">
          <div className="loading-spinner mx-auto mb-4"></div>
          <p className="text-gray-600">Loading auction details...</p>
        </div>
      </div>
    )
  }

  if (error || !auction) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-50 to-orange-100 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Auction Not Found</h2>
          <p className="text-gray-600 mb-6">{error || 'The requested auction could not be found.'}</p>
          <button
            className="btn-primary flex items-center gap-2 mx-auto"
            onClick={onBack}
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-red-50 to-orange-100 p-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <button
            className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4"
            onClick={onBack}
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Live Auctions
          </button>
          
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl font-bold text-gray-900 mb-2">
                Live Auction #{auction.auction_id}
              </h1>
              <p className="text-gray-600">{auction.artworks?.title || 'Unknown Artwork'}</p>
            </div>
            
            <div className="flex items-center gap-4">
              <div className="text-right">
                <div className="flex items-center gap-2 mb-2">
                  <div className={`w-3 h-3 rounded-full ${getDisplayStatus(auction) === 'live' ? 'bg-red-500 animate-pulse' : 'bg-gray-400'}`}></div>
                  <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(getDisplayStatus(auction))}`}>
                    {getStatusDisplayText(auction)}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Clock className="h-4 w-4" />
                  <span className={getDisplayStatus(auction) === 'live' ? 'text-red-600 font-medium' : 'text-gray-600'}>
                    {timeRemaining}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-6 p-4 bg-red-100 border border-red-400 text-red-700 rounded-lg">
            {error}
          </div>
        )}

        {/* Success Alert */}
        {success && (
          <div className="mb-6 p-4 bg-green-100 border border-green-400 text-green-700 rounded-lg">
            {success}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column - Auction Info & Bids */}
          <div className="lg:col-span-2 space-y-6">
            {/* Artwork Info */}
            <div className="card p-6">
              <h3 className="text-xl font-semibold mb-4">Artwork Information</h3>
              <div className="space-y-3">
                <div>
                  <span className="font-medium text-gray-700">Title:</span>
                  <p className="text-gray-900">{auction.artworks?.title || 'Unknown'}</p>
                </div>
                <div>
                  <span className="font-medium text-gray-700">Artist:</span>
                  <p className="text-gray-900">{auction.artworks?.artists?.name || 'Unknown'}</p>
                </div>
                <div>
                  <span className="font-medium text-gray-700">Description:</span>
                  <p className="text-gray-900">{auction.artworks?.description || 'No description available'}</p>
                </div>
              </div>
            </div>

            {/* Auction Details */}
            <div className="card p-6">
              <h3 className="text-xl font-semibold mb-4">Auction Details</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <span className="font-medium text-gray-700">Start Price:</span>
                  <p className="text-2xl font-bold text-green-600">${auction.start_price.toLocaleString()}</p>
                </div>
                <div>
                  <span className="font-medium text-gray-700">Current Highest Bid:</span>
                  <p className="text-2xl font-bold text-green-600">
                    ${(auction.highest_bid_amount || auction.start_price).toLocaleString()}
                  </p>
                </div>
                <div>
                  <span className="font-medium text-gray-700">Minimum Increment:</span>
                  <p className="text-lg text-gray-900">${auction.min_increment.toLocaleString()}</p>
                </div>
                {/* Reserve price removed - no-reserve auctions */}
                <div>
                  <span className="font-medium text-gray-700">Start Time:</span>
                  <p className="text-gray-900">{new Date(auction.start_time).toLocaleString()}</p>
                </div>
                <div>
                  <span className="font-medium text-gray-700">End Time:</span>
                  <p className="text-gray-900">{new Date(auction.end_time).toLocaleString()}</p>
                </div>
              </div>
            </div>

            {/* Live Bids Feed */}
            <div className="card p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-semibold">Live Bids Feed</h3>
                <div className="flex items-center gap-2 text-sm text-gray-500">
                  <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
                  <span>Live updates</span>
                </div>
              </div>
              
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {bids.length > 0 ? (
                  bids.map((bid, index) => (
                    <div
                      key={bid.bid_id}
                      className={`p-4 rounded-lg border ${
                        index === 0 ? 'bg-green-50 border-green-200' : 'bg-gray-50 border-gray-200'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium text-gray-900">
                            {bid.user_profiles?.full_name || 'Anonymous'}
                          </p>
                          <p className="text-sm text-gray-500">
                            {formatBidTime(bid.bid_time)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-lg font-bold text-green-600">
                            ${bid.amount.toLocaleString()}
                          </p>
                          {index === 0 && (
                            <span className="text-xs text-green-600 font-medium">HIGHEST BID</span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8">
                    <Gavel className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500">No bids placed yet</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column - Admin Controls */}
          <div className="space-y-6">
            {/* Admin Controls */}
            <div className="card p-6">
              <h3 className="text-xl font-semibold mb-4">Admin Controls</h3>
              <div className="space-y-3">
                {getDisplayStatus(auction) === 'live' ? (
                  <>
                    <button
                      className={`w-full btn-secondary flex items-center justify-center gap-2 ${actionLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
                      onClick={() => handleAuctionAction('pause')}
                      disabled={actionLoading}
                    >
                      {actionLoading ? (
                        <div className="h-4 w-4 border-2 border-gray-600 border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <Pause className="h-4 w-4" />
                      )}
                      Pause Auction
                    </button>
                    <button
                      className={`w-full btn-warning flex items-center justify-center gap-2 ${actionLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
                      onClick={() => handleAuctionAction('extend')}
                      disabled={actionLoading}
                    >
                      {actionLoading ? (
                        <div className="h-4 w-4 border-2 border-yellow-600 border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <Clock className="h-4 w-4" />
                      )}
                      Extend 10 Minutes
                    </button>
                    <button
                      className={`w-full btn-danger flex items-center justify-center gap-2 ${actionLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
                      onClick={() => handleAuctionAction('end')}
                      disabled={actionLoading}
                    >
                      {actionLoading ? (
                        <div className="h-4 w-4 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <Square className="h-4 w-4" />
                      )}
                      End Auction
                    </button>
                  </>
                ) : auction.status === 'paused' ? (
                  <button
                    className={`w-full btn-success flex items-center justify-center gap-2 ${actionLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
                    onClick={() => handleAuctionAction('resume')}
                    disabled={actionLoading}
                  >
                    {actionLoading ? (
                      <div className="h-4 w-4 border-2 border-green-600 border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Play className="h-4 w-4" />
                    )}
                    Resume Auction
                  </button>
                ) : null}
                
                <button
                  className={`w-full btn-danger flex items-center justify-center gap-2 ${actionLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
                  onClick={() => handleAuctionAction('cancel')}
                  disabled={actionLoading}
                >
                  {actionLoading ? (
                    <div className="h-4 w-4 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <AlertTriangle className="h-4 w-4" />
                  )}
                  Cancel Auction
                </button>
              </div>
            </div>

            {/* Auction Statistics */}
            <div className="card p-6">
              <h3 className="text-xl font-semibold mb-4">Auction Statistics</h3>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">Total Bids:</span>
                  <span className="font-bold text-blue-600">{bids.length}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">Unique Bidders:</span>
                  <span className="font-bold text-blue-600">
                    {new Set(bids.map(bid => bid.user_id)).size}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">Bid Range:</span>
                  <span className="font-bold text-blue-600">
                    ${auction.start_price.toLocaleString()} - ${(auction.highest_bid_amount || auction.start_price).toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">Average Bid:</span>
                  <span className="font-bold text-blue-600">
                    ${bids.length > 0 ? Math.round(bids.reduce((sum, bid) => sum + bid.amount, 0) / bids.length).toLocaleString() : '0'}
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="card p-6">
              <h3 className="text-xl font-semibold mb-4">Quick Actions</h3>
              <div className="space-y-3">
                <button className="w-full btn-primary flex items-center justify-center gap-2">
                  <TrendingUp className="h-4 w-4" />
                  View Full Report
                </button>
                <button className="w-full btn-secondary flex items-center justify-center gap-2">
                  <Users className="h-4 w-4" />
                  Contact Bidders
                </button>
                <button className="w-full btn-secondary flex items-center justify-center gap-2">
                  <DollarSign className="h-4 w-4" />
                  Export Bids
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
