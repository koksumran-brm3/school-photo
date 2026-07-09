# Remove Tags + Folder Tree Navigation + OneDrive Upload

> **For agentic workers:** Inline execution approach — sequential implementation in session.

**Goal:** Remove tag system, add cascading folder tree sidebar navigation, change upload to go through OneDrive.

**Architecture:** Strip tags from Firestore schema, API, and all UI. New FolderNav component provides sidebar folder tree (year → subfolder). Upload endpoint sends files to OneDrive then auto-triggers sync.

**Tech Stack:** Next.js 14 App Router, Firebase Firestore, Microsoft Graph API, NDJSON streaming

---

### Task 1: Remove tags from type definitions and API routes

**Files:**
- Modify: `src/types/index.ts`
- Modify: `src/app/api/photos/route.ts`
- Modify: `src/app/api/photos/[id]/route.ts`
- Modify: `src/app/api/photos/sync/route.ts`
- Delete: `src/app/api/tags/route.ts`

- [ ] **Remove Tag interface and tags from Photo in types/index.ts**

Remove `Tag` interface entirely. Remove `tags: string[]` from `Photo` interface.

- [ ] **Remove tag param from GET /api/photos**

Remove the `?tag=` query parameter handling — delete lines that check `searchParams.get('tag')` and add `where('tags', 'array-contains', tag)`.

- [ ] **Remove tags from POST /api/photos**

Remove `tags` from the request body parsing and from the Firestore document creation.

- [ ] **Remove tags from PATCH /api/photos/[id]**

Remove `tags` from the request body parsing and `if (body.tags)` update block.

- [ ] **Remove `tags: []` from sync route**

Remove the `tags: []` line from the photo document creation in `sync/route.ts`.

- [ ] **Delete `src/app/api/tags/route.ts`**

Delete the entire file.

### Task 2: Remove tags from UI components

**Files:**
- Modify: `src/components/SearchBar.tsx`
- Modify: `src/components/Lightbox.tsx`
- Modify: `src/components/PhotoGrid.tsx`
- Delete: `src/components/TagInput.tsx`

- [ ] **Remove tag chips from SearchBar.tsx**

Remove `tags` prop, tag fetch `useEffect`, tag toggle buttons (the amber `🏷️` chips), and the `selectedTag`/`setSelectedTag` state/props.

- [ ] **Remove tag badges from Lightbox.tsx**

Remove the gray tag pill badges section (conditionally rendered `photo.tags?.length > 0`).

- [ ] **Remove tags from PhotoGrid.tsx internal interface**

Remove `tags: string[]` from the `Photo` interface definition inside `PhotoGrid`.

- [ ] **Delete `src/components/TagInput.tsx`**

Delete the entire file.

### Task 3: Remove tags from pages

**Files:**
- Modify: `src/app/page.tsx`
- Modify: `src/app/admin/page.tsx`

- [ ] **Remove tag code from home page page.tsx**

Remove `fetch('/api/tags')`, `tags` state, `selectedTag` state, client-side tag filter logic.

- [ ] **Remove tag code from admin page admin/page.tsx**

Remove `fetch('/api/tags')`, tag state, TagInput from edit modal, tag save in PATCH call.

### Task 4: Update upload page for OneDrive upload

**Files:**
- Modify: `src/app/admin/upload/page.tsx`

- [ ] **Rewrite upload page for OneDrive flow**

Remove TagInput. Keep FolderPicker for target folder selection. Change upload to POST to `/api/onedrive/upload?folder=X`. Parse NDJSON stream to show per-file upload progress. On `upload_done` with `uploaded > 0`, auto-trigger sync (`/api/photos/sync?folder=X`) and show sync progress.

### Task 5: Create OneDrive upload API endpoint

**Files:**
- Create: `src/app/api/onedrive/upload/route.ts`

- [ ] **Create POST /api/onedrive/upload route**

Accepts multipart form with `files` field + `folder` query param. Verifies admin auth. For each file: uploads to OneDrive via `PUT /me/drive/root:/SchoolPhotos/{folder}/{filename}:/content` with Microsoft Graph API. Streams NDJSON events (`upload_start`, `upload_ok`, `upload_error`, `upload_done` returning `{uploaded, failed, folder}`).

### Task 6: Create FolderNav component

**Files:**
- Create: `src/components/FolderNav.tsx`

- [ ] **Create FolderNav sidebar component**

Props: `selectedFolder`, `onSelectFolder`, `onSyncFolder`. Fetches folder tree from `GET /api/folders`. Renders cascading tree: year → subfolders. Click year expands/collapses. Click folder selects it (calls `onSelectFolder`). Selected folder highlighted with blue bg.

### Task 7: Integrate FolderNav into pages

**Files:**
- Modify: `src/app/page.tsx`
- Modify: `src/app/admin/page.tsx`

- [ ] **Add FolderNav to home page layout**

Layout: FolderNav sidebar (left, w-64) + content area (right) with PhotoGrid. FolderNav `onSelectFolder` sets `folder` state → passed to API as `?folder=`.

- [ ] **Add FolderNav to admin page layout**

Same sidebar layout. FolderNav `onSelectFolder` sets `folder` state → passed to API as `?folder=`. Add sync button per folder.

### Task 8: Update firestore rules

**Files:**
- Modify: `firestore.rules`

- [ ] **Remove tags collection rules**

Remove the `match /tags/{tagId}` block from firestore.rules.
