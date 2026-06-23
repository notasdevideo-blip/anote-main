export interface CategoryDef {
  id: string
  label: string
  shortLabel: string
  color: string           // tailwind text color class
  bgColor: string         // tailwind bg color class
  borderColor: string     // tailwind border color class
  icon: string            // emoji
  dotColor: string        // hex for timeline dots / export
}

export const ANNOTATION_CATEGORIES: CategoryDef[] = [
  {
    id: 'note',
    label: 'Note',
    shortLabel: 'Note',
    color: 'text-slate-700 dark:text-slate-300',
    bgColor: 'bg-slate-100 dark:bg-slate-800/50',
    borderColor: 'border-slate-200 dark:border-slate-700/50',
    icon: '\u{1F4DD}',
    dotColor: '#64748b',
  },
  {
    id: 'summary',
    label: 'Summary',
    shortLabel: 'Summary',
    color: 'text-violet-700 dark:text-violet-300',
    bgColor: 'bg-violet-100 dark:bg-violet-900/30',
    borderColor: 'border-violet-200 dark:border-violet-800/30',
    icon: '\u{1F4D6}',
    dotColor: '#7c3aed',
  },
  {
    id: 'question',
    label: 'Question',
    shortLabel: 'Question',
    color: 'text-amber-700 dark:text-amber-300',
    bgColor: 'bg-amber-100 dark:bg-amber-900/30',
    borderColor: 'border-amber-200 dark:border-amber-800/30',
    icon: '\u{2753}',
    dotColor: '#d97706',
  },
  {
    id: 'key-moment',
    label: 'Key Moment',
    shortLabel: 'Key Moment',
    color: 'text-rose-700 dark:text-rose-300',
    bgColor: 'bg-rose-100 dark:bg-rose-900/30',
    borderColor: 'border-rose-200 dark:border-rose-800/30',
    icon: '\u{2B50}',
    dotColor: '#e11d48',
  },
  {
    id: 'action-item',
    label: 'Action Item',
    shortLabel: 'Action',
    color: 'text-emerald-700 dark:text-emerald-300',
    bgColor: 'bg-emerald-100 dark:bg-emerald-900/30',
    borderColor: 'border-emerald-200 dark:border-emerald-800/30',
    icon: '\u{2705}',
    dotColor: '#059669',
  },
  {
    id: 'quote',
    label: 'Quote',
    shortLabel: 'Quote',
    color: 'text-sky-700 dark:text-sky-300',
    bgColor: 'bg-sky-100 dark:bg-sky-900/30',
    borderColor: 'border-sky-200 dark:border-sky-800/30',
    icon: '\u{1F4AC}',
    dotColor: '#0284c7',
  },
]

export const CATEGORY_MAP = Object.fromEntries(
  ANNOTATION_CATEGORIES.map((c) => [c.id, c])
) as Record<string, CategoryDef>

export function getCategoryDef(id: string): CategoryDef {
  return CATEGORY_MAP[id] || CATEGORY_MAP['note']
}