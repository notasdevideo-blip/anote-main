'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ListPlus,
  Play,
  Trash2,
  ChevronDown,
  ChevronRight,
  Plus,
  GripVertical,
  X,
} from 'lucide-react'
import { useAppStore, type AnnotationPlaylist } from '@/store/useAppStore'
import { apiFetch, formatTimestamp } from '@/lib/api'
import { cn } from '@/lib/utils'

export function AnnotationPlaylistManager() {
  const {
    annotationPlaylists,
    setAnnotationPlaylists,
    addAnnotationPlaylist,
    removeAnnotationPlaylist,
    setCurrentAnnotationPlaylist,
    setAnnotationPlaylistIndex,
    setCurrentVideo,
    setCurrentAnnotations,
    setView,
  } = useAppStore()

  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [newName, setNewName] = useState('')
  const [creating, setCreating] = useState(false)
  const dragItemRef = useRef<number | null>(null)

  // Fetch playlists
  useEffect(() => {
    apiFetch('/api/annotation-playlists').then(setAnnotationPlaylists).catch((err) => console.error('Failed to load annotation playlists:', err))
  }, [setAnnotationPlaylists])

  const handleCreate = async () => {
    if (!newName.trim() || creating) return
    setCreating(true)
    try {
      const pl = await apiFetch('/api/annotation-playlists', {
        method: 'POST',
        body: JSON.stringify({ name: newName.trim() }),
      }) as AnnotationPlaylist
      addAnnotationPlaylist(pl)
      setNewName('')
    } catch {}
    setCreating(false)
  }

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/api/annotation-playlists/${id}`, { method: 'DELETE' })
      removeAnnotationPlaylist(id)
      if (expandedId === id) setExpandedId(null)
    } catch {}
  }

  const handleRemoveItem = async (playlistId: string, annotationId: string) => {
    try {
      await apiFetch(`/api/annotation-playlists/${playlistId}/items`, {
        method: 'DELETE',
        body: JSON.stringify({ annotationId }),
      })
      // Refresh
      const updated = await apiFetch('/api/annotation-playlists')
      setAnnotationPlaylists(updated)
    } catch {}
  }

  const handlePlay = async (pl: AnnotationPlaylist, startIndex: number = 0) => {
    // Fetch full playlist with items
    const full = await apiFetch(`/api/annotation-playlists/${pl.id}`) as AnnotationPlaylist
    if (!full.items?.length) return

    // Load the first annotation's video
    const firstItem = full.items[startIndex]
    const videoId = firstItem.annotation.videoId
    const video = full.items.map(i => i.annotation.video).find(v => v.id === videoId)
    if (!video) return

    setCurrentAnnotationPlaylist(full)
    setAnnotationPlaylistIndex(startIndex)
    setView('annotate')

    // Load video data
    try {
      const videoData = await apiFetch(`/api/videos/${videoId}`)
      setCurrentVideo(videoData)
      const annotations = await apiFetch(`/api/videos/${videoId}/annotations`)
      setCurrentAnnotations(annotations)
    } catch {}
  }

  const handleReorder = async (pl: AnnotationPlaylist, fromIdx: number, toIdx: number) => {
    if (!pl.items || fromIdx === toIdx) return
    const newOrder = [...pl.items]
    const [moved] = newOrder.splice(fromIdx, 1)
    newOrder.splice(toIdx, 0, moved)
    const ids = newOrder.map(i => i.annotationId)

    try {
      await apiFetch(`/api/annotation-playlists/${pl.id}/reorder`, {
        method: 'POST',
        body: JSON.stringify({ orderedAnnotationIds: ids }),
      })
      const updated = await apiFetch('/api/annotation-playlists')
      setAnnotationPlaylists(updated)
    } catch {}
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ListPlus className="w-4 h-4 text-violet-500" />
          <h3 className="text-sm font-semibold text-foreground">Annotation Playlists</h3>
        </div>
      </div>

      {/* Create form */}
      <div className="flex gap-2">
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') handleCreate() }}
          placeholder="New annotation playlist..."
          className="flex-1 px-3 py-2 text-sm rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white/80 dark:bg-slate-950/50 focus:outline-none focus:ring-2 focus:ring-violet-500 placeholder:text-muted-foreground transition-all"
        />
        <button
          onClick={handleCreate}
          disabled={creating || !newName.trim()}
          className="px-3 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 text-white text-sm font-medium shadow-lg shadow-violet-500/25 hover:shadow-violet-500/40 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {creating ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Plus className="w-4 h-4" />}
        </button>
      </div>

      {/* Playlist list */}
      {annotationPlaylists.length === 0 ? (
        <p className="text-xs text-muted-foreground py-4 text-center">
          No annotation playlists yet. Create one above, then add annotations using the playlist button on any annotation.
        </p>
      ) : (
        <div className="space-y-2">
          {annotationPlaylists.map((pl) => {
            const isExpanded = expandedId === pl.id
            const items = pl.items || []
            return (
              <div
                key={pl.id}
                className="rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white/80 dark:bg-violet-950/20 backdrop-blur-sm overflow-hidden"
              >
                {/* Header */}
                <div
                  className="flex items-center gap-2 px-3 py-2.5 cursor-pointer hover:bg-violet-50/50 dark:hover:bg-violet-900/10 transition-colors"
                  onClick={() => setExpandedId(isExpanded ? null : pl.id)}
                >
                  {isExpanded ? (
                    <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{pl.name}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {items.length} item{items.length !== 1 ? 's' : ''}
                      {pl.description && ` · ${pl.description}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => handlePlay(pl)}
                      disabled={items.length === 0}
                      className="p-1.5 rounded-lg text-violet-500 hover:bg-violet-100 dark:hover:bg-violet-900/30 transition-colors disabled:opacity-30"
                      title="Play all"
                    >
                      <Play className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(pl.id)}
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                      title="Delete playlist"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Expanded items */}
                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="border-t border-violet-100 dark:border-violet-800/20">
                        {items.length === 0 ? (
                          <div className="px-3 py-4 text-center">
                            <p className="text-xs text-muted-foreground">No annotations yet</p>
                            <p className="text-[10px] text-muted-foreground mt-0.5">
                              Click the playlist icon on any annotation to add it
                            </p>
                          </div>
                        ) : (
                          items.map((item, idx) => (
                            <div
                              key={item.id}
                              className="flex items-center gap-2 px-3 py-2 hover:bg-violet-50/50 dark:hover:bg-violet-900/10 transition-colors group/item border-b border-violet-50 dark:border-violet-900/10 last:border-b-0"
                            >
                              <GripVertical className="w-3 h-3 text-muted-foreground/40 cursor-grab flex-shrink-0" />
                              <button
                                onClick={() => handlePlay(pl, idx)}
                                className="w-5 h-5 rounded-full bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center flex-shrink-0 hover:bg-violet-200 dark:hover:bg-violet-800/40 transition-colors"
                              >
                                <span className="text-[9px] font-semibold text-violet-600 dark:text-violet-400">
                                  {idx + 1}
                                </span>
                              </button>
                              <div className="flex-1 min-w-0">
                                <p className="text-xs text-foreground truncate">{item.annotation.content}</p>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <span className="text-[10px] text-muted-foreground font-mono">
                                    {formatTimestamp(item.annotation.timestamp)}
                                    {item.annotation.endTime != null && item.annotation.endTime > item.annotation.timestamp
                                      ? ` → ${formatTimestamp(item.annotation.endTime)}`
                                      : ''}
                                  </span>
                                  <span className="text-[10px] text-violet-400 dark:text-violet-500 truncate">
                                    {item.annotation.video.title}
                                  </span>
                                </div>
                              </div>
                              <button
                                onClick={() => handleRemoveItem(pl.id, item.annotationId)}
                                className="opacity-0 group-hover/item:opacity-100 p-1 rounded text-muted-foreground hover:text-red-500 transition-all"
                                title="Remove"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}