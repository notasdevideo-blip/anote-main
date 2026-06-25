'use client'

import { useMemo, useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ArrowLeft,
  Clock,
  BookOpen,
  Tag,
  List,
  ChevronRight,
  Printer,
  Calendar,
} from 'lucide-react'
import type { Annotation } from '@/store/useAppStore'
import { formatTimestamp, timeAgo } from '@/lib/api'
import { getTagById } from '@/lib/tags'
import { cn } from '@/lib/utils'

/* ─── Simple inline markdown renderer ─── */
function MarkdownText({ text }: { text: string }) {
  const html = useMemo(() => {
    let out = text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')

    // Restore markdown links: [text](url)
      .replace(
        /\[([^\]]+)\]\(([^)]+)\)/g,
        '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-violet-600 dark:text-violet-400 underline underline-offset-2 hover:text-violet-800 dark:hover:text-violet-300 transition-colors">$1</a>'
      )

    // Bold: **text**
      .replace(
        /\*\*(.+?)\*\*/g,
        '<strong class="font-semibold text-foreground">$1</strong>'
      )

    // Italic: *text*
      .replace(/\*(.+?)\*/g, '<em>$1</em>')

    // Inline code: `text`
      .replace(
        /`([^`]+)`/g,
        '<code class="px-1.5 py-0.5 rounded-md bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300 text-[0.85em] font-mono">$1</code>'
      )

    // Standalone URLs
      .replace(
        /(?<!href=")(?<!">)(https?:\/\/[^\s<]+)/g,
        '<a href="$1" target="_blank" rel="noopener noreferrer" class="text-violet-600 dark:text-violet-400 underline underline-offset-2 hover:text-violet-800 dark:hover:text-violet-300 transition-colors break-all">$1</a>'
      )

    return out
      .split('\n\n')
      .map((p) =>
        `<p class="mb-3 last:mb-0 leading-7">${p.replace(/\n/g, '<br/>')}</p>`
      )
      .join('')
  }, [text])

  return <span dangerouslySetInnerHTML={{ __html: html }} />
}

/* ─── Types ─── */
interface TagData {
  id: string
  name: string
  color: string
}

interface DocumentViewProps {
  videoTitle: string
  videoCreatedAt: string
  annotations: Annotation[]
  onBack: () => void
}

interface Section {
  id: string
  start: number
  end: number
  items: Annotation[]
  label: string
}

/* ─── Component ─── */
export function DocumentView({
  videoTitle,
  videoCreatedAt,
  annotations,
  onBack,
}: DocumentViewProps) {
  const articleRef = useRef<HTMLDivElement>(null)
  const [progress, setProgress] = useState(0)
  const [activeSection, setActiveSection] = useState(0)
  const [tocOpen, setTocOpen] = useState(true)
  const sectionRefs = useRef<(HTMLDivElement | null)[]>([])

  const sorted = useMemo(
    () => [...annotations].sort((a, b) => a.timestamp - b.timestamp),
    [annotations]
  )

  // Estimate reading time (200 words/min average)
  const readingTime = useMemo(() => {
    const totalWords = sorted.reduce((sum, a) => sum + a.content.split(/\s+/).length, 0)
    const minutes = Math.max(1, Math.ceil(totalWords / 200))
    return minutes
  }, [sorted])

  // Group annotations into sections by 5-minute gaps
  const sections: Section[] = useMemo(() => {
    const GAP_SECONDS = 300
    const groups: Section[] = []
    let current: Annotation[] = []

    for (const ann of sorted) {
      if (current.length === 0) {
        current.push(ann)
      } else {
        const last = current[current.length - 1]
        if (ann.timestamp - last.timestamp > GAP_SECONDS) {
          groups.push(buildSection(groups.length, current))
          current = [ann]
        } else {
          current.push(ann)
        }
      }
    }
    if (current.length > 0) {
      groups.push(buildSection(groups.length, current))
    }
    return groups
  }, [sorted])

  function buildSection(index: number, items: Annotation[]): Section {
    const start = items[0].timestamp
    const end = items[items.length - 1].timestamp
    const startFmt = formatTimestamp(start)
    const label =
      items.length === 1
        ? `At ${startFmt}`
        : `${startFmt} — ${formatTimestamp(end)}`
    return { id: `section-${index}`, start, end, items, label }
  }

  // ─── Reading progress + active section tracking ───
  const handleScroll = useCallback(() => {
    const article = articleRef.current
    if (!article) return

    const rect = article.getBoundingClientRect()
    const articleHeight = rect.height - window.innerHeight
    if (articleHeight > 0) {
      const scrolled = -rect.top
      setProgress(Math.min(1, Math.max(0, scrolled / articleHeight)))
    }

    // Determine active TOC section
    for (let i = sectionRefs.current.length - 1; i >= 0; i--) {
      const el = sectionRefs.current[i]
      if (el) {
        const elRect = el.getBoundingClientRect()
        if (elRect.top <= 120) {
          setActiveSection(i)
          break
        }
      }
    }
  }, [])

  useEffect(() => {
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [handleScroll])

  const scrollToSection = (index: number) => {
    const el = sectionRefs.current[index]
    if (el) {
      const top = el.getBoundingClientRect().top + window.scrollY - 80
      window.scrollTo({ top, behavior: 'smooth' })
    }
  }

  // ─── Print handler ───
  const handlePrint = () => window.print()

  // ─── Empty state ───
  if (annotations.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <div className="w-16 h-16 rounded-2xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center mb-4">
          <BookOpen className="w-8 h-8 text-violet-400" />
        </div>
        <h3 className="text-lg font-semibold text-foreground">
          No annotations yet
        </h3>
        <p className="text-sm text-muted-foreground mt-1">
          Add annotations to read them as a structured document.
        </p>
        <button
          onClick={onBack}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 text-white text-sm font-medium hover:bg-violet-700 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to annotate
        </button>
      </div>
    )
  }

  return (
    <div className="relative">
      {/* ─── Reading progress bar ─── */}
      <div className="fixed top-0 left-0 right-0 z-50 h-[3px] bg-transparent">
        <motion.div
          className="h-full bg-gradient-to-r from-violet-500 to-purple-500 origin-left"
          style={{ scaleX: progress }}
        />
      </div>

      {/* ─── Sticky header bar ─── */}
      <div className="sticky top-0 z-40 bg-white/80 dark:bg-slate-950/80 backdrop-blur-lg border-b border-violet-100/60 dark:border-violet-800/20 -mx-4 px-4 -mt-6 mb-8">
        <div className="max-w-4xl mx-auto flex items-center justify-between h-12">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Back</span>
          </button>

          <div className="flex items-center gap-1 text-xs text-muted-foreground font-mono">
            {Math.round(progress * 100)}%
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setTocOpen(!tocOpen)}
              className={cn(
                'p-2 rounded-lg transition-colors',
                tocOpen
                  ? 'bg-violet-100 dark:bg-violet-900/30 text-violet-600 dark:text-violet-400'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted'
              )}
              title="Table of contents"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              onClick={handlePrint}
              className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              title="Print"
            >
              <Printer className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* ─── Main layout ─── */}
      <div className="flex gap-8">
        {/* ─── Sidebar: Table of Contents ─── */}
        <AnimatePresence>
          {tocOpen && (
            <motion.aside
              initial={{ opacity: 0, x: -16, width: 0 }}
              animate={{ opacity: 1, x: 0, width: 220 }}
              exit={{ opacity: 0, x: -16, width: 0 }}
              transition={{ duration: 0.2 }}
              className="hidden lg:block flex-shrink-0 overflow-hidden"
            >
              <nav className="sticky top-20 w-56 space-y-1">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/50 mb-3 px-3">
                  Contents
                </p>
                {sections.map((sec, i) => (
                  <button
                    key={sec.id}
                    onClick={() => scrollToSection(i)}
                    className={cn(
                      'w-full text-left px-3 py-2 rounded-lg text-xs transition-all group',
                      activeSection === i
                        ? 'bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 font-medium'
                        : 'text-muted-foreground hover:text-foreground hover:bg-violet-50 dark:hover:bg-violet-950/20'
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          'w-1.5 h-1.5 rounded-full flex-shrink-0 transition-colors',
                          activeSection === i
                            ? 'bg-violet-500'
                            : 'bg-violet-200 dark:bg-violet-800 group-hover:bg-violet-400 dark:group-hover:bg-violet-600'
                        )}
                      />
                      <span className="font-mono">{formatTimestamp(sec.start)}</span>
                      {sec.start !== sec.end && (
                        <span className="text-muted-foreground/50">—</span>
                      )}
                      {sec.start !== sec.end && (
                        <span className="font-mono">
                          {formatTimestamp(sec.end)}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-muted-foreground/70 truncate pl-3.5">
                      {sec.items.length} note{sec.items.length !== 1 ? 's' : ''}
                      {' · '}
                      {sec.items[0].content.slice(0, 40).replace(/[#*`\[\]]/g, '')}
                      {sec.items[0].content.length > 40 ? '...' : ''}
                    </div>
                  </button>
                ))}
              </nav>
            </motion.aside>
          )}
        </AnimatePresence>

        {/* ─── Article content ─── */}
        <div ref={articleRef} className="flex-1 min-w-0 max-w-3xl mx-auto lg:mx-0">
          {/* Hero header */}
          <motion.header
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="mb-12 pb-10 border-b border-violet-100 dark:border-violet-800/20"
          >
            <h1 className="text-3xl md:text-4xl font-bold text-foreground leading-tight mb-5 tracking-tight">
              {videoTitle}
            </h1>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                {annotations.length} annotation
                {annotations.length !== 1 ? 's' : ''}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                {readingTime} min read
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                {timeAgo(videoCreatedAt)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                {formatTimestamp(sections[sections.length - 1]?.end || 0)} total
              </span>
            </div>

            {/* Section count */}
            <div className="mt-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-violet-100 dark:bg-violet-800/20" />
              <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/50">
                {sections.length} section{sections.length !== 1 ? 's' : ''}
              </span>
              <div className="h-px flex-1 bg-violet-100 dark:bg-violet-800/20" />
            </div>
          </motion.header>

          {/* ─── Article body ─── */}
          <article className="space-y-14 pb-8">
            {sections.map((section, si) => (
              <motion.section
                key={section.id}
                ref={(el) => { sectionRefs.current[si] = el }}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: si * 0.05, duration: 0.35 }}
                className="scroll-mt-20"
              >
                {/* Section divider & time header */}
                <div className="flex items-center gap-3 mb-5">
                  <div
                    className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-lg bg-violet-100 dark:bg-violet-900/30 border border-violet-200/60 dark:border-violet-700/20"
                  >
                    <svg
                      className="w-3 h-3 text-violet-500"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2.5}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M12 6v6l4 2"
                      />
                      <circle
                        cx="12"
                        cy="12"
                        r="9"
                        stroke="currentColor"
                        fill="none"
                        strokeWidth={2}
                      />
                    </svg>
                    <span className="text-xs font-mono font-bold text-violet-700 dark:text-violet-300">
                      {formatTimestamp(section.start)}
                    </span>
                    {section.start !== section.end && (
                      <>
                        <ChevronRight className="w-3 h-3 text-violet-400" />
                        <span className="text-xs font-mono font-bold text-violet-700 dark:text-violet-300">
                          {formatTimestamp(section.end)}
                        </span>
                      </>
                    )}
                  </div>
                  <div className="flex-1 h-px bg-gradient-to-r from-violet-200 dark:from-violet-800/40 to-transparent" />
                </div>

                {/* Annotation blocks */}
                <div className="space-y-5 pl-1">
                  {section.items.map((ann, ai) => {
                    const tag = getTagById(ann.category || 'note')
                    const customTags = (ann as unknown as { annotationTags?: { tag?: TagData }[] }).annotationTags

                    return (
                      <motion.div
                        key={ann.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          delay: si * 0.05 + ai * 0.03,
                          duration: 0.3,
                        }}
                        className="group relative pl-5 border-l-2 border-violet-200/80 dark:border-violet-800/40 hover:border-violet-400 dark:hover:border-violet-500 transition-colors rounded-r-lg"
                      >
                        {/* Timeline dot */}
                        <div
                          className="absolute -left-[5px] top-2 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-slate-950"
                          style={{ backgroundColor: 'rgb(139 92 246)' }}
                        />

                        {/* Category + individual timestamp */}
                        <div className="flex items-center gap-2 mb-2">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 rounded-md text-[10px] font-semibold px-2 py-0.5 border',
                              tag.color,
                              tag.textColor,
                              tag.borderColor
                            )}
                          >
                            <span className="text-[11px] leading-none">
                              {tag.icon}
                            </span>
                            {tag.label}
                          </span>
                          {section.items.length > 1 && (
                            <span className="text-[10px] font-mono text-muted-foreground/40">
                              {formatTimestamp(ann.timestamp)}
                            </span>
                          )}
                        </div>

                        {/* Content */}
                        <div className="text-[15px] leading-[1.8] text-foreground/85">
                          <MarkdownText text={ann.content} />
                        </div>

                        {/* Meta: custom tags + relative time */}
                        {(customTags?.length || ann.createdAt) && (
                          <div className="flex flex-wrap items-center gap-1.5 mt-3">
                            {customTags &&
                              customTags.length > 0 &&
                              customTags.map((at) => {
                                const t = at.tag
                                if (!t) return null
                                return (
                                  <span
                                    key={t.id}
                                    className="inline-flex items-center gap-1 rounded-md text-[10px] font-medium pl-1.5 pr-1 py-0.5 border"
                                    style={{
                                      backgroundColor: t.color + '12',
                                      color: t.color,
                                      borderColor: t.color + '30',
                                    }}
                                  >
                                    <Tag className="w-2.5 h-2.5" />
                                    {t.name}
                                  </span>
                                )
                              })}
                            <span className="text-[10px] text-muted-foreground/40 ml-auto">
                              {timeAgo(ann.createdAt)}
                            </span>
                          </div>
                        )}
                      </motion.div>
                    )
                  })}
                </div>
              </motion.section>
            ))}
          </article>

          {/* Footer */}
          <footer className="mt-16 pt-8 border-t border-violet-100 dark:border-violet-800/20 pb-8">
            <div className="flex flex-col items-center gap-3 text-center">
              <div className="h-px w-24 bg-violet-200 dark:bg-violet-800/30" />
              <p className="text-xs text-muted-foreground/60">
                Document generated from {annotations.length} timestamped
                annotations · {readingTime} min read
              </p>
              <button
                onClick={onBack}
                className="inline-flex items-center gap-2 px-4 py-2 mt-1 rounded-xl text-xs font-medium text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-900/20 border border-violet-100 dark:border-violet-800/30 hover:bg-violet-100 dark:hover:bg-violet-900/40 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to annotation view
              </button>
            </div>
          </footer>
        </div>
      </div>
    </div>
  )
}