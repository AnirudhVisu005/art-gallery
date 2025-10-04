'use client'

import { useState, useEffect, useRef } from 'react'
import { supabase, ArtworkMedia, Artwork } from '@/lib/supabase'
import { Plus, Edit2, Trash2, Eye, Save, X, Image, Video, Upload, ArrowUpDown, FileImage } from 'lucide-react'
import { formatDate, truncateText } from '@/lib/utils'

type ViewMode = 'preview' | 'create' | 'edit'

export default function MediaManagement() {
  const [media, setMedia] = useState<ArtworkMedia[]>([])
  const [artworks, setArtworks] = useState<Artwork[]>([])
  const [loading, setLoading] = useState(true)
  const [viewMode, setViewMode] = useState<ViewMode>('preview')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [formData, setFormData] = useState<Partial<ArtworkMedia>>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  
  // File upload states
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [filePreview, setFilePreview] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      setLoading(true)
      
      // Fetch media with artwork info
      const { data: mediaData, error: mediaError } = await supabase
        .from('artwork_media')
        .select(`
          *,
          artworks (
            title
          )
        `)
        .order('created_at', { ascending: false })

      if (mediaError) throw mediaError

      // Fetch artworks for dropdown
      const { data: artworksData, error: artworksError } = await supabase
        .from('artworks')
        .select('*')
        .order('title', { ascending: true })

      if (artworksError) throw artworksError

      setMedia(mediaData || [])
      setArtworks(artworksData || [])
    } catch (error) {
      console.error('Error fetching data:', error)
      setError('Failed to fetch data')
    } finally {
      setLoading(false)
    }
  }

  const handleCreate = () => {
    setViewMode('create')
    setFormData({})
    setSelectedFile(null)
    setFilePreview(null)
    setError(null)
    setSuccess(null)
  }

  const handleEdit = (mediaItem: ArtworkMedia) => {
    setViewMode('edit')
    setEditingId(mediaItem.media_id)
    setFormData(mediaItem)
    setSelectedFile(null)
    setFilePreview(null)
    setError(null)
    setSuccess(null)
  }

  const handlePreview = () => {
    setViewMode('preview')
    setEditingId(null)
    setFormData({})
    setSelectedFile(null)
    setFilePreview(null)
    setError(null)
    setSuccess(null)
  }

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      // Validate file type
      const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'image/tiff', 'image/bmp', 'video/mp4', 'video/webm', 'video/quicktime', 'video/avi']
      if (!validTypes.includes(file.type)) {
        setError('Please select a valid image or video file (JPEG, PNG, GIF, WebP, TIFF, BMP, MP4, WebM, QuickTime, AVI)')
        return
      }

      // Increased file size limit to 100MB for high-quality artwork
      const maxSize = 100 * 1024 * 1024 // 100MB
      if (file.size > maxSize) {
        setError('File size must be less than 100MB')
        return
      }

      setSelectedFile(file)
      setError(null)

      // Create preview for images - using original quality
      if (file.type.startsWith('image/')) {
        const reader = new FileReader()
        reader.onload = (e) => {
          setFilePreview(e.target?.result as string)
        }
        // Read as data URL to preserve original quality
        reader.readAsDataURL(file)
      } else {
        setFilePreview(null)
      }

      // Auto-detect type based on file
      const detectedType = file.type.startsWith('image/') ? 'image' : 'video'
      setFormData(prev => ({ ...prev, type: detectedType }))
    }
  }

  const uploadFile = async (file: File): Promise<string> => {
    try {
      setUploading(true)
      
      // Generate unique filename preserving original extension
      const fileExt = file.name.split('.').pop()?.toLowerCase()
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`
      
      // Upload to Supabase Storage with original file (no compression/processing)
      const { data, error } = await supabase.storage
        .from('artwork-media')
        .upload(fileName, file, {
          // No transformation options - preserve original quality
          cacheControl: '3600',
          upsert: false
        })

      if (error) throw error

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('artwork-media')
        .getPublicUrl(fileName)

      return publicUrl
    } catch (error) {
      console.error('Error uploading file:', error)
      throw new Error('Failed to upload file')
    } finally {
      setUploading(false)
    }
  }

  const handleSave = async () => {
    try {
      setSaving(true)
      setError(null)

      // Validate required fields
      if (!formData.artwork_id) {
        setError('Artwork is required')
        return
      }
      if (!formData.type) {
        setError('Type is required')
        return
      }

      let fileUrl = formData.url

      // Handle file upload for new media or when file is selected
      if (viewMode === 'create' && selectedFile) {
        if (!selectedFile) {
          setError('Please select a file to upload')
          return
        }
        fileUrl = await uploadFile(selectedFile)
      } else if (viewMode === 'edit' && selectedFile) {
        fileUrl = await uploadFile(selectedFile)
      } else if (!fileUrl) {
        setError('Please provide a file or URL')
        return
      }

      // Compute next sort order automatically for the selected artwork
      let nextSortOrder = 0
      if (formData.artwork_id) {
        const { data: existingForArtwork, error: sortError } = await supabase
          .from('artwork_media')
          .select('sort_order')
          .eq('artwork_id', formData.artwork_id)
          .order('sort_order', { ascending: false })
          .limit(1)

        if (!sortError && existingForArtwork && existingForArtwork.length > 0) {
          const currentMax = existingForArtwork[0]?.sort_order || 0
          nextSortOrder = (typeof currentMax === 'number' ? currentMax : parseInt(currentMax as any)) + 1
        }
      }

      // Prepare data for submission
      const submitData = {
        artwork_id: formData.artwork_id,
        type: formData.type,
        url: fileUrl,
        sort_order: nextSortOrder
      }

      console.log('Submitting media data:', submitData)

      if (viewMode === 'create') {
        const { data, error } = await supabase
          .from('artwork_media')
          .insert([submitData])
          .select(`
            *,
            artworks (
              title
            )
          `)

        if (error) {
          console.error('Supabase error:', error)
          throw error
        }
        
        setMedia(prev => [...(data || []), ...prev])
        setSuccess('Media created successfully!')
      } else if (viewMode === 'edit' && editingId) {
        const { error } = await supabase
          .from('artwork_media')
          .update(submitData)
          .eq('media_id', editingId)

        if (error) {
          console.error('Supabase error:', error)
          throw error
        }

        setMedia(prev => prev.map(mediaItem => 
          mediaItem.media_id === editingId ? { ...mediaItem, ...submitData } : mediaItem
        ))
        setSuccess('Media updated successfully!')
      }

      setTimeout(() => {
        setViewMode('preview')
        setEditingId(null)
        setFormData({})
        setSelectedFile(null)
        setFilePreview(null)
        setSuccess(null)
      }, 2000)

    } catch (error) {
      console.error('Error saving media:', error)
      console.error('Error details:', JSON.stringify(error, null, 2))
      
      let errorMessage = 'Unknown error'
      if (error instanceof Error) {
        errorMessage = error.message
      } else if (typeof error === 'object' && error !== null) {
        errorMessage = JSON.stringify(error)
      }
      
      setError(`Failed to save media: ${errorMessage}`)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this media?')) return

    try {
      const { error } = await supabase
        .from('artwork_media')
        .delete()
        .eq('media_id', id)

      if (error) throw error

      setMedia(prev => prev.filter(mediaItem => mediaItem.media_id !== id))
      setSuccess('Media deleted successfully!')
    } catch (error) {
      console.error('Error deleting media:', error)
      setError('Failed to delete media')
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-teal-100 flex items-center justify-center">
        <div className="text-center">
          <div className="loading-spinner mx-auto mb-4"></div>
          <p className="text-gray-600">Loading media...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-teal-100 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl font-bold text-gray-900 mb-2">Manage Media</h1>
              <p className="text-gray-600">Upload and manage artwork media files with original quality preserved</p>
            </div>
            <div className="flex gap-3">
              <button
                className={`btn-primary flex items-center gap-2 ${
                  viewMode === 'preview' ? 'bg-green-600' : 'bg-gray-600'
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
                Add Media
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
              {viewMode === 'create' ? 'Add New Media' : 'Edit Media'}
            </h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Artwork *
                </label>
                <select
                  className="input-field"
                  value={formData.artwork_id || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, artwork_id: e.target.value ? parseInt(e.target.value) : undefined }))}
                >
                  <option value="">Select an artwork</option>
                  {artworks.map(artwork => (
                    <option key={artwork.artwork_id} value={artwork.artwork_id}>
                      {artwork.title}
                    </option>
                  ))}
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Type *
                </label>
                <select
                  className="input-field"
                  value={formData.type || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, type: e.target.value as 'image' | 'video' }))}
                >
                  <option value="">Select type</option>
                  <option value="image">Image</option>
                  <option value="video">Video</option>
                </select>
              </div>
              
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Upload File * (Original Quality Preserved)
                </label>
                <div className="space-y-4">
                  {/* File Input */}
                  <div className="relative">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*,video/*"
                      onChange={handleFileSelect}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-green-500 hover:bg-green-50 transition-colors cursor-pointer"
                    >
                      <div className="text-center">
                        <Upload className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                        <p className="text-sm text-gray-600">
                          {selectedFile ? selectedFile.name : 'Click to select a file'}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">
                          Supports: JPEG, PNG, GIF, WebP, TIFF, BMP, MP4, WebM, QuickTime, AVI (Max 100MB)
                        </p>
                        <p className="text-xs text-green-600 mt-1 font-medium">
                          ✓ Original dimensions and quality preserved
                        </p>
                      </div>
                    </button>
                  </div>

                  {/* File Preview */}
                  {filePreview && (
                    <div className="mt-4">
                      <p className="text-sm font-medium text-gray-700 mb-2">Preview (Original Quality):</p>
                      <div className="relative max-w-xs">
                        <img
                          src={filePreview}
                          alt="File preview"
                          className="w-full h-32 object-contain rounded-lg border border-black bg-white"
                          style={{ imageRendering: 'high-quality' }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Current URL (for edit mode) */}
                  {viewMode === 'edit' && formData.url && !selectedFile && (
                    <div className="mt-4">
                      <p className="text-sm font-medium text-gray-700 mb-2">Current Media:</p>
                      <div className="flex items-center space-x-2">
                        <FileImage className="h-4 w-4 text-gray-400" />
                        <a 
                          href={formData.url} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:text-blue-800 hover:underline truncate"
                        >
                          {truncateText(formData.url, 50)}
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              
              {/* Sort order is auto-assigned; no manual field */}
            </div>
            
            <div className="flex gap-3 mt-6">
              <button
                className="btn-primary flex items-center gap-2"
                onClick={handleSave}
                disabled={saving || uploading || !formData.artwork_id || !formData.type || (!selectedFile && !formData.url)}
              >
                {saving || uploading ? (
                  <div className="loading-spinner" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {saving ? 'Saving...' : uploading ? 'Uploading...' : 'Save Media'}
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

        {/* Media Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {media.map((mediaItem) => (
            <div
              key={mediaItem.media_id}
              className="card p-6 hover:shadow-lg transition-shadow"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center">
                  <div className="p-3 bg-green-100 rounded-full mr-4">
                    {mediaItem.type === 'image' ? (
                      <Image className="h-6 w-6 text-green-600" />
                    ) : (
                      <Video className="h-6 w-6 text-green-600" />
                    )}
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">
                      {(mediaItem as any).artworks?.title || 'Unknown Artwork'}
                    </h3>
                    <p className="text-sm text-gray-600 capitalize">{mediaItem.type}</p>
                  </div>
                </div>
                
                {viewMode === 'preview' && (
                  <div className="flex gap-2">
                    <button
                      className="p-2 text-green-600 hover:bg-green-100 rounded-lg transition-colors"
                      onClick={() => handleEdit(mediaItem)}
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      className="p-2 text-red-600 hover:bg-red-100 rounded-lg transition-colors"
                      onClick={() => handleDelete(mediaItem.media_id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
              
              <div className="space-y-2 text-sm text-gray-500">
                <div className="flex items-center">
                  <span className="font-medium">URL:</span>
                  <a 
                    href={mediaItem.url} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="ml-2 truncate text-blue-600 hover:text-blue-800 hover:underline"
                  >
                    {truncateText(mediaItem.url, 30)}
                  </a>
                </div>
                {mediaItem.sort_order !== undefined && (
                  <div className="flex items-center">
                    <ArrowUpDown className="h-4 w-4 mr-2" />
                    <span>Order: {mediaItem.sort_order}</span>
                  </div>
                )}
                <div className="flex items-center">
                  <span>Added: {formatDate(mediaItem.created_at || new Date().toISOString())}</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {media.length === 0 && (
          <div className="text-center py-12">
            <Image className="h-16 w-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-600 mb-2">No media found</h3>
            <p className="text-gray-500">Add your first media file to get started</p>
          </div>
        )}
      </div>
    </div>
  )
}