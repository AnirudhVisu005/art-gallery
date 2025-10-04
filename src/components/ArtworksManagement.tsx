'use client'

import { useState, useEffect } from 'react'
import { supabase, Artwork, Artist } from '@/lib/supabase'
import { Plus, Trash2, Eye, Save, X, Palette, Calendar, DollarSign, Heart, Edit } from 'lucide-react'
import { formatDate, formatCurrency, truncateText } from '@/lib/utils'

type ViewMode = 'preview' | 'create' | 'edit' | 'detail'

export default function ArtworksManagement() {
  const [artworks, setArtworks] = useState<Artwork[]>([])
  const [artists, setArtists] = useState<Artist[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [viewMode, setViewMode] = useState<ViewMode>('preview')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [formData, setFormData] = useState<Partial<Artwork>>({})
  const [selectedCategories, setSelectedCategories] = useState<number[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [selectedArtwork, setSelectedArtwork] = useState<Artwork | null>(null)
  const [artworkDetails, setArtworkDetails] = useState<any>(null)
  const [loadingDetails, setLoadingDetails] = useState(false)

  // Years list for dropdown (current year down to 1500)
  const currentYear = new Date().getFullYear()
  const years = Array.from({ length: currentYear - 1500 + 1 }, (_, index) => currentYear - index)

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      setLoading(true)
      setError(null)
      
      // First, try a simple artworks query without complex joins
      console.log('Fetching basic artworks data...')
      const { data: artworksData, error: artworksError } = await supabase
        .from('artworks')
        .select('*')
        .order('created_at', { ascending: false })

      if (artworksError) {
        console.error('Error fetching artworks:', artworksError)
        throw new Error(`Failed to fetch artworks: ${artworksError.message}`)
      }

      console.log('Basic artworks fetch successful:', artworksData)

      // Fetch artists for dropdown
      console.log('Fetching artists...')
      const { data: artistsData, error: artistsError } = await supabase
        .from('artists')
        .select('*')
        .order('name', { ascending: true })

      if (artistsError) {
        console.error('Error fetching artists:', artistsError)
        throw new Error(`Failed to fetch artists: ${artistsError.message}`)
      }

      console.log('Artists fetch successful:', artistsData)

      // Fetch categories for dropdown
      console.log('Fetching categories...')
      const { data: categoriesData, error: categoriesError } = await supabase
        .from('categories')
        .select('*')
        .order('name', { ascending: true })

      if (categoriesError) {
        console.error('Error fetching categories:', categoriesError)
        throw new Error(`Failed to fetch categories: ${categoriesError.message}`)
      }

      console.log('Categories fetch successful:', categoriesData)

      // Now try to fetch additional data for each artwork
      const processedArtworks = []
      for (const artwork of artworksData || []) {
        try {
          // Fetch artist info for this artwork
          const { data: artistData } = await supabase
            .from('artists')
            .select('name, nationality')
            .eq('artist_id', artwork.artist_id)
            .single()

          // Fetch likes count
          const { data: likesData } = await supabase
            .from('artwork_likes')
            .select('like_id')
            .eq('artwork_id', artwork.artwork_id)

          // Fetch categories for this artwork
          const { data: categoriesData } = await supabase
            .from('artwork_categories')
            .select(`
              categories (
                category_id,
                name
              )
            `)
            .eq('artwork_id', artwork.artwork_id)

          processedArtworks.push({
            ...artwork,
            status: (artwork as any).status === 'on_auction' ? 'available' : (artwork as any).status,
            artists: artistData,
            likes_count: likesData?.length || 0,
            categories: categoriesData?.map((ac: any) => ac.categories) || []
          })
        } catch (itemError) {
          console.warn(`Error fetching additional data for artwork ${artwork.artwork_id}:`, itemError)
          // Still include the artwork with basic data
          processedArtworks.push({
            ...artwork,
            status: (artwork as any).status === 'on_auction' ? 'available' : (artwork as any).status,
            artists: null,
            likes_count: 0,
            categories: []
          })
        }
      }

      setArtworks(processedArtworks)
      setArtists(artistsData || [])
      setCategories(categoriesData || [])
      
      console.log('All data fetched successfully')
      
      // Show success message if no artworks exist
      if (processedArtworks.length === 0) {
        setSuccess('No artworks found. Create your first artwork to get started!')
        setTimeout(() => setSuccess(null), 3000)
      }
    } catch (error) {
      console.error('Error fetching data:', error)
      
      // Provide more specific error messages
      let errorMessage = 'Failed to fetch data'
      if (error instanceof Error) {
        if (error.message.includes('Failed to fetch artworks')) {
          errorMessage = 'Unable to load artworks. Please check your connection and try again.'
        } else if (error.message.includes('Failed to fetch artists')) {
          errorMessage = 'Unable to load artists. Please check your connection and try again.'
        } else if (error.message.includes('Failed to fetch categories')) {
          errorMessage = 'Unable to load categories. Please check your connection and try again.'
        } else if (error.message.includes('JWT')) {
          errorMessage = 'Authentication error. Please refresh the page and try again.'
        } else if (error.message.includes('permission')) {
          errorMessage = 'Permission denied. Please check your access rights.'
        } else {
          errorMessage = `Error: ${error.message}`
        }
      }
      
      setError(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  const handleCreate = () => {
    setViewMode('create')
    setFormData({})
    setSelectedCategories([])
    setError(null)
    setSuccess(null)
  }

  const handlePreview = () => {
    setViewMode('preview')
    setEditingId(null)
    setFormData({})
    setSelectedArtwork(null)
    setArtworkDetails(null)
    setError(null)
    setSuccess(null)
  }

  const handleViewDetails = async (artwork: Artwork) => {
    try {
      setLoadingDetails(true)
      setSelectedArtwork(artwork)
      setViewMode('detail')
      setError(null)

      // First, test basic artwork fetch
      console.log('Testing basic artwork fetch for ID:', artwork.artwork_id)
      const { data: basicData, error: basicError } = await supabase
        .from('artworks')
        .select('*')
        .eq('artwork_id', artwork.artwork_id)
        .single()

      if (basicError) {
        console.error('Basic fetch error:', basicError)
        throw new Error(`Failed to fetch artwork: ${basicError.message}`)
      }

      console.log('Basic fetch successful:', basicData)

      // Now try with relationships
      const { data, error } = await supabase
        .from('artworks')
        .select(`
          *,
          artists (
            name,
            nationality,
            bio,
            dob
          ),
          artwork_media (
            media_id,
            url,
            type,
            sort_order
          ),
          artwork_likes (
            like_id,
            user_id
          ),
          artwork_comments (
            comment_id,
            comment_text,
            user_id,
            user_profiles (
              full_name
            )
          ),
          artwork_shares (
            share_id,
            user_id
          ),
          artwork_categories!left (
            categories!left (
              category_id,
              name
            )
          )
        `)
        .eq('artwork_id', artwork.artwork_id)
        .single()

      if (error) {
        console.error('Detailed fetch error:', error)
        // Fallback to basic data if detailed fetch fails
        setArtworkDetails(basicData)
        setError('Some artwork details could not be loaded, but basic information is available.')
        setTimeout(() => setError(null), 5000)
        return
      }

      console.log('Detailed fetch successful:', data)
      setArtworkDetails(data)
    } catch (error) {
      console.error('Error fetching artwork details:', error)
      
      let errorMessage = 'Failed to fetch artwork details'
      if (error instanceof Error) {
        if (error.message.includes('Failed to fetch artwork')) {
          errorMessage = 'Unable to load artwork details. Please check your connection and try again.'
        } else if (error.message.includes('permission')) {
          errorMessage = 'Permission denied. You do not have access to view artwork details.'
        } else if (error.message.includes('JWT')) {
          errorMessage = 'Authentication error. Please refresh the page and try again.'
        } else {
          errorMessage = `Error: ${error.message}`
        }
      }
      
      setError(errorMessage)
    } finally {
      setLoadingDetails(false)
    }
  }

  const handleDeleteComment = async (commentId: string) => {
    if (!commentId) return;
    
    // Show confirmation dialog
    const confirmed = window.confirm('Are you sure you want to delete this comment? This action cannot be undone.');
    
    if (!confirmed) {
      return; // User cancelled the deletion
    }
    
    try {
      const { error } = await supabase
        .from('artwork_comments')
        .delete()
        .eq('comment_id', commentId);

      if (error) {
        console.error('Error deleting comment:', error);
        alert('Failed to delete comment');
        return;
      }

      // Refresh the artwork details to update the comments list
      if (selectedArtwork) {
        await handleViewDetails(selectedArtwork);
      }
      
      alert('Comment deleted successfully');
    } catch (err) {
      console.error('Error deleting comment:', err);
      alert('Failed to delete comment');
    }
  }

  const handleSave = async () => {
    try {
      setSaving(true)
      setError(null)

      // Validate required fields
      if (!formData.title?.trim()) {
        setError('Title is required')
        return
      }
      if (!formData.artist_id) {
        setError('Artist is required')
        return
      }

      // Validate categories (optional but check for valid IDs)
      if (selectedCategories.length > 0) {
        if (categories.length === 0) {
          setError('Categories are still loading. Please wait a moment and try again.')
          return
        }
        const validCategoryIds = categories.map(cat => cat.category_id)
        const invalidCategories = selectedCategories.filter(id => !validCategoryIds.includes(id))
        if (invalidCategories.length > 0) {
          setError('Invalid categories selected. Please refresh the page and try again.')
          return
        }
      }

      // Prepare data for submission
      const submitData = {
        title: formData.title.trim(),
        artist_id: formData.artist_id,
        description: formData.description?.trim() || undefined,
        year: formData.year || undefined,
        estimate_price: formData.estimate_price || undefined,
        status: formData.status || 'available'
      }

      console.log('Submitting data:', submitData)

      let artworkId: number

      if (viewMode === 'create') {
        const { data, error } = await supabase
          .from('artworks')
          .insert([submitData])
          .select(`
            *,
            artists (
              name,
              nationality
            )
          `)

        if (error) {
          console.error('Supabase error:', error)
          throw error
        }
        
        artworkId = data?.[0]?.artwork_id
        setArtworks(prev => [...(data || []), ...prev])
        setSuccess('Artwork created successfully!')
      } else if (viewMode === 'edit' && editingId) {
        const { error } = await supabase
          .from('artworks')
          .update(submitData)
          .eq('artwork_id', editingId)

        if (error) {
          console.error('Supabase error:', error)
          throw error
        }

        artworkId = editingId
        setArtworks(prev => prev.map(artwork => 
          artwork.artwork_id === editingId ? { ...artwork, ...submitData } : artwork
        ))
        setSuccess('Artwork updated successfully!')
      }

      // Handle category relationships
      if (artworkId) {
        try {
          // Delete existing categories for this artwork
          const { error: deleteError } = await supabase
            .from('artwork_categories')
            .delete()
            .eq('artwork_id', artworkId)

          if (deleteError) {
            console.error('Error deleting existing categories:', deleteError)
          }

          // Insert new category relationships if any are selected
          if (selectedCategories.length > 0) {
            const categoryInserts = selectedCategories.map(categoryId => ({
              artwork_id: artworkId,
              category_id: categoryId
            }))

            const { error: categoryError } = await supabase
              .from('artwork_categories')
              .insert(categoryInserts)

            if (categoryError) {
              console.error('Error saving categories:', categoryError)
              // Show a warning but don't fail the entire save
              setError(`Artwork saved successfully, but there was an issue saving categories: ${categoryError.message}`)
              setTimeout(() => setError(null), 5000)
            } else {
              console.log('Categories saved successfully')
            }
          } else {
            console.log('No categories selected, skipping category save')
          }
        } catch (categoryError) {
          console.error('Unexpected error handling categories:', categoryError)
          // Don't fail the entire save for category issues
        }
      }

      setTimeout(() => {
        setViewMode('preview')
        setEditingId(null)
        setFormData({})
        setSuccess(null)
      }, 2000)

    } catch (error) {
      console.error('Error saving artwork:', error)
      
      let errorMessage = 'Failed to save artwork'
      if (error instanceof Error) {
        if (error.message.includes('duplicate key')) {
          errorMessage = 'An artwork with this title already exists. Please choose a different title.'
        } else if (error.message.includes('foreign key')) {
          errorMessage = 'Invalid artist selected. Please choose a valid artist.'
        } else if (error.message.includes('permission')) {
          errorMessage = 'Permission denied. You do not have access to save artworks.'
        } else if (error.message.includes('JWT')) {
          errorMessage = 'Authentication error. Please refresh the page and try again.'
        } else if (error.message.includes('network') || error.message.includes('fetch')) {
          errorMessage = 'Network error. Please check your connection and try again.'
        } else {
          errorMessage = `Error: ${error.message}`
        }
      } else if (typeof error === 'object' && error !== null) {
        const errorObj = error as any
        if (errorObj.message) {
          errorMessage = `Error: ${errorObj.message}`
        } else if (errorObj.details) {
          errorMessage = `Error: ${errorObj.details}`
        } else {
          errorMessage = 'An unexpected error occurred. Please try again.'
        }
      }
      
      setError(errorMessage)
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = (artwork: Artwork) => {
    setEditingId(artwork.artwork_id)
    setFormData({
      title: artwork.title,
      artist_id: artwork.artist_id,
      description: artwork.description,
      year: artwork.year,
      estimate_price: artwork.estimate_price,
      status: artwork.status
    })
    setSelectedCategories(artwork.categories?.map(cat => cat.category_id) || [])
    setViewMode('edit')
    setError(null)
    setSuccess(null)
  }

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this artwork?')) return

    try {
      setError(null)
      
      const { error } = await supabase
        .from('artworks')
        .delete()
        .eq('artwork_id', id)

      if (error) {
        console.error('Error deleting artwork:', error)
        throw error
      }

      setArtworks(prev => prev.filter(artwork => artwork.artwork_id !== id))
      setSuccess('Artwork deleted successfully!')
      setTimeout(() => setSuccess(null), 3000)
    } catch (error) {
      console.error('Error deleting artwork:', error)
      
      let errorMessage = 'Failed to delete artwork'
      if (error instanceof Error) {
        if (error.message.includes('foreign key')) {
          errorMessage = 'Cannot delete artwork. It may be associated with auctions or other records.'
        } else if (error.message.includes('permission')) {
          errorMessage = 'Permission denied. You do not have access to delete artworks.'
        } else if (error.message.includes('JWT')) {
          errorMessage = 'Authentication error. Please refresh the page and try again.'
        } else if (error.message.includes('network') || error.message.includes('fetch')) {
          errorMessage = 'Network error. Please check your connection and try again.'
        } else {
          errorMessage = `Error: ${error.message}`
        }
      }
      
      setError(errorMessage)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 to-pink-100 flex items-center justify-center">
        <div className="text-center">
          <div className="loading-spinner mx-auto mb-4"></div>
          <p className="text-gray-600">Loading artworks...</p>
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
              <h1 className="text-4xl font-bold text-gray-900 mb-2">Manage Artworks</h1>
              <p className="text-gray-600">Create, edit, and manage artwork pieces</p>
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
                Create Artwork
              </button>
            </div>
          </div>
        </div>

        {/* Alerts */}
        {error && (
          <div className="mb-6 p-4 bg-red-100 border border-red-400 text-red-700 rounded-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
                <span className="font-medium">Error:</span>
                <span className="ml-2">{error}</span>
              </div>
              <button
                onClick={() => {
                  setError(null)
                  fetchData()
                }}
                className="ml-4 px-3 py-1 bg-red-600 text-white text-sm rounded hover:bg-red-700 transition-colors"
              >
                Retry
              </button>
            </div>
          </div>
        )}
        {success && (
          <div className="mb-6 p-4 bg-green-100 border border-green-400 text-green-700 rounded-lg">
            <div className="flex items-center">
              <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              <span className="font-medium">Success:</span>
              <span className="ml-2">{success}</span>
            </div>
          </div>
        )}

        {/* Create/Edit Form */}
        {(viewMode === 'create' || viewMode === 'edit') && (
          <div className="card p-6 mb-8">
            <h2 className="text-2xl font-semibold mb-6">
              {viewMode === 'create' ? 'Create New Artwork' : 'Edit Artwork'}
            </h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Title *
                </label>
                <input
                  type="text"
                  className="input-field"
                  value={formData.title || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="Enter artwork title"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Artist *
                </label>
                <select
                  className="input-field"
                  value={formData.artist_id || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, artist_id: e.target.value ? parseInt(e.target.value) : undefined }))}
                >
                  <option value="">Select an artist</option>
                  {artists.map(artist => (
                    <option key={artist.artist_id} value={artist.artist_id}>
                      {artist.name}
                    </option>
                  ))}
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Year Created
                </label>
                <select
                  className="input-field"
                  value={formData.year || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, year: e.target.value ? parseInt(e.target.value) : undefined }))}
                >
                  <option value="">Select year</option>
                  {years.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Estimate Price
                </label>
                <input
                  type="number"
                  step="0.01"
                  className="input-field"
                  value={formData.estimate_price || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, estimate_price: e.target.value ? parseFloat(e.target.value) : undefined }))}
                  placeholder="Enter estimate price"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Status
                </label>
                <select
                  className="input-field"
                  value={formData.status || 'available'}
                  onChange={(e) => setFormData(prev => ({ ...prev, status: e.target.value as 'available' | 'sold' }))}
                >
                  <option value="available">Available</option>
                  <option value="sold">Sold</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Categories
                </label>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                  {categories.map(category => (
                    <label key={category.category_id} className="flex items-center space-x-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedCategories.includes(category.category_id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedCategories(prev => [...prev, category.category_id])
                          } else {
                            setSelectedCategories(prev => prev.filter(id => id !== category.category_id))
                          }
                        }}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="text-sm text-gray-700">{category.name}</span>
                    </label>
                  ))}
                </div>
              </div>
              
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Description
                </label>
                <textarea
                  className="input-field h-24 resize-none"
                  value={formData.description || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Enter artwork description"
                />
              </div>
            </div>
            
            <div className="flex gap-3 mt-6">
              <button
                className={`flex items-center gap-2 ${
                  saving || !formData.title || !formData.artist_id
                    ? 'bg-gray-400 cursor-not-allowed' 
                    : 'btn-primary'
                }`}
                onClick={handleSave}
                disabled={saving || !formData.title || !formData.artist_id}
              >
                {saving ? (
                  <div className="loading-spinner" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {saving ? 'Saving...' : 'Save Artwork'}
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

        {/* Artworks Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {artworks.map((artwork) => (
            <div
              key={artwork.artwork_id}
              className="card p-6 hover:shadow-lg transition-shadow cursor-pointer"
              onClick={() => handleViewDetails(artwork)}
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center">
                  <div className="p-3 bg-purple-100 rounded-full mr-4">
                    <Palette className="h-6 w-6 text-purple-600" />
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-gray-900">
                      {artwork.title}
                    </h3>
                    <p className="text-sm text-gray-600">
                      {(artwork as any).artists?.name || 'Unknown Artist'}
                    </p>
                  </div>
                </div>
                
                {viewMode === 'preview' && (
                  <div className="flex gap-2">
                    <button
                      className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleEdit(artwork)
                      }}
                    >
                      <Edit className="h-4 w-4" />
                    </button>
                    <button
                      className="p-2 text-red-600 hover:bg-red-100 rounded-lg transition-colors"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleDelete(artwork.artwork_id)
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
              
              {artwork.description && (
                <p className="text-gray-600 text-sm mb-4">
                  {viewMode === 'preview' ? truncateText(artwork.description, 100) : artwork.description}
                </p>
              )}
              
              <div className="space-y-2 text-sm text-gray-500">
                {artwork.year && (
                  <div className="flex items-center">
                    <Calendar className="h-4 w-4 mr-2" />
                    <span>{artwork.year}</span>
                  </div>
                )}
                {artwork.estimate_price && (
                  <div className="flex items-center">
                    <DollarSign className="h-4 w-4 mr-2" />
                    <span>{formatCurrency(artwork.estimate_price)}</span>
                  </div>
                )}
                <div className="flex items-center">
                  <Heart className="h-4 w-4 mr-2 text-red-500" />
                  <span className="font-medium text-gray-700">
                    {artwork.likes_count || 0} likes
                  </span>
                </div>
                <div className="flex items-center">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                    (artwork.status === 'on_auction' ? 'available' : artwork.status) === 'available' ? 'bg-green-100 text-green-800' :
                    'bg-red-100 text-red-800'
                  }`}>
                    {artwork.status === 'on_auction' ? 'available' : artwork.status}
                  </span>
                </div>
                {artwork.categories && artwork.categories.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {artwork.categories.map(category => (
                      <span key={category.category_id} className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full">
                        {category.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {artworks.length === 0 && (
          <div className="text-center py-12">
            <Palette className="h-16 w-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-600 mb-2">No artworks found</h3>
            <p className="text-gray-500">Create your first artwork to get started</p>
          </div>
        )}
      </div>

      {/* Artwork Detail View */}
      {viewMode === 'detail' && selectedArtwork && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-6xl w-full max-h-[90vh] overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b">
              <h2 className="text-2xl font-bold text-gray-900">Artwork Details</h2>
              <button
                onClick={handlePreview}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            {loadingDetails ? (
              <div className="flex items-center justify-center py-12">
                <div className="loading-spinner mr-3"></div>
                <span>Loading artwork details...</span>
              </div>
            ) : artworkDetails ? (
              <div className="flex h-[calc(90vh-120px)]">
                {/* Left Side - Artwork Image and Basic Info */}
                <div className="flex-1 p-6">
                  <div className="mb-6">
                    {artworkDetails.artwork_media && artworkDetails.artwork_media.length > 0 ? (
                      <div className="aspect-square bg-gray-100 rounded-lg overflow-hidden mb-4">
                        <img
                          src={artworkDetails.artwork_media[0].url}
                          alt={artworkDetails.title}
                          className="w-full h-full object-contain bg-white border border-black rounded"
                        />
                      </div>
                    ) : (
                      <div className="aspect-square bg-gray-100 rounded-lg flex items-center justify-center mb-4">
                        <Palette className="h-24 w-24 text-gray-400" />
                      </div>
                    )}
                  </div>

                  <div className="space-y-4">
                    <div>
                      <h3 className="text-3xl font-bold text-gray-900 mb-2">{artworkDetails.title}</h3>
                      <p className="text-xl text-gray-600">by {artworkDetails.artists?.name || 'Unknown Artist'}</p>
                    </div>

                    {artworkDetails.description && (
                      <div>
                        <h4 className="text-lg font-semibold text-gray-900 mb-2">Description</h4>
                        <p className="text-gray-600">{artworkDetails.description}</p>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-4">
                      {artworkDetails.year && (
                        <div>
                          <h4 className="text-sm font-medium text-gray-500">Year Created</h4>
                          <p className="text-lg font-semibold">{artworkDetails.year}</p>
                        </div>
                      )}
                      {artworkDetails.estimate_price && (
                        <div>
                          <h4 className="text-sm font-medium text-gray-500">Estimate Price</h4>
                          <p className="text-lg font-semibold">{formatCurrency(artworkDetails.estimate_price)}</p>
                        </div>
                      )}
                      <div>
                        <h4 className="text-sm font-medium text-gray-500">Status</h4>
                        <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                          artworkDetails.status === 'available' ? 'bg-green-100 text-green-800' :
                          'bg-red-100 text-red-800'
                        }`}>
                          {artworkDetails.status}
                        </span>
                      </div>
                      <div>
                        <h4 className="text-sm font-medium text-gray-500">Created</h4>
                        <p className="text-sm">{formatDate(artworkDetails.created_at)}</p>
                      </div>
                    </div>

                    {/* Categories */}
                    {artworkDetails.artwork_categories && artworkDetails.artwork_categories.length > 0 && (
                      <div>
                        <h4 className="text-lg font-semibold text-gray-900 mb-2">Categories</h4>
                        <div className="flex flex-wrap gap-2">
                          {artworkDetails.artwork_categories.map((ac: any) => (
                            <span key={ac.categories.category_id} className="px-3 py-1 bg-blue-100 text-blue-800 text-sm rounded-full">
                              {ac.categories.name}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Artist Information */}
                    {artworkDetails.artists && (
                      <div className="border-t pt-4">
                        <h4 className="text-lg font-semibold text-gray-900 mb-2">Artist Information</h4>
                        <div className="space-y-2">
                          <p><span className="font-medium">Name:</span> {artworkDetails.artists.name}</p>
                          {artworkDetails.artists.nationality && (
                            <p><span className="font-medium">Nationality:</span> {artworkDetails.artists.nationality}</p>
                          )}
                          {artworkDetails.artists.bio && (
                            <p><span className="font-medium">Bio:</span> {artworkDetails.artists.bio}</p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Side - Likes and Comments */}
                <div className="w-96 border-l bg-gray-50 flex flex-col">
                  <div className="p-4 border-b">
                    <h3 className="text-lg font-semibold text-gray-900">Engagement</h3>
                  </div>
                  
                  <div className="flex-1 overflow-y-auto">
                    {/* Likes Section */}
                    <div className="p-4 border-b">
                      <div className="flex items-center justify-center">
                        <Heart className="h-5 w-5 text-red-500 mr-2" />
                        <h4 className="font-semibold text-gray-900">
                          {artworkDetails.artwork_likes?.length || 0} Likes
                        </h4>
                      </div>
                    </div>

                    {/* Shares Section */}
                    <div className="p-4 border-b">
                      <div className="flex items-center justify-center">
                        <svg className="h-5 w-5 text-green-500 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.367 2.684 3 3 0 00-5.367-2.684z" />
                        </svg>
                        <h4 className="font-semibold text-gray-900">
                          {artworkDetails.artwork_shares?.length || 0} Shares
                        </h4>
                      </div>
                    </div>

                    {/* Comments Section */}
                    <div className="p-4">
                      <div className="flex items-center mb-3">
                        <svg className="h-5 w-5 text-blue-500 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                        </svg>
                        <h4 className="font-semibold text-gray-900">
                          Comments ({artworkDetails.artwork_comments?.length || 0})
                        </h4>
                      </div>
                      <div className="space-y-3 max-h-60 overflow-y-auto">
                        {artworkDetails.artwork_comments && artworkDetails.artwork_comments.length > 0 ? (
                          artworkDetails.artwork_comments.map((comment: any, index: number) => (
                            <div key={comment.comment_id || index} className="p-3 bg-white rounded-lg border">
                              <div className="flex items-center justify-between mb-1">
                                <span className="text-sm font-medium text-gray-900">
                                  {comment.user_profiles?.full_name || `User ID: ${comment.user_id}`}
                                </span>
                                <button
                                  onClick={() => handleDeleteComment(comment.comment_id)}
                                  className="p-1 text-red-500 hover:text-red-700 hover:bg-red-50 rounded transition-colors"
                                  title="Delete comment"
                                >
                                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                  </svg>
                                </button>
                              </div>
                              <p className="text-sm text-gray-600">{comment.comment_text}</p>
                            </div>
                          ))
                        ) : (
                          <p className="text-gray-500 text-sm">No comments yet</p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center py-12">
                <p className="text-gray-500">Failed to load artwork details</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}