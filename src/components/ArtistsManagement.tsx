'use client'

import { useState, useEffect } from 'react'
import { supabase, Artist } from '@/lib/supabase'
import { Plus, Edit2, Trash2, Eye, Save, X, User } from 'lucide-react'
import { formatDate, truncateText } from '@/lib/utils'

type ViewMode = 'preview' | 'create' | 'edit'

export default function ArtistsManagement() {
  const [artists, setArtists] = useState<Artist[]>([])
  const [loading, setLoading] = useState(true)
  const [viewMode, setViewMode] = useState<ViewMode>('preview')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [formData, setFormData] = useState<Partial<Artist>>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  useEffect(() => {
    fetchArtists()
  }, [])

  const fetchArtists = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('artists')
        .select('*')
        .order('name', { ascending: true })

      if (error) throw error
      setArtists(data || [])
    } catch (error) {
      console.error('Error fetching artists:', error)
      setError('Failed to fetch artists')
    } finally {
      setLoading(false)
    }
  }

  const handleCreate = () => {
    setViewMode('create')
    setFormData({})
    setError(null)
    setSuccess(null)
  }

  const handleEdit = (artist: Artist) => {
    setViewMode('edit')
    setEditingId(artist.artist_id)
    setFormData(artist)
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

      if (viewMode === 'create') {
        const { data, error } = await supabase
          .from('artists')
          .insert([formData])
          .select()

        if (error) throw error
        
        setArtists(prev => [...prev, ...(data || [])])
        setSuccess('Artist created successfully!')
      } else if (viewMode === 'edit' && editingId) {
        const { error } = await supabase
          .from('artists')
          .update(formData)
          .eq('artist_id', editingId)

        if (error) throw error

        setArtists(prev => prev.map(artist => 
          artist.artist_id === editingId ? { ...artist, ...formData } : artist
        ))
        setSuccess('Artist updated successfully!')
      }

      setTimeout(() => {
        setViewMode('preview')
        setEditingId(null)
        setFormData({})
        setSuccess(null)
      }, 2000)

    } catch (error) {
      console.error('Error saving artist:', error)
      console.error('Error details:', JSON.stringify(error, null, 2))
      setError(`Failed to save artist: ${error instanceof Error ? error.message : 'Unknown error'}`)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this artist?')) return

    try {
      const { error } = await supabase
        .from('artists')
        .delete()
        .eq('artist_id', id)

      if (error) throw error

      setArtists(prev => prev.filter(artist => artist.artist_id !== id))
      setSuccess('Artist deleted successfully!')
    } catch (error) {
      console.error('Error deleting artist:', error)
      setError('Failed to delete artist')
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="text-center">
          <div className="loading-spinner mx-auto mb-4"></div>
          <p className="text-gray-600">Loading artists...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl font-bold text-gray-900 mb-2">Manage Artists</h1>
              <p className="text-gray-600">Create, edit, and manage artist profiles</p>
            </div>
            <div className="flex gap-3">
              <button
                className={`btn-primary flex items-center gap-2 ${
                  viewMode === 'preview' ? 'bg-blue-600' : 'bg-gray-600'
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
                Create Artist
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
              {viewMode === 'create' ? 'Create New Artist' : 'Edit Artist'}
            </h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Name *
                </label>
                <input
                  type="text"
                  className="input-field"
                  value={formData.name || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="Enter artist name"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Nationality
                </label>
                <input
                  type="text"
                  className="input-field"
                  value={formData.nationality || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, nationality: e.target.value }))}
                  placeholder="Enter nationality"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Date of Birth
                </label>
                <input
                  type="date"
                  className="input-field"
                  value={formData.dob || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, dob: e.target.value }))}
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Contact
                </label>
                <input
                  type="text"
                  className="input-field"
                  value={formData.contact || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, contact: e.target.value }))}
                  placeholder="Enter contact information"
                />
              </div>
              
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Bio
                </label>
                <textarea
                  className="input-field h-24 resize-none"
                  value={formData.bio || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, bio: e.target.value }))}
                  placeholder="Enter artist biography"
                />
              </div>
            </div>
            
            <div className="flex gap-3 mt-6">
              <button
                className="btn-primary flex items-center gap-2"
                onClick={handleSave}
                disabled={saving || !formData.name}
              >
                {saving ? (
                  <div className="loading-spinner" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {saving ? 'Saving...' : 'Save Artist'}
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

        {/* Artists Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {artists.map((artist) => (
            <div
              key={artist.artist_id}
              className="card p-6 hover:shadow-lg transition-shadow"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center">
                  <div className="p-3 bg-blue-100 rounded-full mr-4">
                    <User className="h-6 w-6 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-gray-900">
                      {artist.name}
                    </h3>
                    {artist.nationality && (
                      <p className="text-sm text-gray-600">{artist.nationality}</p>
                    )}
                  </div>
                </div>
                
                {viewMode === 'preview' && (
                  <div className="flex gap-2">
                    <button
                      className="p-2 text-blue-600 hover:bg-blue-100 rounded-lg transition-colors"
                      onClick={() => handleEdit(artist)}
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      className="p-2 text-red-600 hover:bg-red-100 rounded-lg transition-colors"
                      onClick={() => handleDelete(artist.artist_id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
              
              {artist.bio && (
                <p className="text-gray-600 text-sm mb-4">
                  {viewMode === 'preview' ? truncateText(artist.bio, 100) : artist.bio}
                </p>
              )}
              
              <div className="space-y-2 text-sm text-gray-500">
                {artist.dob && (
                  <p>Born: {formatDate(artist.dob)}</p>
                )}
                {artist.contact && (
                  <p>Contact: {artist.contact}</p>
                )}
              </div>
            </div>
          ))}
        </div>

        {artists.length === 0 && (
          <div className="text-center py-12">
            <User className="h-16 w-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-600 mb-2">No artists found</h3>
            <p className="text-gray-500">Create your first artist to get started</p>
          </div>
        )}
      </div>
    </div>
  )
}