'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { ListPlus, Check, Plus, Trash2, X } from 'lucide-react'
import { useAppStore, type AnnotationPlaylist } from '@/store/useAppStore'
import { apiFetch } from '@/lib/api'
import { cn } from '@/lib/utils'

interface AddToPlaylistPopoverProps {
  annotationId: string
  onClose: () => void
}

export function AddToPlaylistPopover({ annotationId, onClose }: AddToPlaylistPopoverProps) {
  const {
    annotationPlaylists,
    setAnnotationPlaylists,
    updateAnnotationPlaylist,
  } = useAppStore()

  const [newName, setNewName] = useState('')
  const [creating, setCreating] = useState(false)
  const [addedSet, setAddedSet] = useState<Set<string>>(new Set())
  const [addingSet, setAddingSet] = useState<Set<string>>(new Set())
  const popoverRef = useRef<HTMLDivElement>(null)

  // Fetch playlists on mount
  useEffect(() => {
    apiFetch('/api/annotation-playlists').then(setAnnotationPlaylists).catch((err) => console.error('Failed to load playlists:', err))
  }, [setAnnotationPlaylists])

  // Close on click outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        onClose()
      }
    }
    const timer = setTimeout(() => document.addEventListener('mousedown', handler), 0)
    return () => { clearTimeout(timer); document.removeEventListener('mousedown', handler) }
  }, [onClose])

  const handleAdd = useCallback(async (playlistId: string) => {
    if (addingSet.has(playlistId)) return
    setAddingSet((prev) => new Set(prev).add(playlistId))
    try {
      await apiFetch(`/api/annotation-playlists/${playlistId}/items`, {
        method: 'POST',
        body: JSON.stringify({ annotationId }),
      })
      setAddedSet((prev) => new Set(prev).add(playlistId))
      // Refresh to get updated item count
      const updated = await apiFetch('/api/annotation-playlists')
      setAnnotationPlaylists(updated)
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('409')) {
        setAddedSet((prev) => new Set(prev).add(playlistId))
      }
    } finally {
      setAddingSet((prev) => {
        const next = new Set(prev)
        next.delete(playlistId)
        return next
      })
    }
  }, [annotationId, addingSet, setAnnotationPlaylists])

  const handleCreate = async () => {
    if (!newName.trim() || creating) return
    setCreating(true)
    try {
      const pl = await apiFetch('/api/annotation-playlists', {
        method: 'POST',
        body: JSON.stringify({ name: newName.trim() }),
      }) as AnnotationPlaylist
      setAnnotationPlaylists([pl, ...annotationPlaylists])
      setNewName('')
      // Immediately add the annotation to the new playlist
      await apiFetch(`/api/annotation-playlists/${pl.id}/items`, {
        method: 'POST',
        body: JSON.stringify({ annotationId }),
      })
      setAddedSet((prev) => new Set(prev).add(pl.id))
      const updated = await apiFetch('/api/annotation-playlists')
      setAnnotationPlaylists(updated)
    } catch {}
    setCreating(false)
  }

  return (
    <div
      ref={popoverRef}
      className="absolute z-50 right-0 top-full mt-1.5 w-64 rounded-xl border border-violet-200/80 dark:border-violet-700/50 bg-white dark:bg-slate-900 shadow-xl shadow-violet-500/10 overflow-hidden"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div className="px-3 py-2 border-b border-violet-100 dark:border-violet-800/30">
        <div className="flex items-center gap-2">
          <ListPlus className="w-4 h-4 text-violet-500" />
          <span className="text-xs font-semibold text-foreground">Add to Playlist</span>
        </div>
      </div>

      {/* Create new */}
      <div className="px-3 py-2 border-b border-violet-100 dark:border-violet-800/30">
        <div className="flex gap-1.5">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handleCreate() }}
            placeholder="New playlist name..."
            className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-violet-200 dark:border-violet-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-violet-500 text-foreground placeholder:text-muted-foreground"
            autoFocus
          />
          <button
            onClick={handleCreate}
            disabled={creating || !newName.trim()}
            className="px-2 py-1.5 rounded-lg bg-violet-600 text-white text-xs font-medium hover:bg-violet-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Existing playlists */}
      <div className="max-h-48 overflow-y-auto">
        {annotationPlaylists.length === 0 ? (
          <div className="px-3 py-4 text-center">
            <p className="text-xs text-muted-foreground">No playlists yet</p>
          </div>
        ) : (
          annotationPlaylists.map((pl) => {
            const isAdded = addedSet.has(pl.id)
            const isAdding = addingSet.has(pl.id)
            return (
              <button
                key={pl.id}
                onClick={() => !isAdded && handleAdd(pl.id)}
                disabled={isAdded || isAdding}
                className={cn(
                  'w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-violet-50 dark:hover:bg-violet-900/20 transition-colors',
                  isAdded && 'opacity-60'
                )}
              >
                <div className={cn(
                  'w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0',
                  isAdded
                    ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600'
                    : 'bg-violet-100 dark:bg-violet-900/30 text-violet-500'
                )}>
                  {isAdded ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : isAdding ? (
                    <div className="w-3 h-3 border-2 border-violet-300 border-t-violet-600 rounded-full animate-spin" />
                  ) : (
                    <ListPlus className="w-3.5 h-3.5" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-foreground truncate">{pl.name}</p>
                  <p className="text-[10px] text-muted-foreground">
                    {pl._count?.items ?? pl.items?.length ?? 0} item{(pl._count?.items ?? pl.items?.length ?? 0) !== 1 ? 's' : ''}
                  </p>
                </div>
              </button>
            )
          })
        )}
      </div>
    </div>
  )
}