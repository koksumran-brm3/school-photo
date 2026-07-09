# Replace Tags with Folder Tree + OneDrive Upload

## Overview

Remove the tag system entirely, add cascading folder tree sidebar for photo navigation, and make uploads go through OneDrive (then sync) instead of direct Firestore.

## What Changes

### Firestore
- Delete `tags` collection
- Remove `tags: string[]` field from `photos` documents

### API Routes

| Route | Action |
|-------|--------|
| `GET /api/tags` | **DELETE** (entire file) |
| `GET /api/photos` | Remove `?tag=` query param |
| `POST /api/photos` | Remove `tags` from body |
| `PATCH /api/photos/[id]` | Remove `tags` from body |
| `POST /api/onedrive/upload` | **NEW** — upload files to OneDrive, then auto-sync |

### Components

| Component | Action |
|-----------|--------|
| `TagInput.tsx` | **DELETE** entire file |
| `FolderNav.tsx` | **NEW** — sidebar cascading folder tree |
| `SearchBar.tsx` | Remove tag chips, keep year buttons + folder chips |
| `Lightbox.tsx` | Remove tag badge display |
| `PhotoGrid.tsx` | Remove `tags` from internal type |
| `page.tsx` (home) | Remove tag fetch + client-side tag filter |
| `admin/page.tsx` | Remove TagInput from edit modal, remove tag fetch |
| `admin/upload/page.tsx` | Remove TagInput, change to upload via OneDrive |

### Upload Flow (New)

1. Admin selects files + target folder (using existing FolderPicker)
2. `POST /api/onedrive/upload?folder=2568/กิจกรรม` receives multipart files
3. Server uploads each file to OneDrive via `PUT /me/drive/root:/SchoolPhotos/{folder}/{filename}:/content`
4. After all uploads complete, auto-trigger sync for that folder
5. Returns NDJSON stream showing upload + sync progress

### FolderNav (New Component)

Left sidebar (`~250px`) showing cascading folder tree:

- Groups folders by year (root level)
- Click year → expand to show subfolders
- Click subfolder → filter view to that folder
- Currently selected folder highlighted
- Gets folder list from existing `GET /api/folders`
- State: `selectedFolder` passed up to parent page component
- On page.tsx: passes `?folder=` to API; on admin/page.tsx: same

### Side Effects

- Home page no longer has tag filter (folder-only filtering)
- No more tags on photo detail views
- Upload flow now requires OneDrive (upload + sync = 2 steps combined into 1)
- Admin edit modal simplified (folder only, no tags)
