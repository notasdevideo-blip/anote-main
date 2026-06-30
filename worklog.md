# Key-Moments Extraction Improvements

## Issues Found

### `semanticExtractFromTranscript`
1. Title quality: just takes first 12 words of a window - often includes filler words
2. Window size (25s) is fixed, not adaptive to video length
3. No title deduplication for similar adjacent moments
4. Max 7 moments may be too few for long videos

### `keywordExtractFromTranscript`
1. Title quality: first 10 words of window - includes "transition phrase" words like "let's talk about" in the title
2. Fallback segment titles use raw transcript text - ugly
3. Fixed 45s window too large for short videos

### Route
- Error message only mentions YouTube chapters, not transcript-based extraction

### KeyMomentsPanel UX
- No inline editing of titles before applying
- No per-moment selection (apply all or individual only)
- No progress detail during extraction (which method is running)
- Error message generic, doesn't explain what was tried