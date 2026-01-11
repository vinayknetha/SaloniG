import React, { useState } from 'react';
import {
  MessageSquare, Plus, Pin, AlertCircle, Clock, User, Edit2,
  Trash2, Save, X, Tag, Heart, AlertTriangle, Sparkles
} from 'lucide-react';
import { ClientNote } from '../../types';

interface ClientNotesSectionProps {
  notes: ClientNote[];
  onAdd: (note: Partial<ClientNote>) => void;
  onUpdate: (noteId: string, updates: Partial<ClientNote>) => void;
  onDelete: (noteId: string) => void;
}

const NOTE_TYPES = [
  { value: 'general', label: 'General', icon: MessageSquare, color: 'gray' },
  { value: 'style', label: 'Style', icon: Sparkles, color: 'purple' },
  { value: 'preference', label: 'Preference', icon: Heart, color: 'pink' },
  { value: 'issue', label: 'Issue', icon: AlertTriangle, color: 'red' },
  { value: 'followup', label: 'Follow-up', icon: Clock, color: 'blue' },
  { value: 'allergy', label: 'Allergy', icon: AlertCircle, color: 'orange' }
];

const ClientNotesSection: React.FC<ClientNotesSectionProps> = ({
  notes,
  onAdd,
  onUpdate,
  onDelete
}) => {
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newNote, setNewNote] = useState({
    content: '',
    noteType: 'general' as ClientNote['noteType'],
    isPinned: false,
    isImportant: false
  });
  const [editNote, setEditNote] = useState({
    content: '',
    noteType: 'general' as ClientNote['noteType'],
    isPinned: false,
    isImportant: false
  });
  const [filter, setFilter] = useState<string>('all');

  const handleAdd = () => {
    if (!newNote.content.trim()) return;
    onAdd(newNote);
    setNewNote({
      content: '',
      noteType: 'general',
      isPinned: false,
      isImportant: false
    });
    setIsAdding(false);
  };

  const startEdit = (note: ClientNote) => {
    setEditingId(note.noteId);
    setEditNote({
      content: note.content,
      noteType: note.noteType,
      isPinned: note.isPinned,
      isImportant: note.isImportant
    });
  };

  const handleUpdate = () => {
    if (!editingId || !editNote.content.trim()) return;
    onUpdate(editingId, editNote);
    setEditingId(null);
  };

  const handleDelete = (noteId: string) => {
    if (confirm('Are you sure you want to delete this note?')) {
      onDelete(noteId);
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    });
  };

  const getNoteTypeInfo = (type: string) => {
    return NOTE_TYPES.find(t => t.value === type) || NOTE_TYPES[0];
  };

  const getColorClasses = (color: string) => {
    const colors: Record<string, { bg: string; text: string; border: string }> = {
      gray: { bg: 'bg-gray-100', text: 'text-gray-600', border: 'border-gray-200' },
      purple: { bg: 'bg-purple-100', text: 'text-purple-600', border: 'border-purple-200' },
      pink: { bg: 'bg-pink-100', text: 'text-pink-600', border: 'border-pink-200' },
      red: { bg: 'bg-red-100', text: 'text-red-600', border: 'border-red-200' },
      blue: { bg: 'bg-blue-100', text: 'text-blue-600', border: 'border-blue-200' },
      orange: { bg: 'bg-orange-100', text: 'text-orange-600', border: 'border-orange-200' }
    };
    return colors[color] || colors.gray;
  };

  // Filter and sort notes
  const filteredNotes = notes
    .filter(note => filter === 'all' || note.noteType === filter)
    .sort((a, b) => {
      // Pinned notes first
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      // Then by date (newest first)
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  const pinnedCount = notes.filter(n => n.isPinned).length;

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
            <option value="all">All Notes ({notes.length})</option>
            {NOTE_TYPES.map(type => (
              <option key={type.value} value={type.value}>
                {type.label} ({notes.filter(n => n.noteType === type.value).length})
              </option>
            ))}
          </select>
          {pinnedCount > 0 && (
            <span className="text-sm text-gray-500">
              <Pin className="w-3.5 h-3.5 inline mr-1" />
              {pinnedCount} pinned
            </span>
          )}
        </div>

        <button
          onClick={() => setIsAdding(true)}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Note
        </button>
      </div>

      {/* Add Note Form */}
      {isAdding && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-3">
            <h4 className="font-medium text-gray-900">New Note</h4>
          </div>
          <textarea
            value={newNote.content}
            onChange={e => setNewNote({ ...newNote, content: e.target.value })}
            placeholder="Write your note here..."
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 min-h-[100px]"
            autoFocus
          />
          <div className="flex items-center gap-4 mt-3">
            <select
              value={newNote.noteType}
              onChange={e => setNewNote({ ...newNote, noteType: e.target.value as ClientNote['noteType'] })}
              className="px-3 py-2 border border-gray-200 rounded-lg text-sm"
            >
              {NOTE_TYPES.map(type => (
                <option key={type.value} value={type.value}>{type.label}</option>
              ))}
            </select>

            <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
              <input
                type="checkbox"
                checked={newNote.isPinned}
                onChange={e => setNewNote({ ...newNote, isPinned: e.target.checked })}
                className="rounded text-indigo-600"
              />
              <Pin className="w-4 h-4" />
              Pin
            </label>

            <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
              <input
                type="checkbox"
                checked={newNote.isImportant}
                onChange={e => setNewNote({ ...newNote, isImportant: e.target.checked })}
                className="rounded text-indigo-600"
              />
              <AlertCircle className="w-4 h-4" />
              Important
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
              disabled={!newNote.content.trim()}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Save Note
            </button>
          </div>
        </div>
      )}

      {/* Notes List */}
      {filteredNotes.length === 0 ? (
        <div className="text-center py-12">
          <MessageSquare className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No Notes Yet</h3>
          <p className="text-gray-500">Add notes to keep track of client preferences and history.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredNotes.map(note => {
            const typeInfo = getNoteTypeInfo(note.noteType);
            const colorClasses = getColorClasses(typeInfo.color);
            const isEditing = editingId === note.noteId;
            const TypeIcon = typeInfo.icon;

            return (
              <div
                key={note.noteId}
                className={`border rounded-lg overflow-hidden ${
                  note.isPinned ? 'ring-2 ring-indigo-200' : ''
                } ${note.isImportant ? colorClasses.border : 'border-gray-200'}`}
              >
                {/* Note Header */}
                <div className={`flex items-center justify-between px-4 py-2 ${
                  note.isImportant ? colorClasses.bg : 'bg-gray-50'
                }`}>
                  <div className="flex items-center gap-2">
                    <span className={`flex items-center gap-1.5 text-sm font-medium ${colorClasses.text}`}>
                      <TypeIcon className="w-4 h-4" />
                      {typeInfo.label}
                    </span>
                    {note.isPinned && (
                      <Pin className="w-4 h-4 text-indigo-500" />
                    )}
                    {note.isImportant && (
                      <AlertCircle className="w-4 h-4 text-red-500" />
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-sm text-gray-500">
                    {note.createdByName && (
                      <span className="flex items-center gap-1">
                        <User className="w-3.5 h-3.5" />
                        {note.createdByName}
                      </span>
                    )}
                    <span>{formatDate(note.createdAt)}</span>
                  </div>
                </div>

                {/* Note Content */}
                <div className="p-4">
                  {isEditing ? (
                    <div className="space-y-3">
                      <textarea
                        value={editNote.content}
                        onChange={e => setEditNote({ ...editNote, content: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 min-h-[100px]"
                      />
                      <div className="flex items-center gap-4">
                        <select
                          value={editNote.noteType}
                          onChange={e => setEditNote({ ...editNote, noteType: e.target.value as ClientNote['noteType'] })}
                          className="px-3 py-2 border border-gray-200 rounded-lg text-sm"
                        >
                          {NOTE_TYPES.map(type => (
                            <option key={type.value} value={type.value}>{type.label}</option>
                          ))}
                        </select>

                        <label className="flex items-center gap-2 text-sm cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editNote.isPinned}
                            onChange={e => setEditNote({ ...editNote, isPinned: e.target.checked })}
                            className="rounded"
                          />
                          Pin
                        </label>

                        <label className="flex items-center gap-2 text-sm cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editNote.isImportant}
                            onChange={e => setEditNote({ ...editNote, isImportant: e.target.checked })}
                            className="rounded"
                          />
                          Important
                        </label>

                        <div className="flex-1" />

                        <button
                          onClick={() => setEditingId(null)}
                          className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg"
                        >
                          <X className="w-4 h-4" />
                        </button>
                        <button
                          onClick={handleUpdate}
                          className="p-2 text-green-600 hover:bg-green-50 rounded-lg"
                        >
                          <Save className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between">
                      <p className="text-gray-800 whitespace-pre-wrap">{note.content}</p>
                      <div className="flex items-center gap-1 ml-4">
                        <button
                          onClick={() => startEdit(note)}
                          className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(note.noteId)}
                          className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ClientNotesSection;
