export interface AnnotationTag {
  id: string
  label: string
  shortLabel: string
  icon: string
  color: string
  textColor: string
  borderColor: string
  timelineColor: string
  timelineRing: string
  timelineDot: string
}

export const ANNOTATION_TAGS: AnnotationTag[] = [
  {
    id: 'note',
    label: 'Note',
    shortLabel: 'Note',
    icon: '\u{1F4DD}',
    color: 'bg-violet-100',
    textColor: 'text-violet-700',
    borderColor: 'border-violet-300',
    timelineColor: 'bg-violet-500',
    timelineRing: 'bg-violet-400/20',
    timelineDot: 'bg-violet-300',
  },
  {
    id: 'summary',
    label: 'Summary',
    shortLabel: 'Summary',
    icon: '\u{1F4D6}',
    color: 'bg-blue-100',
    textColor: 'text-blue-700',
    borderColor: 'border-blue-300',
    timelineColor: 'bg-blue-500',
    timelineRing: 'bg-blue-400/20',
    timelineDot: 'bg-blue-300',
  },
  {
    id: 'question',
    label: 'Question',
    shortLabel: 'Question',
    icon: '\u{2753}',
    color: 'bg-amber-100',
    textColor: 'text-amber-700',
    borderColor: 'border-amber-300',
    timelineColor: 'bg-amber-500',
    timelineRing: 'bg-amber-400/20',
    timelineDot: 'bg-amber-300',
  },
  {
    id: 'key-moment',
    label: 'Key Moment',
    shortLabel: 'Key',
    icon: '\u{2B50}',
    color: 'bg-emerald-100',
    textColor: 'text-emerald-700',
    borderColor: 'border-emerald-300',
    timelineColor: 'bg-emerald-500',
    timelineRing: 'bg-emerald-400/20',
    timelineDot: 'bg-emerald-300',
  },
  {
    id: 'insight',
    label: 'Insight',
    shortLabel: 'Insight',
    icon: '\u{1F4A1}',
    color: 'bg-pink-100',
    textColor: 'text-pink-700',
    borderColor: 'border-pink-300',
    timelineColor: 'bg-pink-500',
    timelineRing: 'bg-pink-400/20',
    timelineDot: 'bg-pink-300',
  },
  {
    id: 'action-item',
    label: 'Action Item',
    shortLabel: 'Action',
    icon: '\u{2705}',
    color: 'bg-orange-100',
    textColor: 'text-orange-700',
    borderColor: 'border-orange-300',
    timelineColor: 'bg-orange-500',
    timelineRing: 'bg-orange-400/20',
    timelineDot: 'bg-orange-300',
  },
  {
    id: 'quote',
    label: 'Quote',
    shortLabel: 'Quote',
    icon: '\u{1F5E3}\uFE0F',
    color: 'bg-cyan-100',
    textColor: 'text-cyan-700',
    borderColor: 'border-cyan-300',
    timelineColor: 'bg-cyan-500',
    timelineRing: 'bg-cyan-400/20',
    timelineDot: 'bg-cyan-300',
  },
  {
    id: 'important',
    label: 'Important',
    shortLabel: 'Important',
    icon: '\u{1F6A9}',
    color: 'bg-red-100',
    textColor: 'text-red-700',
    borderColor: 'border-red-300',
    timelineColor: 'bg-red-500',
    timelineRing: 'bg-red-400/20',
    timelineDot: 'bg-red-300',
  },
]

const tagMap = new Map(ANNOTATION_TAGS.map((t) => [t.id, t]))

export function getTagById(id: string): AnnotationTag {
  return tagMap.get(id) || tagMap.get('note')!
}