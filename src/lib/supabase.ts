import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://vemxuadclsughxionven.supabase.co'
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZlbXh1YWRjbHN1Z2h4aW9udmVuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTgxMjAzODgsImV4cCI6MjA3MzY5NjM4OH0.Sm2SgxPRTd8uIwWE7EjMk-ZWoil3oRMLm7C5DV_IAaE'

// Create client with options to reduce warnings
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  }
})

// Database types
export interface Artist {
  artist_id: number
  name: string
  bio?: string
  dob?: string
  nationality?: string
  contact?: string
}

export interface Artwork {
  artwork_id: number
  title: string
  artist_id: number
  description?: string
  year?: number
  estimate_price?: number
  status: 'available' | 'sold'
  created_at?: string
  likes_count?: number
  categories?: Category[]
}

export interface ArtworkMedia {
  media_id: number
  artwork_id: number
  url: string
  type: 'image' | 'video'
  sort_order?: number
  created_at?: string
}

export interface Category {
  category_id: number
  name: string
}

export interface Auction {
  auction_id: number
  artwork_id: number
  created_by_admin_id: number
  status: 'upcoming' | 'live' | 'paused' | 'ended' | 'cancelled'
  start_time: string
  end_time: string
  start_price: number
  reserve_price?: number
  min_increment: number
  highest_bid_amount?: number
  created_at?: string
  artworks?: {
    title: string
    artist_id: number
    artists?: {
      name: string
    }
  }
}

export interface Bid {
  bid_id: number
  auction_id: number
  user_id: number
  amount: number
  bid_time: string
  user_profiles?: {
    full_name: string
  }
}

export interface LiveAuctionStats {
  liveAuctions: number
  endedAuctions: number
  totalBidsLive: number
  revenueLive: number
}

// Auction helper functions
export const auctionQueries = {
  // Get all auctions with artwork details
  getAllAuctions: async () => {
    const { data, error } = await supabase
      .from('auctions')
      .select(`
        *,
        artworks (
          title,
          artists (
            name
          )
        )
      `)
      .order('created_at', { ascending: false })
    
    return { data, error }
  },

  // Get live auctions
  getLiveAuctions: async () => {
    const { data, error } = await supabase
      .from('auctions')
      .select(`
        *,
        artworks (
          title,
          artists (
            name
          )
        )
      `)
      .eq('status', 'live')
      .order('created_at', { ascending: false })
    
    return { data, error }
  },

  // Get auction by ID with full details
  getAuctionById: async (auctionId: number) => {
    const { data, error } = await supabase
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
    
    return { data, error }
  },

  // Get bids for an auction
  getAuctionBids: async (auctionId: number) => {
    const { data, error } = await supabase
      .from('bids')
      .select(`
        *,
        user_profiles (
          full_name
        )
      `)
      .eq('auction_id', auctionId)
      .order('bid_time', { ascending: false })
    
    return { data, error }
  },

  // Create a new auction
  createAuction: async (auctionData: Omit<Auction, 'auction_id' | 'created_at'>) => {
    // First, check if the artwork is available for auction
    const { data: artwork, error: artworkError } = await supabase
      .from('artworks')
      .select('status, title')
      .eq('artwork_id', auctionData.artwork_id)
      .single()

    if (artworkError) {
      return { data: null, error: artworkError }
    }

    // Check if artwork is available for auction
    if (artwork.status !== 'available') {
      return { 
        data: null, 
        error: { 
          message: `Cannot create auction for "${artwork.title}". Artwork status is "${artwork.status}". Only available artworks can be auctioned.`,
          code: 'ARTWORK_NOT_AVAILABLE'
        } 
      }
    }

    const { data, error } = await supabase
      .from('auctions')
      .insert([auctionData])
      .select()
    
    if (error) return { data, error }
    // Do NOT flip artwork status here. We only mark as on_auction when the auction actually goes live.

    return { data, error }
  },

  // Update auction status
  updateAuctionStatus: async (auctionId: number, status: Auction['status']) => {
    const { data, error } = await supabase
      .from('auctions')
      .update({ status })
      .eq('auction_id', auctionId)
      .select()
    
    return { data, error }
  },

  // Extend auction end time
  extendAuction: async (auctionId: number, additionalMinutes: number) => {
    const { data: auction, error: fetchError } = await supabase
      .from('auctions')
      .select('end_time')
      .eq('auction_id', auctionId)
      .single()

    if (fetchError) return { data: null, error: fetchError }

    const newEndTime = new Date(auction.end_time)
    newEndTime.setMinutes(newEndTime.getMinutes() + additionalMinutes)

    const { data, error } = await supabase
      .from('auctions')
      .update({ end_time: newEndTime.toISOString() })
      .eq('auction_id', auctionId)
      .select()
    
    return { data, error }
  },

  // Get available artworks for auction creation
  getAvailableArtworks: async () => {
    const { data, error } = await supabase
      .from('artworks')
      .select(`
        artwork_id,
        title,
        year,
        description,
        artists!inner (
          artist_id,
          name,
          nationality
        ),
        artwork_media (
          url,
          type
        )
      `)
      .eq('status', 'available')
      .order('title', { ascending: true })
    
    return { data, error }
  },

  // Get auction statistics
  getAuctionStats: async () => {
    const { data: auctions, error: auctionsError } = await supabase
      .from('auctions')
      .select('auction_id, status, highest_bid_amount')

    if (auctionsError) return { data: null, error: auctionsError }

    const liveAuctions = auctions?.filter(a => a.status === 'live').length || 0
    const endedAuctions = auctions?.filter(a => a.status === 'ended').length || 0
    const revenueLive = auctions?.filter(a => a.status === 'live')
      .reduce((sum, auction) => sum + (auction.highest_bid_amount || 0), 0) || 0

    // Get total bids for live auctions
    const liveAuctionIds = auctions?.filter(a => a.status === 'live').map(a => a.auction_id) || []
    const { count: totalBidsLive } = await supabase
      .from('bids')
      .select('*', { count: 'exact', head: true })
      .in('auction_id', liveAuctionIds)

    return {
      data: {
        liveAuctions,
        endedAuctions,
        totalBidsLive: totalBidsLive || 0,
        revenueLive
      },
      error: null
    }
  }
}
