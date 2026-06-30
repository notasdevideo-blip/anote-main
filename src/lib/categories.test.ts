import { describe, it, expect } from 'vitest'
import {
  ANNOTATION_CATEGORIES,
  CATEGORY_MAP,
  getCategoryDef,
} from './categories'

describe('ANNOTATION_CATEGORIES', () => {
  it('has 6 categories', () => {
    expect(ANNOTATION_CATEGORIES).toHaveLength(6)
  })

  it('each category has required fields', () => {
    for (const cat of ANNOTATION_CATEGORIES) {
      expect(cat.id).toBeTypeOf('string')
      expect(cat.label).toBeTypeOf('string')
      expect(cat.shortLabel).toBeTypeOf('string')
      expect(cat.color).toMatch(/^text-/)
      expect(cat.bgColor).toMatch(/^bg-/)
      expect(cat.borderColor).toMatch(/^border-/)
      expect(cat.icon).toBeTypeOf('string')
      expect(cat.dotColor).toMatch(/^#/)
    }
  })

  it('has unique ids', () => {
    const ids = ANNOTATION_CATEGORIES.map((c) => c.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('includes key-moment category', () => {
    const km = ANNOTATION_CATEGORIES.find((c) => c.id === 'key-moment')
    expect(km).toBeDefined()
    expect(km!.label).toBe('Key Moment')
    expect(km!.dotColor).toBe('#e11d48')
  })

  it('includes note as the first/default category', () => {
    expect(ANNOTATION_CATEGORIES[0].id).toBe('note')
  })
})

describe('CATEGORY_MAP', () => {
  it('contains all categories', () => {
    expect(Object.keys(CATEGORY_MAP)).toHaveLength(ANNOTATION_CATEGORIES.length)
  })

  it('maps id to category', () => {
    expect(CATEGORY_MAP['note'].label).toBe('Note')
    expect(CATEGORY_MAP['summary'].label).toBe('Summary')
    expect(CATEGORY_MAP['key-moment'].label).toBe('Key Moment')
  })
})

describe('getCategoryDef', () => {
  it('returns the category for a known id', () => {
    const cat = getCategoryDef('summary')
    expect(cat.label).toBe('Summary')
  })

  it('falls back to note for unknown id', () => {
    const cat = getCategoryDef('nonexistent')
    expect(cat.id).toBe('note')
  })
})
