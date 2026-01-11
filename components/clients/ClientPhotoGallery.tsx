import React, { useState } from 'react';
import {
  Image, Plus, Heart, Eye, EyeOff, Trash2, X, Camera,
  Calendar, User, Scissors, ChevronLeft, ChevronRight, Star
} from 'lucide-react';
import { ServicePhoto } from '../../types';

interface ClientPhotoGalleryProps {
  photos: ServicePhoto[];
  onAdd: (photo: Partial<ServicePhoto>) => void;
  onDelete: (photoId: string) => void;
}

const PHOTO_TYPES = [
  { value: 'before', label: 'Before', color: 'blue' },
  { value: 'after', label: 'After', color: 'green' },
  { value: 'inspiration', label: 'Inspiration', color: 'purple' },
  { value: 'result', label: 'Result', color: 'indigo' }
];

const ClientPhotoGallery: React.FC<ClientPhotoGalleryProps> = ({
  photos,
  onAdd,
  onDelete
}) => {
  const [isAdding, setIsAdding] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<ServicePhoto | null>(null);
  const [filter, setFilter] = useState<string>('all');
  const [newPhoto, setNewPhoto] = useState({
    photoUrl: '',
    photoType: 'after' as ServicePhoto['photoType'],
    caption: '',
    serviceName: '',
    consentGiven: true,
    isPublic: false
  });

  const handleAdd = () => {
    if (!newPhoto.photoUrl.trim()) return;
    onAdd(newPhoto);
    setNewPhoto({
      photoUrl: '',
      photoType: 'after',
      caption: '',
      serviceName: '',
      consentGiven: true,
      isPublic: false
    });
    setIsAdding(false);
  };

  const handleDelete = (photoId: string) => {
    if (confirm('Are you sure you want to delete this photo?')) {
      onDelete(photoId);
      if (selectedPhoto?.photoId === photoId) {
        setSelectedPhoto(null);
      }
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const getTypeColor = (type: string) => {
    const typeInfo = PHOTO_TYPES.find(t => t.value === type);
    switch (typeInfo?.color) {
      case 'blue': return 'bg-blue-100 text-blue-700';
      case 'green': return 'bg-green-100 text-green-700';
      case 'purple': return 'bg-purple-100 text-purple-700';
      case 'indigo': return 'bg-indigo-100 text-indigo-700';
      default: return 'bg-gray-100 text-gray-700';
    }
  };

  const filteredPhotos = photos.filter(
    photo => filter === 'all' || photo.photoType === filter
  );

  const navigatePhoto = (direction: 'prev' | 'next') => {
    if (!selectedPhoto) return;
    const currentIndex = filteredPhotos.findIndex(p => p.photoId === selectedPhoto.photoId);
    const newIndex = direction === 'prev'
      ? (currentIndex - 1 + filteredPhotos.length) % filteredPhotos.length
      : (currentIndex + 1) % filteredPhotos.length;
    setSelectedPhoto(filteredPhotos[newIndex]);
  };

  return (
    <div className="space-y-4">
      {/* Header with Add Button and Filter */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <select
            value={filter}
            onChange={e => setFilter(e.target.value)}
            className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">All Photos ({photos.length})</option>
            {PHOTO_TYPES.map(type => (
              <option key={type.value} value={type.value}>
                {type.label} ({photos.filter(p => p.photoType === type.value).length})
              </option>
            ))}
          </select>
          <span className="text-sm text-gray-500">
            <Star className="w-3.5 h-3.5 inline mr-1" />
            {photos.filter(p => p.isFavorite).length} favorites
          </span>
        </div>

        <button
          onClick={() => setIsAdding(true)}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Photo
        </button>
      </div>

      {/* Add Photo Form */}
      {isAdding && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-4">
          <h4 className="font-medium text-gray-900 mb-3">Add New Photo</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Photo URL</label>
              <input
                type="url"
                value={newPhoto.photoUrl}
                onChange={e => setNewPhoto({ ...newPhoto, photoUrl: e.target.value })}
                placeholder="https://example.com/photo.jpg"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Photo Type</label>
              <select
                value={newPhoto.photoType}
                onChange={e => setNewPhoto({ ...newPhoto, photoType: e.target.value as ServicePhoto['photoType'] })}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg"
              >
                {PHOTO_TYPES.map(type => (
                  <option key={type.value} value={type.value}>{type.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Service Name</label>
              <input
                type="text"
                value={newPhoto.serviceName}
                onChange={e => setNewPhoto({ ...newPhoto, serviceName: e.target.value })}
                placeholder="e.g., Haircut, Color Treatment"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Caption</label>
              <input
                type="text"
                value={newPhoto.caption}
                onChange={e => setNewPhoto({ ...newPhoto, caption: e.target.value })}
                placeholder="Optional description"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-6 mt-4">
            <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
              <input
                type="checkbox"
                checked={newPhoto.consentGiven}
                onChange={e => setNewPhoto({ ...newPhoto, consentGiven: e.target.checked })}
                className="rounded text-indigo-600"
              />
              Client consent received
            </label>

            <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
              <input
                type="checkbox"
                checked={newPhoto.isPublic}
                onChange={e => setNewPhoto({ ...newPhoto, isPublic: e.target.checked })}
                className="rounded text-indigo-600"
              />
              Allow in portfolio
            </label>

            <div className="flex-1" />

            <button
              onClick={() => setIsAdding(false)}
              className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleAdd}
              disabled={!newPhoto.photoUrl.trim() || !newPhoto.consentGiven}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Save Photo
            </button>
          </div>
        </div>
      )}

      {/* Photo Grid */}
      {filteredPhotos.length === 0 ? (
        <div className="text-center py-12">
          <Image className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No Photos Yet</h3>
          <p className="text-gray-500">Add before/after photos to track client transformations.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {filteredPhotos.map(photo => (
            <div
              key={photo.photoId}
              className="group relative aspect-square rounded-lg overflow-hidden bg-gray-100 cursor-pointer"
              onClick={() => setSelectedPhoto(photo)}
            >
              <img
                src={photo.thumbnailUrl || photo.photoUrl}
                alt={photo.caption || 'Service photo'}
                className="w-full h-full object-cover transition-transform group-hover:scale-105"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><rect fill="%23e5e7eb" width="100" height="100"/><text fill="%239ca3af" font-size="14" x="50%" y="50%" text-anchor="middle" dy=".3em">No Image</text></svg>';
                }}
              />

              {/* Overlay with type badge */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                <div className="absolute bottom-2 left-2 right-2">
                  {photo.serviceName && (
                    <p className="text-white text-sm truncate">{photo.serviceName}</p>
                  )}
                </div>
              </div>

              {/* Type Badge */}
              <span className={`absolute top-2 left-2 px-2 py-0.5 rounded text-xs font-medium ${getTypeColor(photo.photoType)}`}>
                {photo.photoType}
              </span>

              {/* Indicators */}
              <div className="absolute top-2 right-2 flex items-center gap-1">
                {photo.isFavorite && (
                  <span className="p-1 bg-white/90 rounded-full">
                    <Heart className="w-3 h-3 text-red-500 fill-red-500" />
                  </span>
                )}
                {photo.isPublic && (
                  <span className="p-1 bg-white/90 rounded-full">
                    <Eye className="w-3 h-3 text-green-500" />
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Photo Lightbox */}
      {selectedPhoto && (
        <div
          className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center"
          onClick={() => setSelectedPhoto(null)}
        >
          <button
            onClick={e => { e.stopPropagation(); setSelectedPhoto(null); }}
            className="absolute top-4 right-4 p-2 text-white/80 hover:text-white"
          >
            <X className="w-6 h-6" />
          </button>

          <button
            onClick={e => { e.stopPropagation(); navigatePhoto('prev'); }}
            className="absolute left-4 p-2 text-white/80 hover:text-white"
          >
            <ChevronLeft className="w-8 h-8" />
          </button>

          <button
            onClick={e => { e.stopPropagation(); navigatePhoto('next'); }}
            className="absolute right-4 p-2 text-white/80 hover:text-white"
          >
            <ChevronRight className="w-8 h-8" />
          </button>

          <div className="max-w-4xl max-h-[90vh] flex flex-col" onClick={e => e.stopPropagation()}>
            <img
              src={selectedPhoto.photoUrl}
              alt={selectedPhoto.caption || 'Service photo'}
              className="max-h-[70vh] object-contain rounded-lg"
            />

            <div className="bg-white/10 backdrop-blur-sm rounded-lg p-4 mt-4 text-white">
              <div className="flex items-center justify-between mb-2">
                <span className={`px-2 py-0.5 rounded text-xs font-medium ${getTypeColor(selectedPhoto.photoType)}`}>
                  {selectedPhoto.photoType}
                </span>
                <button
                  onClick={() => handleDelete(selectedPhoto.photoId)}
                  className="p-2 text-red-400 hover:text-red-300 hover:bg-red-500/20 rounded-lg"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {selectedPhoto.caption && (
                <p className="text-lg mb-2">{selectedPhoto.caption}</p>
              )}

              <div className="flex items-center gap-4 text-sm text-white/70">
                {selectedPhoto.serviceName && (
                  <span className="flex items-center gap-1">
                    <Scissors className="w-4 h-4" />
                    {selectedPhoto.serviceName}
                  </span>
                )}
                {selectedPhoto.staffName && (
                  <span className="flex items-center gap-1">
                    <User className="w-4 h-4" />
                    {selectedPhoto.staffName}
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <Calendar className="w-4 h-4" />
                  {formatDate(selectedPhoto.takenAt)}
                </span>
              </div>

              <div className="flex items-center gap-4 mt-3">
                {selectedPhoto.isFavorite && (
                  <span className="flex items-center gap-1 text-red-400">
                    <Heart className="w-4 h-4 fill-red-400" />
                    Favorite
                  </span>
                )}
                {selectedPhoto.isPublic ? (
                  <span className="flex items-center gap-1 text-green-400">
                    <Eye className="w-4 h-4" />
                    In Portfolio
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-gray-400">
                    <EyeOff className="w-4 h-4" />
                    Private
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ClientPhotoGallery;
