'use client'

import { useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus } from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { cn } from '@/lib/utils'

interface ReactionBarProps {
  annotationId: string
  reactions: Array<{ id: string; emoji: string; userId: string; user?: { name: string } }>
  currentUserId: string | null
}

const AVAILABLE_EMOJIS = ['👍', '❓', '⭐'] as const

function groupReactions(
  reactions: ReactionBarProps['reactions'],
  currentUserId: string | null
) {
  const groups: Record<string, { emoji: string; count: number; isMine: boolean; ids: string[] }> = {}

  for (const r of reactions) {
    if (!groups[r.emoji]) {
      groups[r.emoji] = { emoji: r.emoji, count: 0, isMine: false, ids: [] }
    }
    groups[r.emoji].count++
    groups[r.emoji].ids.push(r.id)
    if (r.userId === currentUserId) {
      groups[r.emoji].isMine = true
    }
  }

  return groups
}

export function ReactionBar({ annotationId, reactions, currentUserId }: ReactionBarProps) {
  const [expanded, setExpanded] = useState(false)
  const [pendingEmoji, setPendingEmoji] = useState<string | null>(null)

  const grouped = groupReactions(reactions, currentUserId)
  const groupedEntries = Object.values(grouped)
  const hasReactions = reactions.length > 0

  const handleReaction = useCallback(
    async (emoji: string) => {
      if (!currentUserId || pendingEmoji) return
      setPendingEmoji(emoji)
      try {
        await apiFetch(`/api/annotations/${annotationId}/reactions`, {
          method: 'POST',
          body: JSON.stringify({ emoji }),
        })
      } catch (err) {
        console.error('Failed to toggle reaction:', err)
      } finally {
        setPendingEmoji(null)
      }
    },
    [annotationId, currentUserId, pendingEmoji]
  )

  return (
    <div className="flex items-center gap-1">
      <AnimatePresence mode="popLayout">
        {groupedEntries.map((group) => (
          <motion.button
            key={group.emoji}
            layout
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ type: 'spring', stiffness: 500, damping: 30 }}
            onClick={() => handleReaction(group.emoji)}
            disabled={pendingEmoji === group.emoji || !currentUserId}
            className={cn(
              'inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-xs transition-colors select-none',
              'hover:bg-violet-50 dark:hover:bg-violet-900/20',
              group.isMine
                ? 'bg-violet-100 dark:bg-violet-900/40 ring-1 ring-violet-300 dark:ring-violet-600'
                : 'bg-muted/50',
              (pendingEmoji === group.emoji || !currentUserId) &&
                'opacity-60 cursor-not-allowed'
            )}
            title={
              group.isMine
                ? `Remove ${group.emoji} reaction`
                : `Add ${group.emoji} reaction`
            }
          >
            <span className="text-sm leading-none">{group.emoji}</span>
            {group.count > 1 && (
              <span className="text-[10px] font-medium text-muted-foreground">
                {group.count}
              </span>
            )}
            {pendingEmoji === group.emoji && (
              <motion.div
                className="w-2.5 h-2.5 border border-violet-400 border-t-transparent rounded-full"
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 0.6, ease: 'linear' }}
              />
            )}
          </motion.button>
        ))}
      </AnimatePresence>

      {/* Add reaction button / expanded picker */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8, width: 0 }}
            animate={{ opacity: 1, scale: 1, width: 'auto' }}
            exit={{ opacity: 0, scale: 0.8, width: 0 }}
            transition={{ type: 'spring', stiffness: 500, damping: 30 }}
            className="flex items-center gap-0.5 overflow-hidden"
          >
            {AVAILABLE_EMOJIS.filter((emoji) => !grouped[emoji]).map((emoji) => (
              <motion.button
                key={emoji}
                initial={{ opacity: 0, scale: 0 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0 }}
                transition={{ type: 'spring', stiffness: 500, damping: 25 }}
                onClick={() => handleReaction(emoji)}
                disabled={!currentUserId}
                className="p-0.5 rounded-full text-xs hover:bg-violet-50 dark:hover:bg-violet-900/20 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                title={`React with ${emoji}`}
              >
                {emoji}
              </motion.button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {!expanded && (
        <motion.button
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          onClick={() => setExpanded(true)}
          disabled={!currentUserId}
          className={cn(
            'inline-flex items-center justify-center w-5 h-5 rounded-full transition-colors',
            'text-muted-foreground hover:text-violet-600 dark:hover:text-violet-400',
            hasReactions
              ? 'hover:bg-violet-50 dark:hover:bg-violet-900/20'
              : 'hover:bg-violet-100 dark:hover:bg-violet-900/30',
            !currentUserId && 'opacity-40 cursor-not-allowed'
          )}
          title={currentUserId ? 'Add reaction' : 'Sign in to react'}
        >
          <Plus className="w-3 h-3" />
        </motion.button>
      )}

      {/* Click-away: collapse expanded picker */}
      {expanded && (
        <div
          className="fixed inset-0 z-[-1]"
          onMouseDown={() => setExpanded(false)}
        />
      )}
    </div>
  )
}