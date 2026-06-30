'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ArrowLeft,
  Users,
  Video,
  Plus,
  UserPlus,
  Mail,
  Trash2,
  Crown,
  Shield,
  UserCircle,
  MessageSquare,
  PlayCircle,
  X,
  Send,
  ExternalLink,
  Settings,
} from 'lucide-react'
import { useAppStore, type Workspace, type WorkspaceMember, type VideoWithCounts } from '@/store/useAppStore'
import { apiFetch, timeAgo, extractYouTubeId } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useT } from '@/i18n'

export function WorkspaceDetailView() {
  const {
    currentWorkspace,
    setCurrentWorkspace,
    workspaceVideos,
    setWorkspaceVideos,
    userId,
    setView,
    setCurrentVideo,
    setCurrentAnnotations,
  } = useAppStore()

  const { t } = useT()

  const [members, setMembers] = useState<WorkspaceMember[]>([])
  const [membersLoading, setMembersLoading] = useState(true)
  const [videosLoading, setVideosLoading] = useState(true)
  const [tab, setTab] = useState<'videos' | 'members'>('videos')

  // Invite state
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<'admin' | 'member'>('member')
  const [inviting, setInviting] = useState(false)
  const [inviteError, setInviteError] = useState('')

  // Add video state
  const [addVideoUrl, setAddVideoUrl] = useState('')
  const [addingVideo, setAddingVideo] = useState(false)
  const [showAddVideo, setShowAddVideo] = useState(false)

  // Workspace detail
  const [wsDetail, setWsDetail] = useState<Workspace | null>(null)

  const wsId = currentWorkspace?.id

  const fetchWorkspace = useCallback(async () => {
    if (!wsId) return
    try {
      const data = await apiFetch(`/api/workspaces/${wsId}`)
      setWsDetail(data)
      if (currentWorkspace) {
        setCurrentWorkspace({ ...currentWorkspace, ...data })
      }
    } catch (err) {
      console.error(err)
    }
  }, [wsId, currentWorkspace, setCurrentWorkspace])

  const fetchMembers = useCallback(async () => {
    if (!wsId) return
    try {
      setMembersLoading(true)
      const data = await apiFetch(`/api/workspaces/${wsId}/members`)
      setMembers(data)
    } catch (err) {
      console.error(err)
    } finally {
      setMembersLoading(false)
    }
  }, [wsId])

  const fetchVideos = useCallback(async () => {
    if (!wsId) return
    try {
      setVideosLoading(true)
      const data = await apiFetch(`/api/workspaces/${wsId}/videos`)
      setWorkspaceVideos(data)
    } catch (err) {
      console.error(err)
    } finally {
      setVideosLoading(false)
    }
  }, [wsId, setWorkspaceVideos])

  useEffect(() => {
    fetchWorkspace()
    fetchMembers()
    fetchVideos()
  }, [fetchWorkspace, fetchMembers, fetchVideos])

  const isOwner = currentWorkspace?.ownerId === userId
  const myMember = members.find((m) => m.userId === userId)
  const isAdmin = isOwner || myMember?.role === 'admin'

  const handleInvite = async () => {
    if (!wsId || !inviteEmail.trim() || inviting) return
    try {
      setInviting(true)
      setInviteError('')
      await apiFetch(`/api/workspaces/${wsId}/members`, {
        method: 'POST',
        body: JSON.stringify({ email: inviteEmail.trim(), role: inviteRole }),
      })
      setInviteEmail('')
      fetchMembers()
      fetchWorkspace()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to invite'
      setInviteError(msg)
    } finally {
      setInviting(false)
    }
  }

  const handleRemoveMember = async (memberId: string) => {
    if (!wsId) return
    try {
      await apiFetch(`/api/workspaces/${wsId}/members/${memberId}`, { method: 'DELETE' })
      fetchMembers()
      fetchWorkspace()
    } catch (err) {
      console.error(err)
    }
  }

  const handleChangeRole = async (memberId: string, role: 'admin' | 'member') => {
    if (!wsId) return
    try {
      await apiFetch(`/api/workspaces/${wsId}/members/${memberId}`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      })
      fetchMembers()
    } catch (err) {
      console.error(err)
    }
  }

  const handleAddVideo = async () => {
    if (!wsId || !addVideoUrl.trim() || addingVideo) return
    const ytId = extractYouTubeId(addVideoUrl.trim())
    if (!ytId) return

    try {
      setAddingVideo(true)
      // Create or find the video first
      let video: VideoWithCounts
      try {
        video = await apiFetch('/api/videos', {
          method: 'POST',
          body: JSON.stringify({ youtubeUrl: addVideoUrl.trim() }),
        })
      } catch {
        // Video might already exist — try to find it
        throw new Error('Failed to add video')
      }

      // Add to workspace
      await apiFetch(`/api/workspaces/${wsId}/videos`, {
        method: 'POST',
        body: JSON.stringify({ videoId: video.id }),
      })

      setAddVideoUrl('')
      setShowAddVideo(false)
      fetchVideos()
      fetchWorkspace()
    } catch (err) {
      console.error(err)
    } finally {
      setAddingVideo(false)
    }
  }

  const handleRemoveVideo = async (videoId: string) => {
    if (!wsId) return
    try {
      await apiFetch(`/api/workspaces/${wsId}/videos`, {
        method: 'DELETE',
        body: JSON.stringify({ videoId }),
      })
      fetchVideos()
      fetchWorkspace()
    } catch (err) {
      console.error(err)
    }
  }

  const openWorkspaceVideo = async (video: VideoWithCounts) => {
    try {
      const data = await apiFetch(`/api/videos/${video.id}`)
      const annotations = await apiFetch(`/api/videos/${video.id}/annotations`)
      setCurrentVideo({ ...data, _count: video._count })
      setCurrentAnnotations(annotations)
      setView('annotate')
    } catch (err) {
      console.error(err)
    }
  }

  const handleBack = () => {
    setCurrentWorkspace(null)
    setView('workspace')
  }

  if (!currentWorkspace) {
    return null
  }

  const displayWs = wsDetail || currentWorkspace

  return (
    <div className="space-y-6">
      {/* Back + Header */}
      <div className="flex items-start gap-4">
        <button
          onClick={handleBack}
          className="mt-1 p-2 rounded-xl border border-violet-100 dark:border-violet-800/30 text-muted-foreground hover:text-foreground hover:bg-violet-50 dark:hover:bg-violet-900/20 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-500 flex items-center justify-center flex-shrink-0">
              <Users className="w-4 h-4 text-white" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-foreground truncate">
                {displayWs.name}
              </h1>
              {displayWs.description && (
                <p className="text-sm text-muted-foreground mt-0.5 line-clamp-1">
                  {displayWs.description}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Users className="w-3 h-3" />
              {displayWs._count?.members ?? members.length} {((displayWs._count?.members ?? members.length) !== 1) ? t('common.members') : t('common.member')}
            </span>
            <span className="inline-flex items-center gap-1">
              <Video className="w-3 h-3" />
              {displayWs._count?.videos ?? workspaceVideos.length} {((displayWs._count?.videos ?? workspaceVideos.length) !== 1) ? t('common.videos') : t('common.video')}
            </span>
            <span>Created {timeAgo(displayWs.createdAt)}</span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 rounded-xl bg-muted/50 w-fit">
        <button
          onClick={() => setTab('videos')}
          className={cn(
            'px-4 py-2 rounded-lg text-sm font-medium transition-all',
            tab === 'videos'
              ? 'bg-white dark:bg-slate-900 text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <span className="inline-flex items-center gap-1.5">
            <Video className="w-3.5 h-3.5" />
            {t('workspace.videosTab')}
          </span>
        </button>
        <button
          onClick={() => setTab('members')}
          className={cn(
            'px-4 py-2 rounded-lg text-sm font-medium transition-all',
            tab === 'members'
              ? 'bg-white dark:bg-slate-900 text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <span className="inline-flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" />
            {t('workspace.membersTab')}
          </span>
        </button>
      </div>

      {/* Videos tab */}
      {tab === 'videos' && (
        <div className="space-y-4">
          {/* Add video button / form */}
          {isAdmin && (
            <div>
              {!showAddVideo ? (
                <button
                  onClick={() => setShowAddVideo(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 text-white text-sm font-medium hover:bg-violet-700 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  {t('workspace.addVideo')}
                </button>
              ) : (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-xl border border-violet-200 dark:border-violet-700/40 bg-white/80 dark:bg-slate-950/40 p-4"
                >
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-medium text-foreground">{t('workspace.addVideoTitle')}</h3>
                    <button onClick={() => setShowAddVideo(false)} className="p-1 rounded hover:bg-muted transition-colors">
                      <X className="w-3.5 h-3.5 text-muted-foreground" />
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={addVideoUrl}
                      onChange={(e) => setAddVideoUrl(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleAddVideo()}
                      placeholder={t('workspace.pasteUrl')}
                      autoFocus
                      className="flex-1 px-4 py-2.5 rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white dark:bg-slate-950/50 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent transition-all"
                    />
                    <button
                      onClick={handleAddVideo}
                      disabled={addingVideo || !addVideoUrl.trim()}
                      className="px-4 py-2.5 rounded-xl bg-violet-600 text-white text-sm font-medium hover:bg-violet-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {addingVideo ? (
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1.5">
                    {t('workspace.addVideoHelp')}
                  </p>
                </motion.div>
              )}
            </div>
          )}

          {/* Video list */}
          {videosLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse rounded-xl border border-violet-100 dark:border-violet-800/20 p-4 flex gap-3">
                  <div className="w-24 h-14 bg-muted rounded-lg flex-shrink-0" />
                  <div className="flex-1 space-y-2 py-1">
                    <div className="h-4 bg-muted rounded-lg w-3/4" />
                    <div className="h-3 bg-muted rounded-lg w-1/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : workspaceVideos.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center py-12"
            >
              <Video className="w-8 h-8 text-violet-300 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">{t('workspace.noVideosWorkspace')}</p>
              {isAdmin && (
                <p className="text-xs text-muted-foreground mt-1">
                  {t('workspace.noVideosWorkspaceDesc')}
                </p>
              )}
            </motion.div>
          ) : (
            <div className="space-y-3">
              <AnimatePresence>
                {workspaceVideos.map((video, i) => (
                  <motion.div
                    key={video.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ delay: i * 0.04 }}
                    className="group flex items-center gap-4 p-3 rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white/80 dark:bg-slate-950/40 backdrop-blur-sm hover:border-violet-300 dark:hover:border-violet-600/50 hover:shadow-lg hover:shadow-violet-500/5 transition-all duration-200 cursor-pointer"
                    onClick={() => openWorkspaceVideo(video)}
                  >
                    {/* Thumbnail */}
                    <div className="w-24 h-14 rounded-lg overflow-hidden bg-muted flex-shrink-0 relative">
                      {video.thumbnailUrl ? (
                        <img src={video.thumbnailUrl} alt="" loading="lazy" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <PlayCircle className="w-6 h-6 text-violet-300" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <PlayCircle className="w-5 h-5 text-white" />
                      </div>
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-medium text-foreground truncate">{video.title}</h4>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <MessageSquare className="w-3 h-3" />
                          {video._count?.annotations ?? 0} {((video._count?.annotations ?? 0) !== 1) ? t('common.annotations') : t('common.annotation')}
                        </span>
                        <span className="text-xs text-muted-foreground">{timeAgo(video.updatedAt)}</span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        onClick={(e) => { e.stopPropagation(); openWorkspaceVideo(video) }}
                        className="p-2 rounded-lg text-muted-foreground hover:text-violet-600 hover:bg-violet-50 dark:hover:bg-violet-900/30 transition-colors"
                        title={t('workspace.titleOpenAnnotations')}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                      {isAdmin && (
                        <button
                          onClick={(e) => { e.stopPropagation(); handleRemoveVideo(video.id) }}
                          className="p-2 rounded-lg text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors opacity-0 group-hover:opacity-100"
                          title={t('workspace.titleRemoveFromWorkspace')}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      )}

      {/* Members tab */}
      {tab === 'members' && (
        <div className="space-y-5">
          {/* Invite form */}
          {isAdmin && (
            <div className="rounded-xl border border-violet-200 dark:border-violet-700/40 bg-gradient-to-r from-violet-50/50 to-indigo-50/50 dark:from-violet-950/10 dark:to-indigo-950/10 p-4">
              <div className="flex items-center gap-2 mb-3">
                <UserPlus className="w-4 h-4 text-violet-500" />
                <h3 className="text-sm font-medium text-foreground">{t('workspace.inviteMember')}</h3>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="flex-1 relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                  <input
                    type="email"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleInvite()}
                    placeholder={t('workspace.emailPlaceholder')}
                    className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white dark:bg-slate-950/50 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent transition-all"
                  />
                </div>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as 'admin' | 'member')}
                  className="px-3 py-2.5 rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white dark:bg-slate-950/50 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
                >
                  <option value="member">{t('workspace.memberRole')}</option>
                  <option value="admin">{t('workspace.adminRole')}</option>
                </select>
                <button
                  onClick={handleInvite}
                  disabled={inviting || !inviteEmail.trim()}
                  className="px-5 py-2.5 rounded-xl bg-violet-600 text-white text-sm font-medium hover:bg-violet-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  {inviting ? (
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    t('workspace.invite')
                  )}
                </button>
              </div>
              {inviteError && (
                <p className="text-xs text-red-500 mt-1.5">{inviteError}</p>
              )}
              <p className="text-xs text-muted-foreground mt-1.5">
                {t('workspace.inviteHelp')}
              </p>
            </div>
          )}

          {/* Members list */}
          {membersLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse flex items-center gap-3 p-3 rounded-xl border border-violet-100 dark:border-violet-800/20">
                  <div className="w-8 h-8 rounded-full bg-muted flex-shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3.5 bg-muted rounded-lg w-28" />
                    <div className="h-3 bg-muted rounded-lg w-40" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              <AnimatePresence>
                {members.map((member, i) => {
                  const isOwnerMember = member.userId === currentWorkspace.ownerId
                  const isSelf = member.userId === userId
                  const canManage = isOwner && !isOwnerMember

                  return (
                    <motion.div
                      key={member.id}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -8 }}
                      transition={{ delay: i * 0.04 }}
                      className="group flex items-center gap-3 p-3 rounded-xl border border-violet-100 dark:border-violet-800/30 bg-white/80 dark:bg-slate-950/40 backdrop-blur-sm hover:border-violet-200 dark:hover:border-violet-700/30 transition-all"
                    >
                      {/* Avatar */}
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-200 to-purple-200 dark:from-violet-800 dark:to-purple-800 flex items-center justify-center flex-shrink-0">
                        <span className="text-xs font-bold text-violet-700 dark:text-violet-300">
                          {(member.user?.name || '?').charAt(0).toUpperCase()}
                        </span>
                      </div>

                      {/* Name + email */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-foreground truncate">
                            {member.user?.name || t('common.unknown')}
                          </p>
                          {isSelf && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 font-medium">
                              {t('common.you')}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          {member.user?.email}
                        </p>
                      </div>

                      {/* Role badge */}
                      <div className={cn(
                        'inline-flex items-center gap-1 rounded-lg text-[10px] font-medium px-2 py-1 border flex-shrink-0',
                        isOwnerMember
                          ? 'bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-700/30'
                          : member.role === 'admin'
                            ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-700/30'
                            : 'bg-slate-50 dark:bg-slate-800/20 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700/30'
                      )}>
                        {isOwnerMember ? (
                          <><Crown className="w-2.5 h-2.5" /> {t('workspace.owner')}</>
                        ) : member.role === 'admin' ? (
                          <><Shield className="w-2.5 h-2.5" /> {t('workspace.adminRole')}</>
                        ) : (
                          <><UserCircle className="w-2.5 h-2.5" /> {t('workspace.memberRole')}</>
                        )}
                      </div>

                      {/* Actions */}
                      {canManage && (
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                          {member.role === 'admin' ? (
                            <button
                              onClick={() => handleChangeRole(member.id, 'member')}
                              className="text-[10px] px-2 py-1 rounded-lg text-muted-foreground hover:bg-muted transition-colors"
                            >
                              {t('workspace.demote')}
                            </button>
                          ) : (
                            <button
                              onClick={() => handleChangeRole(member.id, 'admin')}
                              className="text-[10px] px-2 py-1 rounded-lg text-muted-foreground hover:bg-muted transition-colors"
                            >
                              {t('workspace.promote')}
                            </button>
                          )}
                          <button
                            onClick={() => handleRemoveMember(member.id)}
                            className="p-1.5 rounded-lg text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      )}

                      {/* Leave button for self (non-owner) */}
                      {!isOwnerMember && isSelf && (
                        <button
                          onClick={() => handleRemoveMember(member.id)}
                          className="text-[10px] px-2 py-1 rounded-lg text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors flex-shrink-0"
                        >
                          {t('workspace.leave')}
                        </button>
                      )}

                      {/* Joined time */}
                      <span className="text-[10px] text-muted-foreground/60 flex-shrink-0 hidden sm:block">
                        {timeAgo(member.createdAt)}
                      </span>
                    </motion.div>
                  )
                })}
              </AnimatePresence>
            </div>
          )}

          {/* Role descriptions */}
          <div className="rounded-xl border border-violet-100 dark:border-violet-800/20 bg-white/60 dark:bg-slate-950/40 p-4">
            <div className="flex items-center gap-2 mb-3">
              <Settings className="w-3.5 h-3.5 text-violet-500" />
              <h3 className="text-xs font-semibold text-foreground">{t('workspace.rolesAndPermissions')}</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                {
                  icon: <Crown className="w-3.5 h-3.5 text-amber-500" />,
                  role: t('workspace.owner'),
                  desc: t('workspace.ownerDesc'),
                  bg: 'bg-amber-50 dark:bg-amber-900/10',
                },
                {
                  icon: <Shield className="w-3.5 h-3.5 text-blue-500" />,
                  role: t('workspace.adminRole'),
                  desc: t('workspace.adminDesc'),
                  bg: 'bg-blue-50 dark:bg-blue-900/10',
                },
                {
                  icon: <UserCircle className="w-3.5 h-3.5 text-slate-500" />,
                  role: t('workspace.memberRole'),
                  desc: t('workspace.memberDesc'),
                  bg: 'bg-slate-50 dark:bg-slate-800/10',
                },
              ].map((item) => (
                <div key={item.role} className={cn('rounded-lg p-3', item.bg)}>
                  <div className="flex items-center gap-1.5 mb-1">
                    {item.icon}
                    <span className="text-xs font-semibold text-foreground">{item.role}</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}