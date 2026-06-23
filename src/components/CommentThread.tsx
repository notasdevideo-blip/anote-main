'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { MessageCircle, Send, X, ChevronDown, ChevronUp, Reply } from 'lucide-react'
import { useAppStore, type Comment } from '@/store/useAppStore'
import { apiFetch, timeAgo } from '@/lib/api'
import { cn } from '@/lib/utils'

interface CommentThreadProps {
  annotationId: string
  commentCount?: number
  onCountChange?: (count: number) => void
  readOnly?: boolean
}

function CommentItem({
  comment,
  annotationId,
  readOnly,
  onReply,
}: {
  comment: Comment
  annotationId: string
  readOnly: boolean
  onReply: (comment: Comment) => void
}) {
  const { userId } = useAppStore()
  const [deleting, setDeleting] = useState<string | null>(null)

  const handleDelete = async (commentId: string) => {
    if (!userId) return
    try {
      setDeleting(commentId)
      await apiFetch(`/api/comments/${commentId}`, { method: 'DELETE' })
      // Reload the whole thread after delete to get correct counts
      window.dispatchEvent(new CustomEvent('comment-reload', { detail: annotationId }))
    } catch (err) {
      console.error(err)
    } finally {
      setDeleting(null)
    }
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -8 }}
      className="group/comment relative"
    >
      <div className="flex gap-2">
        {/* Avatar */}
        <div className="w-5 h-5 rounded-full bg-gradient-to-br from-violet-200 to-purple-200 dark:from-violet-800 dark:to-purple-800 flex items-center justify-center flex-shrink-0 mt-0.5">
          <span className="text-[8px] font-bold text-violet-700 dark:text-violet-300">
            {(comment.user?.name || '?').charAt(0).toUpperCase()}
          </span>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <span className="text-[10px] font-semibold text-foreground">
              {comment.user?.name || 'Anonymous'}
            </span>
            <span className="text-[9px] text-muted-foreground">
              {timeAgo(comment.createdAt)}
            </span>
          </div>
          <p className="text-[11px] leading-relaxed text-foreground/80 break-words">
            {comment.content}
          </p>

          {/* Actions: Reply & Delete */}
          <div className="flex items-center gap-2 mt-1 opacity-0 group-hover/comment:opacity-100 transition-opacity">
            {!readOnly && (
              <button
                onClick={() => onReply(comment)}
                className="inline-flex items-center gap-1 text-[9px] text-violet-600 dark:text-violet-400 hover:text-violet-800 dark:hover:text-violet-200 transition-colors"
              >
                <Reply className="w-2.5 h-2.5" />
                Reply
              </button>
            )}
            {!readOnly && comment.userId === userId && (
              <button
                onClick={() => handleDelete(comment.id)}
                disabled={deleting === comment.id}
                className="inline-flex items-center gap-1 text-[9px] text-muted-foreground hover:text-red-500 transition-colors"
              >
                {deleting === comment.id ? (
                  <div className="w-2.5 h-2.5 border border-red-300 border-t-red-600 rounded-full animate-spin" />
                ) : (
                  <X className="w-2.5 h-2.5" />
                )}
              </button>
            )}
          </div>

          {/* Nested replies */}
          {comment.replies && comment.replies.length > 0 && (
            <div className="mt-2 ml-2 pl-2 border-l border-violet-200/60 dark:border-violet-700/30 space-y-2">
              <AnimatePresence>
                {comment.replies.map((reply) => (
                  <CommentItem
                    key={reply.id}
                    comment={reply}
                    annotationId={annotationId}
                    readOnly={readOnly}
                    onReply={onReply}
                  />
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  )
}

export function CommentThread({ annotationId, commentCount: initialCount, onCountChange, readOnly = false }: CommentThreadProps) {
  const { userId, setComments, addComment, removeComment } = useAppStore()
  const [newComment, setNewComment] = useState('')
  const [replyTo, setReplyTo] = useState<Comment | null>(null)
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [comments, setCommentsLocal] = useState<Comment[]>([])
  const inputRef = useRef<HTMLInputElement>(null)

  const displayCount = initialCount ?? comments.length

  const loadComments = useCallback(async () => {
    try {
      setLoading(true)
      const data: Comment[] = await apiFetch(`/api/annotations/${annotationId}/comments`)
      setCommentsLocal(data)
      // Count all comments (including nested replies)
      const totalCount = countAllComments(data)
      setComments(annotationId, data)
      onCountChange?.(totalCount)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [annotationId, setComments, onCountChange])

  // Listen for custom reload events (from child deletes)
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail
      if (detail === annotationId) {
        loadComments()
      }
    }
    window.addEventListener('comment-reload', handler)
    return () => window.removeEventListener('comment-reload', handler)
  }, [annotationId, loadComments])

  useEffect(() => {
    if (expanded && comments.length === 0) {
      loadComments()
    }
  }, [expanded, annotationId, comments.length, loadComments])

  const handleAddComment = async () => {
    if (!newComment.trim() || !userId || saving) return

    try {
      setSaving(true)
      const comment = await apiFetch(`/api/annotations/${annotationId}/comments`, {
        method: 'POST',
        body: JSON.stringify({
          content: newComment.trim(),
          parentId: replyTo?.id || null,
        }),
      })
      // Reload full thread to get correct structure
      const updated: Comment[] = await apiFetch(`/api/annotations/${annotationId}/comments`)
      setCommentsLocal(updated)
      const totalCount = countAllComments(updated)
      setComments(annotationId, updated)
      onCountChange?.(totalCount)
      setNewComment('')
      setReplyTo(null)
      setTimeout(() => inputRef.current?.focus(), 50)
    } catch (err) {
      console.error(err)
    } finally {
      setSaving(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleAddComment()
    }
    if (e.key === 'Escape' && replyTo) {
      setReplyTo(null)
      setNewComment('')
    }
  }

  const handleReply = (comment: Comment) => {
    setReplyTo(comment)
    setTimeout(() => inputRef.current?.focus(), 50)
  }

  return (
    <div className="mt-2">
      {/* Toggle button */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-violet-600 dark:hover:text-violet-400 transition-colors group"
      >
        <MessageCircle className="w-3 h-3" />
        <span>{displayCount > 0 ? `${displayCount} comment${displayCount !== 1 ? 's' : ''}` : 'Discuss'}</span>
        {expanded ? (
          <ChevronUp className="w-3 h-3" />
        ) : (
          <ChevronDown className="w-3 h-3" />
        )}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="mt-2 ml-1 pl-3 border-l-2 border-violet-200 dark:border-violet-700/40 space-y-2.5">
              {/* Comments list */}
              {loading ? (
                <div className="space-y-2 py-1">
                  {[1, 2].map((i) => (
                    <div key={i} className="animate-pulse flex gap-2">
                      <div className="w-5 h-5 rounded-full bg-muted flex-shrink-0" />
                      <div className="flex-1">
                        <div className="h-2.5 bg-muted rounded w-16 mb-1" />
                        <div className="h-2 bg-muted rounded w-full" />
                        <div className="h-2 bg-muted rounded w-2/3 mt-0.5" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : comments.length > 0 ? (
                <AnimatePresence>
                  {comments.map((comment) => (
                    <CommentItem
                      key={comment.id}
                      comment={comment}
                      annotationId={annotationId}
                      readOnly={readOnly}
                      onReply={handleReply}
                    />
                  ))}
                </AnimatePresence>
              ) : (
                <p className="text-[10px] text-muted-foreground py-1 pl-7">
                  No comments yet. Start the discussion!
                </p>
              )}

              {/* Add comment input */}
              {!readOnly && (
                <div className="flex gap-1.5 items-center mt-1">
                  <div className="w-5 h-5 rounded-full bg-gradient-to-br from-violet-300 to-purple-300 dark:from-violet-700 dark:to-purple-700 flex items-center justify-center flex-shrink-0">
                    <span className="text-[8px] font-bold text-white">+</span>
                  </div>
                  <div className="flex-1 flex flex-col gap-1">
                    {replyTo && (
                      <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-violet-50 dark:bg-violet-900/20 border border-violet-100 dark:border-violet-800/20">
                        <Reply className="w-2.5 h-2.5 text-violet-500" />
                        <span className="text-[10px] text-violet-700 dark:text-violet-300">
                          Replying to <strong>{replyTo.user?.name || 'Anonymous'}</strong>
                        </span>
                        <button
                          onClick={() => { setReplyTo(null); setNewComment('') }}
                          className="ml-auto p-0.5 rounded hover:bg-violet-100 dark:hover:bg-violet-900/40 transition-colors"
                        >
                          <X className="w-2.5 h-2.5 text-muted-foreground" />
                        </button>
                      </div>
                    )}
                    <div className="flex gap-1.5">
                      <input
                        ref={inputRef}
                        type="text"
                        value={newComment}
                        onChange={(e) => setNewComment(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder={replyTo ? `Reply to ${replyTo.user?.name || ''}...` : 'Add a comment...'}
                        className="flex-1 px-2.5 py-1.5 text-[11px] rounded-lg border border-violet-100 dark:border-violet-800/30 bg-white dark:bg-slate-950/50 focus:outline-none focus:ring-1 focus:ring-violet-500 focus:border-transparent transition-all placeholder:text-muted-foreground/60"
                      />
                      <button
                        onClick={handleAddComment}
                        disabled={saving || !newComment.trim()}
                        className="p-1.5 rounded-lg bg-violet-600 text-white hover:bg-violet-700 transition-all disabled:opacity-40 disabled:cursor-not-allowed active:scale-95"
                        title="Send comment"
                      >
                        {saving ? (
                          <div className="w-3 h-3 border border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                          <Send className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function countAllComments(comments: Comment[]): number {
  let count = 0
  for (const c of comments) {
    count++
    if (c.replies) {
      count += countAllComments(c.replies)
    }
  }
  return count
}