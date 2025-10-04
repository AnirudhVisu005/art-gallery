import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"
import { supabase, Auction } from './supabase'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(date: string | Date) {
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date(date))
}

export function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount)
}

export function truncateText(text: string, maxLength: number = 100) {
  if (text.length <= maxLength) return text
  return text.slice(0, maxLength) + '...'
}

export function generateId() {
  return Math.random().toString(36).substr(2, 9)
}

// Auction status management functions
export function getAuctionStatusByTime(auction: Auction): Auction['status'] {
  const now = new Date()
  const startTime = new Date(auction.start_time)
  const endTime = new Date(auction.end_time)

  // If the auction is already marked as ended, cancelled, or paused in the database, respect that
  if (auction.status === 'ended' || auction.status === 'cancelled' || auction.status === 'paused') {
    return auction.status
  }

  // Debug logging to help identify time issues (only log once per minute to reduce spam)
  const logKey = `auction-${auction.auction_id}-${Math.floor(now.getTime() / 60000)}`
  if (!window.auctionLogCache) window.auctionLogCache = new Set()
  if (!window.auctionLogCache.has(logKey)) {
    window.auctionLogCache.add(logKey)
    console.log(`Auction ${auction.auction_id} time check:`, {
      now: now.toISOString(),
      startTime: startTime.toISOString(),
      endTime: endTime.toISOString(),
      currentStatus: auction.status,
    timeUntilStart: startTime.getTime() - now.getTime(),
    timeUntilEnd: endTime.getTime() - now.getTime()
  })
  }

  // If current time is before start time
  if (now < startTime) {
    return 'upcoming'
  }
  
  // If current time is between start and end time (exclusive of end time)
  if (now >= startTime && now < endTime) {
    return 'live'
  }
  
  // If current time is at or after end time
  return 'ended'
}

export function shouldUpdateAuctionStatus(auction: Auction): boolean {
  const currentStatus = auction.status
  
  // Don't update if already ended, cancelled, or paused
  if (currentStatus === 'ended' || currentStatus === 'cancelled' || currentStatus === 'paused') {
    return false
  }
  
  const expectedStatus = getAuctionStatusByTime(auction)
  
  // Only update if the status should change based on time
  return currentStatus !== expectedStatus && 
         (expectedStatus === 'live' || expectedStatus === 'ended')
}

export async function updateAuctionStatusByTime(auctionId: number): Promise<{ success: boolean; newStatus?: Auction['status']; error?: string }> {
  try {
    // Get current auction data
    const { data: auction, error: fetchError } = await supabase
      .from('auctions')
      .select('*')
      .eq('auction_id', auctionId)
      .single()

    if (fetchError) {
      return { success: false, error: fetchError.message }
    }

    if (!auction) {
      return { success: false, error: 'Auction not found' }
    }

    const expectedStatus = getAuctionStatusByTime(auction)
    
    // Only update if status needs to change
    if (auction.status !== expectedStatus) {
      const { error: updateError } = await supabase
        .from('auctions')
        .update({ status: expectedStatus })
        .eq('auction_id', auctionId)

      if (updateError) {
        return { success: false, error: updateError.message }
      }

      // Removed: no status change to 'on_auction' when auction becomes live

      // If auction is ending and there's a winner, update artwork status to 'sold'; otherwise back to 'available'
      if (expectedStatus === 'ended') {
        // Get the highest bid to check if there's a winner
        const { data: highestBid, error: bidError } = await supabase
          .from('bids')
          .select('user_id, amount')
          .eq('auction_id', auctionId)
          .order('amount', { ascending: false })
          .order('bid_time', { ascending: true })
          .limit(1)
          .single()

        const newArtworkStatus = (!bidError && highestBid) ? 'sold' : 'available'
        const { error: artworkError } = await supabase
          .from('artworks')
          .update({ status: newArtworkStatus })
          .eq('artwork_id', auction.artwork_id)

        if (artworkError) {
          console.error('Error updating artwork status at auction end:', artworkError)
        } else {
          console.log(`Artwork status updated to ${newArtworkStatus}`)
        }
      }

      return { success: true, newStatus: expectedStatus }
    }

    return { success: true, newStatus: auction.status }
  } catch (error) {
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    }
  }
}

export async function checkAndUpdateAllAuctionStatuses(): Promise<{ updated: number; errors: string[] }> {
  try {
    // Get all auctions that might need status updates
    const { data: auctions, error: fetchError } = await supabase
      .from('auctions')
      .select('*')
      .in('status', ['upcoming', 'live'])

    if (fetchError) {
      return { updated: 0, errors: [fetchError.message] }
    }

    if (!auctions || auctions.length === 0) {
      return { updated: 0, errors: [] }
    }

    const updatePromises = auctions
      .filter(shouldUpdateAuctionStatus)
      .map(auction => updateAuctionStatusByTime(auction.auction_id))

    const results = await Promise.allSettled(updatePromises)
    
    const updated = results.filter(result => 
      result.status === 'fulfilled' && result.value.success
    ).length

    const errors = results
      .filter(result => result.status === 'rejected' || 
        (result.status === 'fulfilled' && !result.value.success))
      .map(result => 
        result.status === 'rejected' 
          ? result.reason?.message || 'Unknown error'
          : result.value.error || 'Unknown error'
      )

    return { updated, errors }
  } catch (error) {
    return { 
      updated: 0, 
      errors: [error instanceof Error ? error.message : 'Unknown error'] 
    }
  }
}

export function formatTimeRemaining(endTime: string): string {
  const now = new Date()
  const end = new Date(endTime)
  const diff = end.getTime() - now.getTime()
  
  if (diff <= 0) return 'Ended'
  
  const days = Math.floor(diff / (1000 * 60 * 60 * 24))
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
  const seconds = Math.floor((diff % (1000 * 60)) / 1000)
  
  if (days > 0) {
    return `${days}d ${hours}h ${minutes}m`
  } else if (hours > 0) {
    return `${hours}h ${minutes}m ${seconds}s`
  } else {
    return `${minutes}m ${seconds}s`
  }
}

export function getTimeUntilStart(startTime: string): string {
  const now = new Date()
  const start = new Date(startTime)
  const diff = start.getTime() - now.getTime()
  
  if (diff <= 0) return 'Started'
  
  const days = Math.floor(diff / (1000 * 60 * 60 * 24))
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
  
  if (days > 0) {
    return `Starts in ${days}d ${hours}h ${minutes}m`
  } else if (hours > 0) {
    return `Starts in ${hours}h ${minutes}m`
  } else {
    return `Starts in ${minutes}m`
  }
}
