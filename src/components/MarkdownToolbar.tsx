'use client'

import { type KeyboardEvent, useCallback } from 'react'
import { Bold, Italic, Code, Link, List, ListOrdered, Quote, Eye, Edit3 } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import { cn } from '@/lib/utils'

interface MarkdownToolbarProps {
  textareaRef: React.RefObject<HTMLTextAreaElement | null>
  text: string
  setText: (text: string) => void
  showPreview: boolean
  setShowPreview: (show: boolean) => void
}

type FormatType = 'bold' | 'italic' | 'code' | 'link' | 'bullet-list' | 'numbered-list' | 'quote'

export function wrapSelection(textarea: HTMLTextAreaElement, before: string, after: string, fallback: string): string {
  const start = textarea.selectionStart
  const end = textarea.selectionEnd
  const selected = textarea.value.substring(start, end)
  const insertion = selected || fallback
  return textarea.value.substring(0, start) + before + insertion + after + textarea.value.substring(end)
}

export function prependLine(textarea: HTMLTextAreaElement, prefix: string): string {
  const start = textarea.selectionStart
  const end = textarea.selectionEnd
  const lines = textarea.value.split('\n')

  let lineStart = 0
  let charCount = 0
  const targetStart = start
  const targetEnd = end

  const newLines: string[] = []
  let selStartAdj = 0
  let selEndAdj = 0

  for (let i = 0; i < lines.length; i++) {
    const lineLen = lines[i].length
    const lineEnd = charCount + lineLen

    if (lineEnd < targetStart || charCount > targetEnd) {
      newLines.push(lines[i])
    } else {
      if (!lines[i].startsWith(prefix)) {
        newLines.push(prefix + lines[i])
        if (charCount < targetStart) selStartAdj += prefix.length
        selEndAdj += prefix.length
      } else {
        newLines.push(lines[i])
      }
    }

    if (i < lines.length - 1) {
      charCount += lineLen + 1
    }
  }

  const newVal = newLines.join('\n')

  textarea.setSelectionRange(
    Math.max(0, targetStart + selStartAdj),
    Math.min(newVal.length, targetEnd + selEndAdj)
  )

  return newVal
}

const buttonClass = 'p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-violet-100 dark:hover:bg-violet-900/30 transition-colors disabled:opacity-30 disabled:cursor-not-allowed'

const toolbarItems: { type: FormatType; icon: typeof Bold; title: string; shortcut: string }[] = [
  { type: 'bold', icon: Bold, title: 'Bold', shortcut: '⌘B' },
  { type: 'italic', icon: Italic, title: 'Italic', shortcut: '⌘I' },
  { type: 'code', icon: Code, title: 'Code', shortcut: '⌘`' },
  { type: 'link', icon: Link, title: 'Link', shortcut: '⌘K' },
  { type: 'bullet-list', icon: List, title: 'Bullet list', shortcut: '' },
  { type: 'numbered-list', icon: ListOrdered, title: 'Numbered list', shortcut: '' },
  { type: 'quote', icon: Quote, title: 'Quote', shortcut: '' },
]

export function MarkdownToolbar({ textareaRef, text, setText, showPreview, setShowPreview }: MarkdownToolbarProps) {
  const format = useCallback((type: FormatType) => {
    const el = textareaRef.current
    if (!el) return

    let newVal: string
    switch (type) {
      case 'bold':
        newVal = wrapSelection(el, '**', '**', 'bold text')
        break
      case 'italic':
        newVal = wrapSelection(el, '*', '*', 'italic text')
        break
      case 'code':
        newVal = wrapSelection(el, '`', '`', 'code')
        break
      case 'link':
        newVal = wrapSelection(el, '[', '](https://)', 'link text')
        break
      case 'bullet-list':
        newVal = prependLine(el, '- ')
        break
      case 'numbered-list':
        newVal = prependLine(el, '1. ')
        break
      case 'quote':
        newVal = prependLine(el, '> ')
        break
    }
    if (newVal) setText(newVal)
  }, [textareaRef, setText])

  const handleKeyboardShortcut = useCallback((e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey) {
      switch (e.key) {
        case 'b': e.preventDefault(); format('bold'); break
        case 'i': e.preventDefault(); format('italic'); break
        case 'k': e.preventDefault(); format('link'); break
        case '`': e.preventDefault(); format('code'); break
      }
    }
  }, [format])

  return (
    <div className="flex items-center gap-0.5 pb-1.5 border-b border-violet-100 dark:border-violet-800/20 mb-1.5">
      <div className="flex items-center gap-0.5">
        {toolbarItems.map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.type}
              type="button"
              onClick={() => format(item.type)}
              disabled={showPreview}
              className={buttonClass}
              title={`${item.title}${item.shortcut ? ` (${item.shortcut})` : ''}`}
            >
              <Icon className="w-3.5 h-3.5" />
            </button>
          )
        })}
      </div>

      <div className="flex items-center gap-0.5 ml-auto">
        <button
          type="button"
          onClick={() => setShowPreview(false)}
          className={cn(buttonClass, !showPreview && 'bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300')}
          title="Write"
        >
          <Edit3 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setShowPreview(true)}
          className={cn(buttonClass, showPreview && 'bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300')}
          title="Preview"
        >
          <Eye className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}

export function MarkdownPreview({ content }: { content: string }) {
  if (!content.trim()) {
    return <p className="text-sm text-muted-foreground/50 italic">Nothing to preview</p>
  }

  return (
    <div className="prose prose-sm dark:prose-invert max-w-none prose-p:leading-relaxed prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded-md prose-code:bg-violet-100 dark:prose-code:bg-violet-900/40 prose-code:text-violet-700 dark:prose-code:text-violet-300 prose-code:text-[0.85em] prose-code:font-mono prose-a:text-violet-600 dark:prose-a:text-violet-400 prose-a:underline prose-a:underline-offset-2 prose-pre:bg-violet-50 dark:prose-pre:bg-violet-950/30 prose-pre:border prose-pre:border-violet-100 dark:prose-pre:border-violet-800/20 prose-strong:text-foreground prose-headings:text-foreground">
      <ReactMarkdown>
        {content || '*Empty*'}
      </ReactMarkdown>
    </div>
  )
}
