'use client'

import { useState, useEffect } from 'react'
import { supabase, Auction, LiveAuctionStats, auctionQueries } from '@/lib/supabase'
import { Gavel, Clock, TrendingUp, DollarSign, Play, Pause, Square, AlertTriangle, Eye } from 'lucide-react'
import { 
  getAuctionStatusByTime, 
  shouldUpdateAuctionStatus, 
  updateAuctionStatusByTime,
  checkAndUpdateAllAuctionStatuses,
  formatTimeRemaining,
  getTimeUntilStart
} from '@/lib/utils'

interface LiveAuctionDashboardProps {
  onViewAuctionDetails?: (auctionId: number) => void
}

export default function LiveAuctionDashboard({ onViewAuctionDetails }: LiveAuctionDashboardProps) {
  const [stats, setStats] = useState<LiveAuctionStats>({
    liveAuctions: 0,
    endedAuctions: 0,
    totalBidsLive: 0,
    revenueLive: 0
  })
  const [auctions, setAuctions] = useState<Auction[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [actionLoading, setActionLoading] = useState<number | null>(null)

  const fetchAuctionData = async () => {
    try {
      setLoading(true)
      
      // First check and update auction statuses
      await checkAndUpdateAllAuctionStatuses()
      
      // Fetch only live and paused auctions (exclude ended and cancelled)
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
        .in('status', ['live', 'paused']) // Only fetch live and paused auctions
        .order('created_at', { ascending: false })

      if (auctionsError) throw auctionsError

      // Calculate stats based on time-based status
      const liveAuctions = auctionsData?.filter(a => getAuctionStatusByTime(a) === 'live') || []
      const pausedAuctions = auctionsData?.filter(a => a.status === 'paused') || []
      const revenueLive = liveAuctions.reduce((sum, auction) => 
        sum + (auction.highest_bid_amount || 0), 0
      )

      // Get total bids for live auctions only
      const liveAuctionIds = liveAuctions.map(a => a.auction_id)
      const { count: totalBidsLive } = await supabase
        .from('bids')
        .select('*', { count: 'exact', head: true })
        .in('auction_id', liveAuctionIds)

      setStats({
        liveAuctions: liveAuctions.length,
        endedAuctions: pausedAuctions.length, // Show paused auctions count
        totalBidsLive: totalBidsLive || 0,
        revenueLive
      })

      setAuctions(auctionsData || [])
    } catch (error) {
      console.error('Error fetching auction data:', error)
      setError('Failed to fetch auction data')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAuctionData()
    // Set up real-time updates every 5 seconds
    const interval = setInterval(() => {
      fetchAuctionData()
    }, 5000)
    return () => clearInterval(interval)
  }, [])

  const handleAuctionAction = async (auctionId: number, action: string) => {
    if (actionLoading === auctionId) return // Prevent multiple clicks
    
    try {
      setActionLoading(auctionId)
      
      // Add confirmation for destructive actions
      if (action === 'end' || action === 'cancel') {
        const confirmMessage = action === 'end' 
          ? 'Are you sure you want to end this auction? This action cannot be undone.'
          : 'Are you sure you want to cancel this auction? This action cannot be undone.'
        
        if (!confirm(confirmMessage)) {
          setActionLoading(null)
          return
        }
      }

      let newStatus: Auction['status'] = 'live'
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
          await auctionQueries.extendAuction(auctionId, 10)
          fetchAuctionData()
          setSuccess('Auction extended by 10 minutes')
          setTimeout(() => setSuccess(null), 3000)
          setActionLoading(null)
          return
      }

      await auctionQueries.updateAuctionStatus(auctionId, newStatus)
      fetchAuctionData() // Refresh data
      
      // Show success message
      setSuccess(successMessage)
      setTimeout(() => setSuccess(null), 3000)
      
    } catch (error) {
      console.error('Error updating auction:', error)
      setError(`Failed to ${action} auction: ${error instanceof Error ? error.message : 'Unknown error'}`)
      setTimeout(() => setError(null), 5000)
    } finally {
      setActionLoading(null)
    }
  }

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
      fetchAuctionData()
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
      fetchAuctionData()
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
          <p className="text-gray-600">Loading live auction data...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-red-50 to-orange-100 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl font-bold text-gray-900 mb-2">Live Auction Dashboard</h1>
              <p className="text-gray-600">Real-time auction monitoring and control</p>
              <p className="text-sm text-gray-500 mt-1">
                Status updates automatically based on start/end times
              </p>
            </div>
            <div className="flex gap-3">
              <button className="btn-success flex items-center gap-2">
                <Gavel className="h-4 w-4" />
                Start New Auction
              </button>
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

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="card p-6">
            <div className="flex items-center">
              <div className="p-3 bg-red-100 rounded-full mr-4">
                <Gavel className="h-8 w-8 text-red-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">Live Auctions</p>
                <p className="text-3xl font-bold text-red-600">{stats.liveAuctions}</p>
              </div>
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center">
              <div className="p-3 bg-gray-100 rounded-full mr-4">
                <Square className="h-8 w-8 text-gray-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">Paused Auctions</p>
                <p className="text-3xl font-bold text-gray-600">{stats.endedAuctions}</p>
              </div>
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center">
              <div className="p-3 bg-blue-100 rounded-full mr-4">
                <TrendingUp className="h-8 w-8 text-blue-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">Total Bids (Live)</p>
                <p className="text-3xl font-bold text-blue-600">{stats.totalBidsLive}</p>
              </div>
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center">
              <div className="p-3 bg-green-100 rounded-full mr-4">
                <DollarSign className="h-8 w-8 text-green-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">Revenue (Live)</p>
                <p className="text-3xl font-bold text-green-600">
                  ${stats.revenueLive.toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Live Auction Monitoring Table */}
        <div className="card p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xl font-semibold text-gray-900">Live Auction Monitoring</h3>
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
              <span>Real-time updates</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Auction ID</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Artwork</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Start Time</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600">End Time</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Time Remaining</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Current Highest Bid</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Status</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Actions</th>
                </tr>
              </thead>
              <tbody>
                {auctions
                  .filter(auction => {
                    const displayStatus = getDisplayStatus(auction)
                    // Only show live and paused auctions
                    // Exclude ended, cancelled, and upcoming auctions
                    return (displayStatus === 'live' || auction.status === 'paused') && 
                           auction.status !== 'ended' && 
                           auction.status !== 'cancelled'
                  })
                  .length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 px-4 text-center text-gray-500">
                        <div className="flex flex-col items-center gap-2">
                          <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center">
                            <Clock className="h-6 w-6 text-gray-400" />
                          </div>
                          <p className="text-lg font-medium">No Active Auctions</p>
                          <p className="text-sm">No live or paused auctions to monitor</p>
                        </div>
                      </td>
                    </tr>
                  ) : auctions
                  .filter(auction => {
                    const displayStatus = getDisplayStatus(auction)
                    // Only show live and paused auctions
                    // Exclude ended, cancelled, and upcoming auctions
                    return (displayStatus === 'live' || auction.status === 'paused') && 
                           auction.status !== 'ended' && 
                           auction.status !== 'cancelled'
                  })
                  .map((auction) => {
                  const displayStatus = getDisplayStatus(auction)
                  const statusText = getStatusDisplayText(auction)
                  
                  return (
                    <tr key={auction.auction_id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4 font-mono text-sm">#{auction.auction_id}</td>
                      <td className="py-3 px-4">
                        <div>
                          <p className="font-medium">{auction.artworks?.title || 'Unknown'}</p>
                          <p className="text-sm text-gray-500">{auction.artworks?.artists?.name || 'Unknown Artist'}</p>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-sm">
                        {new Date(auction.start_time).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-sm">
                        {new Date(auction.end_time).toLocaleString()}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-gray-500" />
                          <span className={`text-sm font-medium ${
                            displayStatus === 'live' ? 'text-red-600' : 
                            displayStatus === 'upcoming' ? 'text-blue-600' : 
                            auction.status === 'paused' ? 'text-yellow-600' : 'text-gray-600'
                          }`}>
                            {auction.status === 'paused' 
                              ? 'PAUSED'
                              : displayStatus === 'upcoming' 
                                ? getTimeUntilStart(auction.start_time)
                                : formatTimeRemaining(auction.end_time)
                            }
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-medium text-green-600">
                          ${auction.highest_bid_amount?.toLocaleString() || auction.start_price.toLocaleString()}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(displayStatus)}`}>
                          {statusText}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex gap-2">
                          {onViewAuctionDetails && (
                            <button
                              onClick={() => onViewAuctionDetails(auction.auction_id)}
                              className="p-1 text-blue-600 hover:bg-blue-100 rounded"
                              title="View Details"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                          )}
                          {auction.status === 'paused' ? (
                            <button
                              onClick={() => handleAuctionAction(auction.auction_id, 'resume')}
                              disabled={actionLoading === auction.auction_id}
                              className={`p-1 text-green-600 hover:bg-green-100 rounded ${actionLoading === auction.auction_id ? 'opacity-50 cursor-not-allowed' : ''}`}
                              title="Resume Auction"
                            >
                              {actionLoading === auction.auction_id ? (
                                <div className="h-4 w-4 border-2 border-green-600 border-t-transparent rounded-full animate-spin" />
                              ) : (
                                <Play className="h-4 w-4" />
                              )}
                            </button>
                          ) : displayStatus === 'live' ? (
                            <>
                              <button
                                onClick={() => handleAuctionAction(auction.auction_id, 'pause')}
                                disabled={actionLoading === auction.auction_id}
                                className={`p-1 text-yellow-600 hover:bg-yellow-100 rounded ${actionLoading === auction.auction_id ? 'opacity-50 cursor-not-allowed' : ''}`}
                                title="Pause Auction"
                              >
                                {actionLoading === auction.auction_id ? (
                                  <div className="h-4 w-4 border-2 border-yellow-600 border-t-transparent rounded-full animate-spin" />
                                ) : (
                                  <Pause className="h-4 w-4" />
                                )}
                              </button>
                              <button
                                onClick={() => handleAuctionAction(auction.auction_id, 'end')}
                                disabled={actionLoading === auction.auction_id}
                                className={`p-1 text-red-600 hover:bg-red-100 rounded ${actionLoading === auction.auction_id ? 'opacity-50 cursor-not-allowed' : ''}`}
                                title="End Auction"
                              >
                                {actionLoading === auction.auction_id ? (
                                  <div className="h-4 w-4 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
                                ) : (
                                  <Square className="h-4 w-4" />
                                )}
                              </button>
                            </>
                          ) : null}
                          <button
                            onClick={() => handleAuctionAction(auction.auction_id, 'cancel')}
                            disabled={actionLoading === auction.auction_id}
                            className={`p-1 text-red-600 hover:bg-red-100 rounded ${actionLoading === auction.auction_id ? 'opacity-50 cursor-not-allowed' : ''}`}
                            title="Cancel Auction"
                          >
                            {actionLoading === auction.auction_id ? (
                              <div className="h-4 w-4 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
                            ) : (
                              <AlertTriangle className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {auctions.length === 0 && (
            <div className="text-center py-12">
              <Gavel className="h-16 w-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-gray-600 mb-2">No auctions found</h3>
              <p className="text-gray-500">Start your first live auction to get started</p>
            </div>
          )}
        </div>

        {/* Quick Actions */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
          <button className="card p-6 text-left hover:shadow-lg transition-shadow">
            <div className="flex items-center mb-4">
              <Gavel className="h-6 w-6 text-red-600 mr-3" />
              <h4 className="font-medium text-gray-900">Start New Live Auction</h4>
            </div>
            <p className="text-sm text-gray-600">Create and launch a new live auction</p>
          </button>

          <button className="card p-6 text-left hover:shadow-lg transition-shadow">
            <div className="flex items-center mb-4">
              <Square className="h-6 w-6 text-gray-600 mr-3" />
              <h4 className="font-medium text-gray-900">Finalize All Ended Auctions</h4>
            </div>
            <p className="text-sm text-gray-600">Process all auctions past end time</p>
          </button>

          <button className="card p-6 text-left hover:shadow-lg transition-shadow">
            <div className="flex items-center mb-4">
              <TrendingUp className="h-6 w-6 text-blue-600 mr-3" />
              <h4 className="font-medium text-gray-900">Export Live Auction Reports</h4>
            </div>
            <p className="text-sm text-gray-600">Generate CSV/PDF of auction statistics</p>
          </button>
        </div>
      </div>
    </div>
  )
}
