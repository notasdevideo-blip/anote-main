---
Task ID: 1
Agent: main
Task: Add independent clips feature to video annotation app

Work Log:
- Explored full codebase: Prisma schema, all components, API routes, store
- Added `Clip` model to Prisma schema with token, title, content, startTime, endTime, videoId, annotationId, userId
- Added reverse relations on User, Video, and Annotation models
- Ran `prisma db push` to sync database
- Created `POST /api/clips` API route with access control (owner/shared/workspace verification)
- Created `GET /api/clips/[token]` API route for public clip access
- Created `/clip/[token]` page with: auto-play on load, segment enforcement (pause at end, snap back on out-of-bounds), progress bar, replay button, copy link, source video info, creator attribution
- Updated `AnnotationItem` component: added `videoId` and `onClipCreated` props, added Film/Link2 icons for clip creation, shows clip button for both edit and read-only modes (any annotation with endTime), creates clip via API, copies link on subsequent clicks with "Link copied!" tooltip
- Updated `AnnotateView` to pass `videoId` to `AnnotationItem`
- Updated share page (`/share/[token]`) to pass `videoId` to `AnnotationItem`
- Build verified clean with no errors

Stage Summary:
- Full independent clips feature implemented end-to-end
- Clips are created from annotations that have start+end times
- Each clip gets a unique shareable URL (`/clip/[token]`)
- Clip page auto-plays the segment with strict boundary enforcement
- Clip button appears on hover for any annotation with an end time
- Works in both main annotate view and shared video page
- Key files: prisma/schema.prisma, src/app/api/clips/route.ts, src/app/api/clips/[token]/route.ts, src/app/clip/[token]/page.tsx, src/components/AnnotationItem.tsx