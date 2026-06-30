feat: improve key-moments extraction with adaptive windows, cleaner titles, and inline editing

## Changes

### Core extraction improvements (`src/lib/key-moments.ts`)
- **Adaptive window sizes**: semantic extraction now uses 20s/25s/30s windows based on video length (short/medium/long). Keyword extraction similarly uses 30s/45s/60s.
- **Adaptive max moments**: number of boundary moments scales with video duration (4 for short, 6 for medium, 8 for long videos).
- **`cleanTitle()` function**: strips transition phrases (e.g., "let's talk about", "moving on") from auto-generated titles for cleaner, more readable output.
- **`buildWindows()` utility**: extracted shared window-building logic used by both extraction methods, eliminating duplication.

### Better API feedback (`src/app/api/videos/[id]/key-moments/route.ts`)
- Response now includes a `source` field indicating which extraction method was used (`chapters`, `semantic`, or `keyword`).

### Improved UX (`src/components/KeyMomentsPanel.tsx`)
- **Inline title editing**: each moment shows an edit icon on hover. Click to edit the title inline before applying as an annotation. Press Enter to save, Escape to cancel.

### Expanded test coverage
- Added 6 new tests for `semanticExtractFromTranscript`: boundary detection, centroid selection, error handling (empty transcript, fetch failures, malformed data, insufficient words).
- Added 1 new route test for the semantic extraction fallback path.
- All 84 tests pass, build compiles cleanly.