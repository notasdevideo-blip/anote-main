'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ListMusic,
  Plus,
  Trash2,
  ChevronRight,
  GripVertical,
  X,
  PlayCircle,
  MessageSquare,
  Check,
  Import,
} from 'lucide-react'
import { useAppStore, type Playlist, type PlaylistVideoItem, type VideoWithCounts } from '@/store/useAppStore'
import { apiFetch, timeAgo } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useT } from '@/i18n'
import { ImportPlaylist } from '@/components/ImportPlaylist'

interface PlaylistManagerProps {
  videos: VideoWithCounts[]
  openVideo: (video: VideoWithCounts) => void
}

export function PlaylistManager({ videos, openVideo }: PlaylistManagerProps) {
  const { t } = useT()
  const {
    playlists,
    setPlaylists,
    addPlaylist,
    removePlaylist,
    updatePlaylist,
    setCurrentPlaylist,
    setPlaylistVideoIndex,
    setView,
    setCurrentVideo,
    setCurrentAnnotations,
    userId,
  } = useAppStore()

  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [saving, setSaving] = useState(false)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [addVideoForId, setAddVideoForId] = useState<string | null>(null)
  const [addingVideoId, setAddingVideoId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [showImport, setShowImport] = useState(false)

  const fetchPlaylists = useCallback(async () => {
    if (!userId) return
    try {
      setLoading(true)
      const data = await apiFetch('/api/playlists')
      setPlaylists(data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [userId, setPlaylists])

  useEffect(() => {
    fetchPlaylists()
  }, [fetchPlaylists])

  const handleCreate = async () => {
    if (!newName.trim() || saving) return
    try {
      setSaving(true)
      const pl = await apiFetch('/api/playlists', {
        method: 'POST',
        body: JSON.stringify({ name: newName.trim(), description: newDesc.trim() }),
      })
      addPlaylist(pl)
      setNewName('')
      setNewDesc('')
      setCreating(false)
    } catch (err) {
      console.error(err)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      setDeletingId(id)
      await apiFetch(`/api/playlists/${id}`, { method: 'DELETE' })
      removePlaylist(id)
      if (expandedId === id) setExpandedId(null)
    } catch (err) {
      console.error(err)
    } finally {
      setDeletingId(null)
    }
  }

  const handleAddVideo = async (playlistId: string, videoId: string) => {
    try {
      setAddingVideoId(videoId)
      await apiFetch(`/api/playlists/${playlistId}/videos`, {
        method: 'POST',
        body: JSON.stringify({ videoId }),
      })
      // Refresh the single playlist
      const updated = await apiFetch(`/api/playlists/${playlistId}`)
      updatePlaylist(playlistId, updated)
    } catch (err) {
      console.error(err)
    } finally {
      setAddingVideoId(null)
    }
  }

  const handleRemoveVideo = async (playlistId: string, videoId: string) => {
    try {
      await apiFetch(`/api/playlists/${playlistId}/videos`, {
        method: 'DELETE',
        body: JSON.stringify({ videoId }),
      })
      const updated = await apiFetch(`/api/playlists/${playlistId}`)
      updatePlaylist(playlistId, updated)
    } catch (err) {
      console.error(err)
    }
  }

  const handlePlayPlaylist = async (playlist: Playlist, startIndex: number = 0) => {
    if (!playlist.items || playlist.items.length === 0) return
    const item = playlist.items[startIndex]
    if (!item) return

    setCurrentPlaylist(playlist)
    setPlaylistVideoIndex(startIndex)

    // Fetch full video data via API to ensure all fields are present
    try {
      const [videoData, annotationsData] = await Promise.all([
        apiFetch(`/api/videos/${item.video.id}`),
        apiFetch(`/api/videos/${item.video.id}/annotations`),
      ])
      setCurrentVideo({
        id: videoData.id,
        youtubeUrl: videoData.youtubeUrl || '',
        youtubeId: videoData.youtubeId,
        filePath: videoData.filePath || '',
        fileSize: videoData.fileSize || 0,
        folderId: videoData.folderId || null,
        title: videoData.title,
        thumbnailUrl: videoData.thumbnailUrl,
        userId: userId || '',
        createdAt: videoData.createdAt,
        updatedAt: videoData.updatedAt,
        _count: videoData._count || { annotations: annotationsData.length },
      })
      setCurrentAnnotations(annotationsData)
    } catch (err) {
      console.error('Failed to load playlist video:', err)
    }

    setView('annotate')
  }

  // Videos not yet in the given playlist
  const getAvailableVideos = (playlist: Playlist) => {
    const inPlaylist = new Set((playlist.items || []).map((i) => i.videoId))
    return videos.filter((v) => !inPlaylist.has(v.id))
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ListMusic className="w-4 h-4 text-violet-500" />
          <h2 className="text-sm font-semibold text-foreground">{t('playlist.title')}</h2>
          {!loading && <span className="text-xs text-muted-foreground">({playlists.length})</span>}
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setShowImport(true)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-red-600 dark:hover:text-red-400 transition-colors"
            title={t('playlist.importTitle')}
          >
            <Import className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('playlist.importShort')}</span>
          </button>
          <button
            onClick={() => setCreating(true)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-600 dark:text-violet-400 hover:text-violet-800 dark:hover:text-violet-200 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            {t('playlist.newPlaylist')}
          </button>
        </div>
      </div>

      {/* Create form */}
      <AnimatePresence>
        {creating && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="rounded-xl border border-violet-200 dark:border-violet-700/40 bg-white/80 dark:bg-slate-950/40 p-4 space-y-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                placeholder={t('playlist.namePlaceholder')}
                autoFocus
                className="w-full px-3 py-2 rounded-lg border border-violet-100 dark:border-violet-800/30 bg-white dark:bg-slate-950/50 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 transition-all"
              />
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                placeholder={t('playlist.descPlaceholder')}
                className="w-full px-3 py-2 rounded-lg border border-violet-100 dark:border-violet-800/30 bg-white dark:bg-slate-950/50 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 transition-all"
              />
              <div className="flex gap-2 justify-end">
                <button onClick={() => { setCreating(false); setNewName(''); setNewDesc('') }} className="px-3 py-1.5 rounded-lg text-xs text-muted-foreground hover:bg-muted transition-colors">{t('common.cancel')}</button>
                <button onClick={handleCreate} disabled={saving || !newName.trim()} className="px-3 py-1.5 rounded-lg bg-violet-600 text-white text-xs font-medium hover:bg-violet-700 transition-colors disabled:opacity-50">
                  {saving ? <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : t('common.create')}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Loading */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2].map((i) => (
            <div key={i} className="animate-pulse rounded-xl border border-violet-100 dark:border-violet-800/20 p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-muted flex-shrink-0" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3.5 bg-muted rounded-lg w-40" />
                <div className="h-3 bg-muted rounded-lg w-24" />
              </div>
            </div>
          ))}
        </div>
      ) : playlists.length === 0 ? (
        <div className="text-center py-8 rounded-xl border border-dashed border-violet-200 dark:border-violet-700/30">
          <ListMusic className="w-6 h-6 text-violet-300 mx-auto mb-2" />
          <p className="text-xs text-muted-foreground">{t('playlist.emptyDesc')}</p>
        </div>
      ) : (
        <div className="space-y-2">
          <AnimatePresence>
            {playlists.map((pl) => (
              <motion.div
                key={pl.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white/80 dark:bg-slate-950/40 backdrop-blur-sm overflow-hidden"
              >
                {/* Playlist header row */}
                <div
                  className="flex items-center gap-3 p-3 cursor-pointer hover:bg-violet-50/50 dark:hover:bg-violet-900/10 transition-colors"
                  onClick={() => setExpandedId(expandedId === pl.id ? null : pl.id)}
                >
                  <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-indigo-100 to-violet-100 dark:from-indigo-900/30 dark:to-violet-900/30 flex items-center justify-center flex-shrink-0">
                    <ListMusic className="w-4 h-4 text-indigo-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-medium text-foreground truncate">{pl.name}</h3>
                    <p className="text-[11px] text-muted-foreground">
                      {pl._count?.items ?? (pl.items?.length ?? 0)} video{((pl._count?.items ?? pl.items?.length ?? 0) !== 1) ? 's' : ''} &middot; {timeAgo(pl.createdAt)}
                    </p>
                  </div>

                  {/* Play all button */}
                  {(pl.items && pl.items.length > 0) && (
                    <button
                      onClick={(e) => { e.stopPropagation(); handlePlayPlaylist(pl) }}
                      className="p-2 rounded-lg text-violet-600 dark:text-violet-400 hover:bg-violet-100 dark:hover:bg-violet-900/30 transition-colors"
                      title="Play all"
                    >
                      <PlayCircle className="w-4 h-4" />
                    </button>
                  )}

                  <button
                    onClick={(e) => { e.stopPropagation(); handleDelete(pl.id) }}
                    disabled={deletingId === pl.id}
                    className="p-2 rounded-lg text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors opacity-0 group-hover:opacity-100"
                  >
                    {deletingId === pl.id ? (
                      <div className="w-3 h-3 border border-red-300 border-t-red-600 rounded-full animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                  </button>

                  <ChevronRight className={cn("w-4 h-4 text-muted-foreground transition-transform duration-200", expandedId === pl.id && "rotate-90")} />
                </div>

                {/* Expanded: playlist items + add video */}
                <AnimatePresence>
                  {expandedId === pl.id && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="border-t border-violet-100 dark:border-violet-800/20 p-3 space-y-2">
                        {/* Videos in playlist */}
                        {(pl.items || []).length > 0 ? (
                          <div className="space-y-1.5">
                            {(pl.items || []).map((item, idx) => (
                              <div
                                key={item.id}
                                className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-violet-50/50 dark:hover:bg-violet-900/10 transition-colors group/item cursor-pointer"
                                onClick={() => handlePlayPlaylist(pl, idx)}
                              >
                                <span className="w-5 text-center text-[10px] font-mono text-muted-foreground flex-shrink-0">{idx + 1}</span>
                                <div className="w-12 h-7 rounded overflow-hidden bg-muted flex-shrink-0 relative">
                                  {item.video.thumbnailUrl ? (
                                    <img src={item.video.thumbnailUrl} alt="" loading="lazy" className="w-full h-full object-cover" />
                                  ) : (
                                    <div className="w-full h-full flex items-center justify-center">
                                      <PlayCircle className="w-3 h-3 text-violet-300" />
                                    </div>
                                  )}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-medium text-foreground truncate">{item.video.title}</p>
                                  <p className="text-[10px] text-muted-foreground">{item.video._count.annotations} {t('common.note')}</p>
                                </div>
                                <button
                                  onClick={(e) => { e.stopPropagation(); handleRemoveVideo(pl.id, item.videoId) }}
                                  className="p-1 rounded text-muted-foreground hover:text-red-500 opacity-0 group-hover/item:opacity-100 transition-all"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-muted-foreground text-center py-3">{t('playlist.noVideosYet')}</p>
                        )}

                        {/* Add video section */}
                        <div className="border-t border-violet-100 dark:border-violet-800/20 pt-2">
                          {addVideoForId === pl.id ? (
                            <div className="space-y-2">
                              <div className="max-h-40 overflow-y-auto space-y-1">
                                {getAvailableVideos(pl).length === 0 ? (
                                  <p className="text-[11px] text-muted-foreground text-center py-2">{t('playlist.allVideosAdded')}</p>
                                ) : (
                                  getAvailableVideos(pl).map((v) => (
                                    <div
                                      key={v.id}
                                      className="flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-violet-50 dark:hover:bg-violet-900/10 transition-colors cursor-pointer"
                                      onClick={() => handleAddVideo(pl.id, v.id)}
                                    >
                                      <div className="w-10 h-6 rounded overflow-hidden bg-muted flex-shrink-0">
                                        {v.thumbnailUrl ? (
                                          <img src={v.thumbnailUrl} alt="" loading="lazy" className="w-full h-full object-cover" />
                                        ) : (
                                          <div className="w-full h-full flex items-center justify-center">
                                            <PlayCircle className="w-2.5 h-2.5 text-violet-300" />
                                          </div>
                                        )}
                                      </div>
                                      <p className="text-[11px] text-foreground truncate flex-1">{v.title}</p>
                                      {addingVideoId === v.id ? (
                                        <div className="w-3 h-3 border border-violet-300 border-t-violet-600 rounded-full animate-spin flex-shrink-0" />
                                      ) : (
                                        <Plus className="w-3 h-3 text-violet-500 flex-shrink-0" />
                                      )}
                                    </div>
                                  ))
                                )}
                              </div>
                              <button
                                onClick={() => setAddVideoForId(null)}
                                className="text-[10px] text-muted-foreground hover:text-foreground transition-colors"
                              >
                                {t('common.close')}
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setAddVideoForId(pl.id)}
                              className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg border border-dashed border-violet-200 dark:border-violet-700/30 text-xs text-muted-foreground hover:text-violet-600 hover:border-violet-400 dark:hover:border-violet-500 transition-colors"
                            >
                              <Plus className="w-3 h-3" />
                              {t('playlist.addVideo')}
                            </button>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
      {/* Import Modal */}
      <ImportPlaylist
        open={showImport}
        onClose={() => setShowImport(false)}
        onImported={fetchPlaylists}
      />
    </div>
  )
}