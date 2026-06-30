'use client'

import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Search, PlayCircle, Sparkles, Users, Eye, Pencil, ExternalLink, FileText, X, Loader2, FolderPlus, ChevronDown, ChevronRight, Folder as FolderIcon, MoreHorizontal, Trash2, Check, ArrowUpDown, CheckSquare, Square, Camera } from 'lucide-react'
import { useAppStore, type VideoWithCounts, type Folder, type SortOption } from '@/store/useAppStore'
import { apiFetch, formatTimestamp, timeAgo } from '@/lib/api'
import { VideoCard, getFolderColor } from '@/components/VideoCard'
import { PlaylistManager } from '@/components/PlaylistManager'
import { AnnotationPlaylistManager } from '@/components/AnnotationPlaylistManager'
import { TimestampBadge } from '@/components/TimestampBadge'
import { ActivityFeed } from '@/components/ActivityFeed'
import { ShareDialog } from '@/components/ShareDialog'
import { cn } from '@/lib/utils'
import { useT } from '@/i18n'

/* ─── Highlight matching text ─── */
function HighlightText({ text, query }: { text: string; query: string }) {
  if (!query.trim()) return <>{text}</>
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const regex = new RegExp(`(${escaped})`, 'gi')
  const parts = text.split(regex)
  return (
    <>
      {parts.map((part, i) =>
        regex.test(part) ? (
          <mark key={i} className="bg-amber-200/80 dark:bg-amber-500/30 text-inherit rounded-sm px-0.5">
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  )
}

/* ─── Folder color options ─── */
const FOLDER_COLOR_OPTIONS = [
  'violet', 'blue', 'emerald', 'amber', 'rose', 'cyan', 'orange', 'pink',
] as const

/* ─── Folder Section ─── */
function FolderSection({
  folder,
  videos,
  openVideo,
  handleDelete,
  onMoveToFolder,
  allFolders,
  onUpdateFolder,
  onDeleteFolder,
 onCreateSubfolder,
  bulkMode,
  selectedVideoIds,
  onToggleVideoSelection,
  videoProgress,
  onShare,
  collapsedAll,
}: {
  folder: Folder
  videos: VideoWithCounts[]
  openVideo: (v: VideoWithCounts) => void
  handleDelete: (id: string) => void
  onMoveToFolder: (videoId: string, folderId: string | null) => void
  allFolders: Folder[]
  onUpdateFolder: (id: string, data: Partial<Folder>) => void
  onDeleteFolder: (id: string) => void
  onCreateSubfolder?: (parentId: string) => void
  bulkMode?: boolean
  selectedVideoIds?: Set<string>
  onToggleVideoSelection?: (id: string) => void
  videoProgress?: Record<string, { position: number; duration: number }>
  onShare?: (videoId: string) => void
  collapsedAll?: boolean
}) {
  const { t } = useT()
  const [collapsed, setCollapsed] = useState(false)
  const [editing, setEditing] = useState(false)
  const displayCollapsed = collapsedAll !== undefined ? collapsedAll : collapsed
  const [editName, setEditName] = useState(folder.name)
  const [showMenu, setShowMenu] = useState(false)
  const [selectedColor, setSelectedColor] = useState(folder.color)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (showMenu) {
      const handler = (e: MouseEvent) => {
        if (menuRef.current && !menuRef.current.contains(e.target as Node)) setShowMenu(false)
      }
      document.addEventListener('mousedown', handler)
      return () => document.removeEventListener('mousedown', handler)
    }
  }, [showMenu])

  const handleRename = async () => {
    if (!editName.trim() || editName === folder.name) { setEditing(false); return }
    try {
      const res = await apiFetch(`/api/folders/${folder.id}`, { method: 'PUT', body: JSON.stringify({ name: editName.trim(), color: selectedColor }) })
      onUpdateFolder(folder.id, res)
    } catch (err) {
      console.error(err)
    }
    setEditing(false)
  }

  const handleDeleteFolder = async () => {
    if (!confirm(t('dashboard.deleteFolderConfirm'))) return
    try {
      await apiFetch(`/api/folders/${folder.id}`, { method: 'DELETE' })
      onDeleteFolder(folder.id)
    } catch (err) {
      console.error(err)
    }
  }

  const handleColorChange = async (color: string) => {
    setSelectedColor(color)
    try {
      const res = await apiFetch(`/api/folders/${folder.id}`, { method: 'PUT', body: JSON.stringify({ color }) })
      onUpdateFolder(folder.id, res)
    } catch (err) {
      console.error(err)
    }
  }

  const handleSetCoverImage = async () => {
    if (!videos.length) return
    const firstVideo = videos[0]
    try {
      const res = await apiFetch(`/api/folders/${folder.id}`, { method: 'PUT', body: JSON.stringify({ coverImage: firstVideo.thumbnailUrl }) })
      onUpdateFolder(folder.id, res)
    } catch (err) {
      console.error(err)
    }
  }

  const color = getFolderColor(folder.color)

  return (
    <div className="rounded-2xl border border-violet-100/80 dark:border-violet-800/20 bg-white/60 dark:bg-slate-950/30 backdrop-blur-sm overflow-hidden">
      {/* Folder header */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => {
          if (collapsedAll !== undefined) {
            setCollapsed(!collapsedAll)
          } else {
            setCollapsed(!collapsed)
          }
        }}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setCollapsed(!collapsed) } }}
        className="w-full flex items-center gap-3 px-4 py-3 hover:bg-violet-50/50 dark:hover:bg-violet-950/20 transition-colors cursor-pointer"
      >
        <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 overflow-hidden" style={{ backgroundColor: folder.coverImage ? 'transparent' : `${color}15` }}>
          {folder.coverImage ? (
            <img src={folder.coverImage} alt={folder.name} loading="lazy" className="w-full h-full object-cover outline outline-1 outline-black/10 dark:outline-white/10" />
          ) : (
            <FolderIcon className="w-4 h-4" style={{ color }} />
          )}
        </div>
        <div className="flex-1 min-w-0 text-left">
          {editing ? (
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleRename(); if (e.key === 'Escape') setEditing(false) }}
              onClick={(e) => e.stopPropagation()}
              autoFocus
              className="text-sm font-semibold text-foreground bg-transparent border-b border-violet-300 dark:border-violet-600 outline-none w-full"
            />
          ) : (
            <h3 className="text-sm font-semibold text-foreground truncate">{folder.name}</h3>
          )}
          <p className="text-[10px] text-muted-foreground">{videos.length} {videos.length !== 1 ? t('common.videos') : t('common.video')}</p>
        </div>
        {/* Color picker (inline when editing) */}
        {editing && (
          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
            {FOLDER_COLOR_OPTIONS.map((c) => (
              <button
                key={c}
                onClick={() => handleColorChange(c)}
                className={cn(
                  'w-5 h-5 rounded-full border-2 transition-transform',
                  selectedColor === c ? 'border-foreground scale-110' : 'border-transparent hover:scale-110'
                )}
                style={{ backgroundColor: getFolderColor(c) }}
              />
            ))}
            <button onClick={handleRename} className="ml-1 p-1 rounded hover:bg-violet-100 dark:hover:bg-violet-900/30">
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            </button>
          </div>
        )}
        {/* Actions */}
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          {!editing && (
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setShowMenu(!showMenu)}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-violet-50 dark:hover:bg-violet-950/30 transition-colors"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
              {showMenu && (
                <div className="absolute right-0 top-full mt-1 w-40 rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white dark:bg-slate-900 shadow-lg overflow-hidden z-50">
                  <button
                    onClick={() => { setEditing(true); setEditName(folder.name); setSelectedColor(folder.color); setShowMenu(false) }}
                    className="w-full text-left px-3 py-2 text-xs text-muted-foreground hover:text-foreground hover:bg-violet-50 dark:hover:bg-violet-950/30 flex items-center gap-2"
                  >
                    <Pencil className="w-3 h-3" /> {t('common.edit')}
                  </button>
                  {!folder.coverImage && videos.length > 0 && (
                    <button
                      onClick={() => { handleSetCoverImage(); setShowMenu(false) }}
                      className="w-full text-left px-3 py-2 text-xs text-muted-foreground hover:text-foreground hover:bg-violet-50 dark:hover:bg-violet-950/30 flex items-center gap-2"
                    >
                      <Camera className="w-3 h-3" /> {t('dashboard.coverImage')}
                    </button>
                  )}
                  {onCreateSubfolder && (
                    <button
                      onClick={() => { onCreateSubfolder(folder.id); setShowMenu(false) }}
                      className="w-full text-left px-3 py-2 text-xs text-muted-foreground hover:text-foreground hover:bg-violet-50 dark:hover:bg-violet-950/30 flex items-center gap-2"
                    >
                      <FolderPlus className="w-3 h-3" /> {t('dashboard.subfolder')}
                    </button>
                  )}
                  <button
                    onClick={() => { handleDeleteFolder(); setShowMenu(false) }}
                    className="w-full text-left px-3 py-2 text-xs text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 flex items-center gap-2"
                  >
                    <Trash2 className="w-3 h-3" /> {t('common.delete')}
                  </button>
                </div>
              )}
            </div>
          )}
          {displayCollapsed ? <ChevronRight className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
        </div>
      </div>

      {/* Folder videos */}
      <AnimatePresence>
        {!displayCollapsed && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4">
              {onCreateSubfolder && (
                <div className="flex items-center justify-end mb-2">
                  <button
                    onClick={() => onCreateSubfolder(folder.id)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-violet-600 dark:text-violet-400 hover:bg-violet-50 dark:hover:bg-violet-950/30 transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                    {t('dashboard.subfolder')}
                  </button>
                </div>
              )}
              {videos.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <AnimatePresence>
                    {videos.map((video, i) => (
                      <div key={video.id} className="relative">
                        {bulkMode && onToggleVideoSelection && (
                          <button
                            onClick={(e) => { e.stopPropagation(); onToggleVideoSelection(video.id) }}
                            className="absolute top-2 left-2 z-10 w-6 h-6 rounded-md border-2 flex items-center justify-center transition-colors bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm"
                            style={{ borderColor: selectedVideoIds?.has(video.id) ? '#8b5cf6' : 'rgba(139,92,246,0.3)' }}
                          >
                            {selectedVideoIds?.has(video.id) && <CheckSquare className="w-4 h-4 text-violet-600" />}
                          </button>
                        )}
                        <VideoCard
                          video={video}
                          index={i}
                          onClick={() => bulkMode && onToggleVideoSelection ? onToggleVideoSelection(video.id) : openVideo(video)}
                          onDelete={() => handleDelete(video.id)}
                          onMoveToFolder={onMoveToFolder}
                          folders={allFolders}
                          progress={videoProgress?.[video.id] ?? null}
                          onShare={onShare ? () => onShare(video.id) : undefined}
                        />
                      </div>
                    ))}
                  </AnimatePresence>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground text-center py-6">{t('dashboard.noVideos')}</p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/* ─── Types ─── */
interface SharedVideoItem {
  id: string
  token: string
  videoId: string
  ownerId: string
  sharedWithEmail: string
  permission: 'view' | 'edit'
  isActive: boolean
  createdAt: string
  video: {
    id: string
    youtubeUrl: string
    youtubeId: string
    title: string
    thumbnailUrl: string
    _count: { annotations: number }
    user: { id: string; name: string }
  }
  owner: { id: string; name: string; email: string }
}

interface SearchVideo {
  id: string
  youtubeUrl: string
  youtubeId: string
  title: string
  thumbnailUrl: string
  _count: { annotations: number }
}

interface SearchAnnotation {
  id: string
  content: string
  timestamp: number
  createdAt: string
  video: { id: string; title: string; youtubeId: string; thumbnailUrl: string }
}

const sortVideos = (list: VideoWithCounts[], sortBy: SortOption): VideoWithCounts[] => {
  const sorted = [...list]
  switch (sortBy) {
    case 'newest': {
      const withTime = sorted.map((v) => ({ v, t: new Date(v.createdAt).getTime() }))
      withTime.sort((a, b) => b.t - a.t)
      return withTime.map((x) => x.v)
    }
    case 'oldest': {
      const withTime = sorted.map((v) => ({ v, t: new Date(v.createdAt).getTime() }))
      withTime.sort((a, b) => a.t - b.t)
      return withTime.map((x) => x.v)
    }
    case 'titleAsc': sorted.sort((a, b) => a.title.localeCompare(b.title)); break
    case 'titleDesc': sorted.sort((a, b) => b.title.localeCompare(a.title)); break
    case 'mostAnnotations': sorted.sort((a, b) => b._count.annotations - a._count.annotations); break
    case 'leastAnnotations': sorted.sort((a, b) => a._count.annotations - b._count.annotations); break
  }
  return sorted
}

/* ─── Dashboard ─── */
export function Dashboard() {
  const { t } = useT()
  const videos = useAppStore((s) => s.videos)
  const setVideos = useAppStore((s) => s.setVideos)
  const folders = useAppStore((s) => s.folders)
  const setFolders = useAppStore((s) => s.setFolders)
  const addFolder = useAppStore((s) => s.addFolder)
  const updateFolder = useAppStore((s) => s.updateFolder)
  const removeFolder = useAppStore((s) => s.removeFolder)
  const setView = useAppStore((s) => s.setView)
  const setCurrentVideo = useAppStore((s) => s.setCurrentVideo)
  const setCurrentAnnotations = useAppStore((s) => s.setCurrentAnnotations)
  const userId = useAppStore((s) => s.userId)
  const sortBy = useAppStore((s) => s.sortBy)
  const setSortBy = useAppStore((s) => s.setSortBy)
  const videoProgress = useAppStore((s) => s.videoProgress)
  const playlists = useAppStore((s) => s.playlists)
  const setPlaylists = useAppStore((s) => s.setPlaylists)
  const selectedVideoIds = useAppStore((s) => s.selectedVideoIds)
  const toggleVideoSelection = useAppStore((s) => s.toggleVideoSelection)
  const selectAllVideos = useAppStore((s) => s.selectAllVideos)
  const deselectAllVideos = useAppStore((s) => s.deselectAllVideos)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [searchResults, setSearchResults] = useState<{ videos: SearchVideo[]; annotations: SearchAnnotation[] } | null>(null)
  const [searchLoading, setSearchLoading] = useState(false)
  const [sharedVideos, setSharedVideos] = useState<SharedVideoItem[]>([])
  const [sharedLoading, setSharedLoading] = useState(true)
  const [creatingFolder, setCreatingFolder] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const [newFolderColor, setNewFolderColor] = useState('violet')
  const [bulkMode, setBulkMode] = useState(false)
  const [bulkFolderId, setBulkFolderId] = useState<string | null>(null)
  const [bulkDeleting, setBulkDeleting] = useState(false)
  const [bulkPlaylistId, setBulkPlaylistId] = useState<string | null>(null)
  const [bulkAddingToPlaylist, setBulkAddingToPlaylist] = useState(false)
  const [creatingSubfolderParentId, setCreatingSubfolderParentId] = useState<string | null>(null)
  const [shareVideoId, setShareVideoId] = useState<string | null>(null)
  const [collapsedAll, setCollapsedAll] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const isSearching = search.trim().length >= 2

  const fetchVideos = useCallback(async () => {
    if (!userId) return
    try {
      setLoading(true)
      const data = await apiFetch('/api/videos')
      setVideos(data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [userId, setVideos])

  const fetchFolders = useCallback(async () => {
    if (!userId) return
    try {
      const data = await apiFetch('/api/folders')
      setFolders(data)
    } catch (err) {
      console.error(err)
    }
  }, [userId, setFolders])

  const fetchPlaylists = useCallback(async () => {
    if (!userId) return
    try {
      const data = await apiFetch('/api/playlists')
      setPlaylists(data)
    } catch (err) {
      console.error(err)
    }
  }, [userId, setPlaylists])

  const fetchShared = useCallback(async () => {
    if (!userId) return
    try {
      setSharedLoading(true)
      const data = await apiFetch('/api/shared')
      setSharedVideos(data)
    } catch (err) {
      console.error(err)
    } finally {
      setSharedLoading(false)
    }
  }, [userId])

  useEffect(() => {
    fetchVideos()
    fetchFolders()
    fetchPlaylists()
    fetchShared()
  }, [fetchVideos, fetchFolders, fetchPlaylists, fetchShared])

  /* Debounced search */
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)

    if (!isSearching) {
      setSearchResults(null)
      setSearchLoading(false)
      return
    }

    setSearchLoading(true)
    debounceRef.current = setTimeout(async () => {
      try {
        const data = await apiFetch(`/api/search?q=${encodeURIComponent(search.trim())}`)
        setSearchResults(data)
      } catch {
        setSearchResults(null)
      } finally {
        setSearchLoading(false)
      }
    }, 300)

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [search])

  const handleDelete = async (id: string) => {
    if (!confirm(t('dashboard.deleteConfirm'))) return
    try {
      await apiFetch(`/api/videos/${id}`, { method: 'DELETE' })
      setVideos(videos.filter((v) => v.id !== id))
    } catch (err) {
      console.error(err)
    }
  }

  const openVideo = (video: VideoWithCounts) => {
    setCurrentVideo(video)
    setView('annotate')
  }

  const openAnnotation = async (annotation: SearchAnnotation) => {
    try {
      const video = await apiFetch(`/api/videos/${annotation.video.id}`)
      const annotations = await apiFetch(`/api/videos/${annotation.video.id}/annotations`)

      const videoObj: VideoWithCounts = {
        id: video.id,
        youtubeUrl: video.youtubeUrl,
        youtubeId: video.youtubeId,
        title: video.title,
        thumbnailUrl: video.thumbnailUrl,
        filePath: video.filePath || '',
        fileSize: 0,
        userId: video.userId || '',
        folderId: video.folderId || null,
        createdAt: video.createdAt,
        updatedAt: video.updatedAt || video.createdAt,
        _count: { annotations: annotations.length },
      }

      useAppStore.getState().setCurrentVideo(videoObj)
      useAppStore.getState().setCurrentAnnotations(annotations)
      setView('annotate')
    } catch (err) {
      console.error('Failed to open annotation:', err)
    }
  }

  const openSharedVideo = async (share: SharedVideoItem) => {
    if (!userId) return
    try {
      const data = await apiFetch(`/api/shares/${share.token}`)
      const { video, share: shareInfo } = data

      const videoObj: VideoWithCounts = {
        id: video.id,
        youtubeUrl: video.youtubeUrl,
        youtubeId: video.youtubeId,
        title: video.title,
        thumbnailUrl: video.thumbnailUrl,
        filePath: video.filePath || '',
        fileSize: 0,
        userId: video.userId || '',
        folderId: null,
        createdAt: video.createdAt,
        updatedAt: video.createdAt,
        _count: { annotations: video.annotations?.length || 0 },
      }

      useAppStore.getState().setCurrentVideo(videoObj)
      useAppStore.getState().setCurrentAnnotations(video.annotations || [])
      useAppStore.getState().setSharedVideoPermission(shareInfo.effectivePermission)
      setView('annotate')
    } catch (err) {
      console.error('Failed to open shared video:', err)
    }
  }

  const clearSearch = () => {
    setSearch('')
    setSearchResults(null)
  }

  const handleCreateFolder = async (parentId?: string | null) => {
    if (!newFolderName.trim()) return
    try {
      const folder = await apiFetch('/api/folders', {
        method: 'POST',
        body: JSON.stringify({ name: newFolderName.trim(), color: newFolderColor, parentId: parentId || null }),
      })
      addFolder(folder)
      setNewFolderName('')
      setNewFolderColor('violet')
      setCreatingFolder(false)
      setCreatingSubfolderParentId(null)
    } catch (err) {
      console.error(err)
    }
  }

  const handleMoveToFolder = async (videoId: string, folderId: string | null) => {
    try {
      await apiFetch(`/api/videos/${videoId}`, {
        method: 'PUT',
        body: JSON.stringify({ folderId }),
      })
      useAppStore.getState().updateVideoFolder(videoId, folderId)
    } catch (err) {
      console.error(err)
    }
  }

  const handleBulkAddToPlaylist = async () => {
    if (!bulkPlaylistId || selectedVideoIds.size === 0) return
    setBulkAddingToPlaylist(true)
    try {
      for (const id of selectedVideoIds) {
        try {
          await apiFetch(`/api/playlists/${bulkPlaylistId}/videos`, {
            method: 'POST',
            body: JSON.stringify({ videoId: id }),
          })
        } catch {
          // skip duplicates
        }
      }
      deselectAllVideos()
      setBulkMode(false)
      setBulkPlaylistId(null)
    } catch (err) {
      console.error(err)
    } finally {
      setBulkAddingToPlaylist(false)
    }
  }

  const handleBulkDelete = async () => {
    if (!confirm(t('bulk.deleteConfirm', { count: selectedVideoIds.size }))) return
    setBulkDeleting(true)
    try {
      for (const id of selectedVideoIds) {
        await apiFetch(`/api/videos/${id}`, { method: 'DELETE' })
      }
      setVideos(videos.filter((v) => !selectedVideoIds.has(v.id)))
      deselectAllVideos()
      setBulkMode(false)
    } catch (err) {
      console.error(err)
    } finally {
      setBulkDeleting(false)
    }
  }

  const handleBulkMove = async () => {
    if (!bulkFolderId) return
    try {
      for (const id of selectedVideoIds) {
        await apiFetch(`/api/videos/${id}`, {
          method: 'PUT',
          body: JSON.stringify({ folderId: bulkFolderId }),
        })
        useAppStore.getState().updateVideoFolder(id, bulkFolderId)
      }
      deselectAllVideos()
      setBulkMode(false)
      setBulkFolderId(null)
    } catch (err) {
      console.error(err)
    }
  }

  const allVideoIds = videos.map((v) => v.id)
  const exitBulkMode = () => { setBulkMode(false); deselectAllVideos() }

  const toggleBulkMode = () => {
    if (bulkMode) {
      exitBulkMode()
    } else {
      setBulkMode(true)
    }
  }

  const totalResults = useMemo(
    () => searchResults ? searchResults.videos.length + searchResults.annotations.length : 0,
    [searchResults]
  )

  const videoMap = useMemo(() => new Map(videos.map((v) => [v.id, v])), [videos])

  const { uncategorizedVideos, sortedFolderVideosMap } = useMemo(() => {
    const folderVideosMap = new Map<string, VideoWithCounts[]>()
    const uncategorizedVideosRaw: VideoWithCounts[] = []
    for (const v of videos) {
      if (v.folderId) {
        const existing = folderVideosMap.get(v.folderId) || []
        existing.push(v)
        folderVideosMap.set(v.folderId, existing)
      } else {
        uncategorizedVideosRaw.push(v)
      }
    }
    const sortedFolderVideosMap = new Map<string, VideoWithCounts[]>()
    for (const [folderId, vids] of folderVideosMap) {
      sortedFolderVideosMap.set(folderId, sortVideos(vids, sortBy))
    }
    return { uncategorizedVideos: sortVideos(uncategorizedVideosRaw, sortBy), sortedFolderVideosMap }
  }, [videos, sortBy])

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground text-balance">
            {t('dashboard.title')}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {t('dashboard.videoCount', { count: videos.length, plural: videos.length !== 1 ? 's' : '' })}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {/* Sort dropdown */}
          <div className="inline-flex items-center gap-2">
            <ArrowUpDown className="w-4 h-4 text-muted-foreground" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="px-3 py-2.5 rounded-xl border border-violet-200 dark:border-violet-700/50 text-sm font-medium text-violet-700 dark:text-violet-300 bg-white dark:bg-slate-950/50 hover:bg-violet-50 dark:hover:bg-violet-950/30 transition-colors appearance-none cursor-pointer pr-8 focus:outline-none focus:ring-2 focus:ring-violet-500"
            >
              <option value="newest">{t('sort.newest')}</option>
              <option value="oldest">{t('sort.oldest')}</option>
              <option value="titleAsc">{t('sort.titleAsc')}</option>
              <option value="titleDesc">{t('sort.titleDesc')}</option>
              <option value="mostAnnotations">{t('sort.mostAnnotations')}</option>
              <option value="leastAnnotations">{t('sort.leastAnnotations')}</option>
            </select>
          </div>
          {/* Bulk select toggle */}
          <button
            onClick={toggleBulkMode}
            className={cn(
              'inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-medium transition-colors',
              bulkMode
                ? 'bg-violet-600 text-white border-violet-600'
                : 'border-violet-200 dark:border-violet-700/50 text-violet-700 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-950/30'
            )}
          >
            {bulkMode ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
            {t('dashboard.bulkActions')}
          </button>
          <button
            onClick={() => setCreatingFolder(!creatingFolder)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-violet-200 dark:border-violet-700/50 text-sm font-medium text-violet-700 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-950/30 transition-colors"
          >
            <FolderPlus className="w-4 h-4" />
            {t('dashboard.newFolder')}
          </button>
          <button
            onClick={() => {
              setCurrentVideo(null)
              setView('annotate')
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 text-white text-sm font-medium shadow-lg shadow-violet-500/25 hover:shadow-violet-500/40 hover:from-violet-700 hover:to-purple-700 transition-[scale,box-shadow,background-color] duration-200 active:scale-[0.96]"
          >
            <Plus className="w-4 h-4" />
            {t('dashboard.newAnnotation')}
          </button>
        </div>
      </div>

      {/* Create folder inline form */}
      <AnimatePresence>
        {creatingFolder && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="flex items-center gap-3 p-4 rounded-2xl border border-violet-200 dark:border-violet-700/40 bg-violet-50/50 dark:bg-violet-950/20">
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleCreateFolder(creatingSubfolderParentId); if (e.key === 'Escape') { setCreatingFolder(false); setCreatingSubfolderParentId(null) } }}
                placeholder={t('dashboard.folderName')}
                autoFocus
                className="flex-1 px-3 py-2 text-sm rounded-xl border border-violet-200 dark:border-violet-700/40 bg-white dark:bg-slate-950/50 focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
              <div className="flex items-center gap-1">
                {FOLDER_COLOR_OPTIONS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setNewFolderColor(c)}
                    className={cn(
                      'w-6 h-6 rounded-full border-2 transition-transform',
                      newFolderColor === c ? 'border-foreground scale-110' : 'border-transparent hover:scale-110'
                    )}
                    style={{ backgroundColor: getFolderColor(c) }}
                  />
                ))}
              </div>
              <button
                onClick={() => handleCreateFolder(creatingSubfolderParentId)}
                disabled={!newFolderName.trim()}
                className="px-4 py-2 text-sm font-medium rounded-xl bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {t('dashboard.createFolder')}
              </button>
              <button
                onClick={() => { setCreatingFolder(false); setCreatingSubfolderParentId(null) }}
                className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-violet-100 dark:hover:bg-violet-900/30 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Search bar */}
      <div className="relative group">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
        <input
          type="text"
          placeholder={t('common.search')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={cn(
            'w-full pl-10 pr-4 py-2.5 rounded-xl border bg-white/80 dark:bg-slate-950/50 text-sm backdrop-blur-sm transition-all',
            isSearching
              ? 'border-violet-400 dark:border-violet-500 ring-2 ring-violet-500/20'
              : 'border-violet-100 dark:border-violet-800/30 focus:ring-2 focus:ring-violet-500/20 focus:border-violet-400 dark:focus:border-violet-500'
          )}
        />
        {search && (
          <button
            onClick={clearSearch}
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* ═══ SEARCH RESULTS MODE ═══ */}
      {isSearching ? (
        <AnimatePresence mode="wait">
          {searchLoading ? (
            <motion.div
              key="loading"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="flex items-center justify-center gap-2 py-12"
            >
              <Loader2 className="w-5 h-5 text-violet-500 animate-spin" />
              <span className="text-sm text-muted-foreground">{t('common.searching')}</span>
            </motion.div>
          ) : (!searchResults || totalResults === 0) ? (
            <motion.div
              key="empty"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center justify-center py-16 text-center"
            >
              <div className="w-16 h-16 rounded-2xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center mb-4">
                <Search className="w-8 h-8 text-violet-400" />
              </div>
              <h3 className="text-lg font-semibold text-foreground">{t('common.noResults')}</h3>
              <p className="text-sm text-muted-foreground mt-1 max-w-xs">
                {t('common.noMatch', { query: search.trim() })}
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="results"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="space-y-8"
            >
              <p className="text-xs text-muted-foreground">
                {totalResults} {totalResults !== 1 ? t('common.results') : t('common.result')} {t('common.forQuery', { query: search.trim() })}
              </p>

              {searchResults.videos.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <Sparkles className="w-4 h-4 text-violet-500" />
                    <h2 className="text-sm font-semibold text-foreground text-balance">{t('dashboard.matchingVideos')}</h2>
                    <span className="text-xs text-muted-foreground tabular-nums">({searchResults.videos.length})</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {searchResults.videos.map((sv) => {
                      const fullVideo = videoMap.get(sv.id)
                      return fullVideo ? (
                        <VideoCard key={sv.id} video={fullVideo} index={0} onClick={() => openVideo(fullVideo)} onDelete={() => handleDelete(fullVideo.id)} onMoveToFolder={handleMoveToFolder} folders={folders} progress={videoProgress[fullVideo.id] ?? null} onShare={() => setShareVideoId(fullVideo.id)} />
                      ) : (
                        <motion.div
                          key={sv.id}
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="group rounded-2xl border border-violet-100 dark:border-violet-800/30 bg-white/80 dark:bg-slate-950/40 backdrop-blur-sm overflow-hidden hover:border-violet-300 dark:hover:border-violet-600/50 hover:shadow-lg hover:shadow-violet-500/5 transition-all duration-200 cursor-pointer"
                          onClick={() => openAnnotation({ id: '', content: '', timestamp: 0, createdAt: '', video: sv })}
                        >
                          <div className="relative aspect-video bg-muted overflow-hidden">
                            {sv.thumbnailUrl ? (
                              <img src={sv.thumbnailUrl} alt={sv.title} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 outline outline-1 outline-black/10 dark:outline-white/10" style={{ outlineOffset: -1 }} />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center"><PlayCircle className="w-10 h-10 text-violet-300" /></div>
                            )}
                          </div>
                          <div className="p-4">
                            <h3 className="text-sm font-medium text-foreground leading-snug line-clamp-2 mb-2">
                              <HighlightText text={sv.title} query={search.trim()} />
                            </h3>
                            <span className="text-[10px] text-muted-foreground tabular-nums">{sv._count.annotations} {t('common.note')}</span>
                          </div>
                        </motion.div>
                      )
                    })}
                  </div>
                </div>
              )}

              {searchResults.annotations.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <FileText className="w-4 h-4 text-violet-500" />
                    <h2 className="text-sm font-semibold text-foreground text-balance">{t('dashboard.matchingAnnotations')}</h2>
                    <span className="text-xs text-muted-foreground tabular-nums">({searchResults.annotations.length})</span>
                  </div>
                  <div className="space-y-2">
                    <AnimatePresence>
                      {searchResults.annotations.map((a, i) => (
                        <motion.div
                          key={a.id}
                          initial={{ opacity: 0, x: -12 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.03 }}
                          onClick={() => openAnnotation(a)}
                          className="flex items-start gap-3 px-4 py-3 rounded-xl bg-white/60 dark:bg-slate-950/40 border border-violet-50 dark:border-violet-800/10 hover:border-violet-200 dark:hover:border-violet-700/40 hover:shadow-sm hover:shadow-violet-500/5 cursor-pointer transition-all group/ann"
                        >
                          <div className="w-16 h-9 rounded-lg overflow-hidden flex-shrink-0 bg-muted">
                            {a.video.thumbnailUrl ? (
                              <img src={a.video.thumbnailUrl} alt="" loading="lazy" className="w-full h-full object-cover outline outline-1 outline-black/10 dark:outline-white/10" style={{ outlineOffset: -1 }} />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center"><PlayCircle className="w-4 h-4 text-violet-300" /></div>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-foreground/90 leading-relaxed line-clamp-2">
                              <HighlightText text={a.content} query={search.trim()} />
                            </p>
                            <div className="flex items-center gap-2 mt-1.5">
                              <TimestampBadge seconds={a.timestamp} />
                              <span className="text-[11px] text-muted-foreground truncate">
                                <HighlightText text={a.video.title} query={search.trim()} />
                              </span>
                            </div>
                          </div>
                          <span className="text-[10px] text-muted-foreground/60 flex-shrink-0 mt-0.5">
                            {timeAgo(a.createdAt)}
                          </span>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      ) : (
        <div>

          {/* Shared with me section */}
          {!sharedLoading && sharedVideos.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-4">
                <Users className="w-4 h-4 text-violet-500" />
                <h2 className="text-sm font-semibold text-foreground text-balance">{t('dashboard.sharedWithMe')}</h2>
                <span className="text-xs text-muted-foreground tabular-nums">({sharedVideos.length})</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <AnimatePresence>
                  {sharedVideos.map((share, i) => (
                    <motion.div
                      key={share.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="group rounded-2xl border border-violet-100 dark:border-violet-800/30 bg-white/80 dark:bg-slate-950/40 backdrop-blur-sm overflow-hidden hover:border-violet-300 dark:hover:border-violet-600/50 hover:shadow-lg hover:shadow-violet-500/5 transition-all duration-200 cursor-pointer"
                      onClick={() => openSharedVideo(share)}
                    >
                      <div className="relative aspect-video bg-muted overflow-hidden">
                        {share.video.thumbnailUrl ? (
                          <img
                            src={share.video.thumbnailUrl}
                            alt={share.video.title}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 outline outline-1 outline-black/10 dark:outline-white/10"
                            style={{ outlineOffset: -1 }}
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <PlayCircle className="w-10 h-10 text-violet-300" />
                          </div>
                        )}
                        <div className={cn(
                          'absolute top-2 right-2 inline-flex items-center gap-1 rounded-lg text-[10px] font-medium px-2 py-1 border backdrop-blur-sm',
                          share.permission === 'edit'
                            ? 'bg-emerald-100/90 text-emerald-700 border-emerald-300/50'
                            : 'bg-blue-100/90 text-blue-700 border-blue-300/50'
                        )}>
                          {share.permission === 'edit' ? <Pencil className="w-2.5 h-2.5" /> : <Eye className="w-2.5 h-2.5" />}
                          {share.permission === 'edit' ? t('dashboard.canEdit') : t('dashboard.canView')}
                        </div>
                        <div className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <div className="w-7 h-7 rounded-lg bg-white/90 dark:bg-slate-900/90 flex items-center justify-center shadow-md">
                            <ExternalLink className="w-3.5 h-3.5 text-violet-600" />
                          </div>
                        </div>
                      </div>
                      <div className="p-4">
                        <h3 className="text-sm font-medium text-foreground leading-snug line-clamp-2 mb-2">
                          {share.video.title}
                        </h3>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="w-5 h-5 rounded-full bg-gradient-to-br from-violet-200 to-purple-200 dark:from-violet-800 dark:to-purple-800 flex items-center justify-center">
                              <span className="text-[8px] font-bold text-violet-700 dark:text-violet-300">
                                {share.owner.name.charAt(0).toUpperCase()}
                              </span>
                            </div>
                            <span className="text-[11px] text-muted-foreground">
                              {share.owner.name}
                            </span>
                          </div>
                          <span className="text-[10px] text-muted-foreground tabular-nums">
                            {share.video._count.annotations} {t('common.note')}
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </div>
          )}

          {/* Playlists section */}
          <PlaylistManager videos={videos} openVideo={openVideo} />

          {/* Annotation playlists section */}
          <AnnotationPlaylistManager />

          {/* Activity Feed */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="w-4 h-4 text-violet-500" />
              <h2 className="text-sm font-semibold text-foreground text-balance">{t('dashboard.activityFeed')}</h2>
            </div>
            <ActivityFeed />
          </div>

          {/* Folders with videos */}
          {folders.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-sm font-semibold text-foreground text-balance">
                  {t('dashboard.folders')}
                </h2>
                <button
                  onClick={() => setCollapsedAll(!collapsedAll)}
                  className="text-xs text-violet-600 dark:text-violet-400 hover:underline"
                >
                  {collapsedAll ? t('dashboard.expandAll') : t('dashboard.collapseAll')}
                </button>
              </div>
              {folders.map((folder) => (
                <FolderSection
                  key={folder.id}
                  folder={folder}
                  videos={sortedFolderVideosMap.get(folder.id) || []}
                  openVideo={openVideo}
                  handleDelete={handleDelete}
                  onMoveToFolder={handleMoveToFolder}
                  allFolders={folders}
                  onUpdateFolder={updateFolder}
                  onDeleteFolder={removeFolder}
                  onCreateSubfolder={(parentId) => {
                    setNewFolderName('')
                    setNewFolderColor('violet')
                    setCreatingSubfolderParentId(parentId)
                    setCreatingFolder(true)
                  }}
                  bulkMode={bulkMode}
                  selectedVideoIds={selectedVideoIds}
                  onToggleVideoSelection={toggleVideoSelection}
                  videoProgress={videoProgress}
                  onShare={(videoId) => setShareVideoId(videoId)}
                  collapsedAll={collapsedAll}
                />
              ))}
            </div>
          )}

          {/* Uncategorized videos */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="w-4 h-4 text-violet-500" />
              <h2 className="text-sm font-semibold text-foreground text-balance">{t('dashboard.uncategorized')}</h2>
              <span className="text-xs text-muted-foreground tabular-nums">({uncategorizedVideos.length})</span>
              {bulkMode && uncategorizedVideos.length > 0 && (
                <>
                  <button
                    onClick={() => selectedVideoIds.size === uncategorizedVideos.length ? deselectAllVideos() : selectAllVideos(uncategorizedVideos.map((v) => v.id))}
                    className="ml-auto text-xs text-violet-600 dark:text-violet-400 hover:underline"
                  >
                    {selectedVideoIds.size === uncategorizedVideos.length ? t('bulk.deselectAll') : t('bulk.selectAll')}
                  </button>
                </>
              )}
            </div>

            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="animate-pulse rounded-2xl border border-violet-100 dark:border-violet-800/20 overflow-hidden">
                    <div className="aspect-video bg-muted" />
                    <div className="p-4 space-y-2">
                      <div className="h-4 bg-muted rounded-lg w-3/4" />
                      <div className="h-3 bg-muted rounded-lg w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            ) : uncategorizedVideos.length === 0 && folders.length > 0 ? null : uncategorizedVideos.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center justify-center py-16 text-center"
              >
                <div className="w-16 h-16 rounded-2xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center mb-4">
                  <PlayCircle className="w-8 h-8 text-violet-400" />
                </div>
                <h3 className="text-lg font-semibold text-foreground">{t('dashboard.noVideos')}</h3>
                <p className="text-sm text-muted-foreground mt-1 max-w-xs">
                  {t('dashboard.noVideosDesc')}
                </p>
                <button
                  onClick={() => {
                    setCurrentVideo(null)
                    setView('annotate')
                  }}
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 text-white text-sm font-medium hover:bg-violet-700 transition-colors"
                >
                  <Plus className="w-4 h-4" /> {t('dashboard.addFirstVideo')}
                </button>
              </motion.div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <AnimatePresence>
                  {uncategorizedVideos.map((video, i) => (
                    <div key={video.id} className="relative">
                      {bulkMode && (
                        <button
                          onClick={(e) => { e.stopPropagation(); toggleVideoSelection(video.id) }}
                          className="absolute top-2 left-2 z-10 w-6 h-6 rounded-md border-2 flex items-center justify-center transition-colors bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm"
                          style={{ borderColor: selectedVideoIds.has(video.id) ? '#8b5cf6' : 'rgba(139,92,246,0.3)' }}
                        >
                          {selectedVideoIds.has(video.id) && <CheckSquare className="w-4 h-4 text-violet-600" />}
                        </button>
                      )}
                      <VideoCard
                        video={video}
                        index={i}
                        onClick={() => bulkMode ? toggleVideoSelection(video.id) : openVideo(video)}
                        onDelete={() => handleDelete(video.id)}
                        onMoveToFolder={handleMoveToFolder}
                        folders={folders}
                        progress={videoProgress[video.id] ?? null}
                        onShare={() => setShareVideoId(video.id)}
                      />
                    </div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Bulk action bar */}
      <AnimatePresence>
        {bulkMode && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            className="fixed bottom-0 left-0 right-0 z-50 border-t border-violet-200 dark:border-violet-800/30 bg-white/95 dark:bg-slate-950/95 backdrop-blur-sm shadow-[0_-4px_20px_rgba(0,0,0,0.08)]"
          >
            <div className="max-w-5xl mx-auto flex items-center justify-between gap-4 px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium text-foreground">
                  {t('bulk.selected', { count: selectedVideoIds.size })}
                </span>
                {selectedVideoIds.size > 0 && (
                  <button
                    onClick={() => selectAllVideos(allVideoIds)}
                    className="text-xs text-violet-600 dark:text-violet-400 hover:underline"
                  >
                    {selectedVideoIds.size === allVideoIds.length ? t('bulk.deselectAll') : t('bulk.selectAll')}
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                {selectedVideoIds.size > 0 && (
                  <>
                    <select
                      value={bulkFolderId || ''}
                      onChange={(e) => setBulkFolderId(e.target.value || null)}
                      className="px-3 py-2 rounded-xl border border-violet-200 dark:border-violet-700/50 text-sm bg-white dark:bg-slate-950/50 text-foreground focus:outline-none focus:ring-2 focus:ring-violet-500"
                    >
                      <option value="">{t('bulk.moveToFolder')}</option>
                      {folders.map((f) => (
                        <option key={f.id} value={f.id}>{f.name}</option>
                      ))}
                    </select>
                    {bulkFolderId && (
                      <button
                        onClick={handleBulkMove}
                        className="px-3 py-2 rounded-xl bg-violet-600 text-white text-sm font-medium hover:bg-violet-700 transition-colors"
                      >
                        {t('bulk.moveToFolder')}
                      </button>
                    )}
                    <select
                      value={bulkPlaylistId || ''}
                      onChange={(e) => setBulkPlaylistId(e.target.value || null)}
                      className="px-3 py-2 rounded-xl border border-violet-200 dark:border-violet-700/50 text-sm bg-white dark:bg-slate-950/50 text-foreground focus:outline-none focus:ring-2 focus:ring-violet-500"
                    >
                      <option value="">{t('bulk.addToPlaylist')}</option>
                      {playlists.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                    {bulkPlaylistId && (
                      <button
                        onClick={handleBulkAddToPlaylist}
                        disabled={bulkAddingToPlaylist}
                        className="px-3 py-2 rounded-xl bg-violet-600 text-white text-sm font-medium hover:bg-violet-700 disabled:opacity-50 transition-colors"
                      >
                        {bulkAddingToPlaylist ? <Loader2 className="w-4 h-4 animate-spin" /> : t('bulk.addToPlaylist')}
                      </button>
                    )}
                    <button
                      onClick={handleBulkDelete}
                      disabled={bulkDeleting}
                      className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-red-600 text-white text-sm font-medium hover:bg-red-700 disabled:opacity-50 transition-colors"
                    >
                      {bulkDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                      {t('bulk.deleteSelected')}
                    </button>
                  </>
                )}
                <button
                  onClick={exitBulkMode}
                  className="px-3 py-2 rounded-xl border border-violet-200 dark:border-violet-700/50 text-sm text-muted-foreground hover:text-foreground hover:bg-violet-50 dark:hover:bg-violet-950/30 transition-colors"
                >
                  {t('bulk.cancelSelection')}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {shareVideoId && (
        <ShareDialog
          videoId={shareVideoId}
          open={true}
          onClose={() => setShareVideoId(null)}
        />
      )}
    </div>
  )
}