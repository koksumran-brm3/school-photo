# หน้า Upload — ปรับ UI โฟลเดอร์ Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** เปลี่ยน UI เลือกโฟลเดอร์ในหน้า upload จาก Dropdown เป็น Tree Sidebar + ปุ่มสร้างโฟลเดอร์แยก "＋ปี" และ "＋กิจกรรม"

**Architecture:** FolderNav component เดิมที่ใช้ใน /admin ถูกขยายให้รับ props `folders` (optional) และ `onCreateFolder` ส่วน upload page layout เปลี่ยนเป็น flex (sidebar + main) โดยมี bottom bar sticky สำหรับปุ่มอัปโหลดและแสดง folder ที่เลือก

**Tech Stack:** Next.js 14 (App Router), Tailwind CSS, Firebase Auth/Firestore

---

### Task 1: เพิ่ม props folders + onCreateFolder ใน FolderNav.tsx

**Files:**
- Modify: `src/components/FolderNav.tsx`

- [ ] **Step 1: เพิ่ม props ใน interface**

เปลี่ยน:
```tsx
interface FolderNavProps {
  selectedFolder: string;
  onSelectFolder: (folder: string) => void;
  onSyncFolder?: (folder: string) => void;
  onDeleteFolder?: (folder: string) => void;
  onRenameFolder?: (folder: string) => void;
}
```
เป็น:
```tsx
interface FolderNavProps {
  selectedFolder: string;
  onSelectFolder: (folder: string) => void;
  onSyncFolder?: (folder: string) => void;
  onDeleteFolder?: (folder: string) => void;
  onRenameFolder?: (folder: string) => void;
  folders?: string[];
  onCreateFolder?: (path: string) => void;
}
```

- [ ] **Step 2: เปลี่ยน destructuring props**

เปลี่ยน:
```tsx
export default function FolderNav({ selectedFolder, onSelectFolder, onSyncFolder, onDeleteFolder, onRenameFolder }: FolderNavProps) {
  const [folders, setFolders] = useState<string[]>([]);
```
เป็น:
```tsx
export default function FolderNav({ selectedFolder, onSelectFolder, onSyncFolder, onDeleteFolder, onRenameFolder, folders: foldersProp, onCreateFolder }: FolderNavProps) {
  const [localFolders, setLocalFolders] = useState<string[]>([]);
  const folders = foldersProp !== undefined ? foldersProp : localFolders;
```

- [ ] **Step 3: ปรับ useEffect ให้ fetch เฉพาะเมื่อไม่มี foldersProp**

เปลี่ยน:
```tsx
  useEffect(() => {
    fetch('/api/folders')
      .then(r => r.json())
      .then(d => setFolders(d.data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);
```
เป็น:
```tsx
  useEffect(() => {
    if (foldersProp !== undefined) {
      setLoading(false);
      return;
    }
    fetch('/api/folders')
      .then(r => r.json())
      .then(d => setLocalFolders(d.data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [foldersProp]);
```

- [ ] **Step 4: เพิ่ม state และ UI สำหรับสร้างปี + กิจกรรม**

เพิ่ม state ก่อน return:
```tsx
  const [creatingYear, setCreatingYear] = useState(false);
  const [creatingActivity, setCreatingActivity] = useState(false);
  const [yearInput, setYearInput] = useState('');
  const [activityYear, setActivityYear] = useState('');
  const [activityName, setActivityName] = useState('');
```

เพิ่ม JSX ในส่วน header ของ sidebar (ใต้ `📁 โฟลเดอร์` header และเหนือ "ทั้งหมด"):

```tsx
          {onCreateFolder && (
            <div className="px-3 py-2 border-b space-y-1.5">
              <div className="flex gap-1">
                <button
                  onClick={() => { setCreatingYear(!creatingYear); setCreatingActivity(false); setYearInput(''); }}
                  className={`flex-1 text-xs py-1 rounded font-medium transition-colors ${creatingYear ? 'bg-primary-100 text-primary-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                >
                  ＋ ปี
                </button>
                <button
                  onClick={() => { setCreatingActivity(!creatingActivity); setCreatingYear(false); setActivityYear(''); setActivityName(''); }}
                  className={`flex-1 text-xs py-1 rounded font-medium transition-colors ${creatingActivity ? 'bg-primary-100 text-primary-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                >
                  ＋ กิจกรรม
                </button>
              </div>
              {creatingYear && (
                <input
                  type="text"
                  value={yearInput}
                  onChange={e => setYearInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      const v = yearInput.trim();
                      if (v) onCreateFolder(v);
                      setCreatingYear(false);
                      setYearInput('');
                    }
                    if (e.key === 'Escape') {
                      setCreatingYear(false);
                      setYearInput('');
                    }
                  }}
                  placeholder="กรอกปี เช่น 2568"
                  className="w-full px-2 py-1 text-xs border rounded focus:outline-none focus:ring-1 focus:ring-primary-500"
                  autoFocus
                />
              )}
              {creatingActivity && (
                <div className="space-y-1">
                  <select
                    value={activityYear}
                    onChange={e => setActivityYear(e.target.value)}
                    className="w-full px-2 py-1 text-xs border rounded focus:outline-none focus:ring-1 focus:ring-primary-500"
                  >
                    <option value="">เลือกปี</option>
                    {years.map(y => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                  {activityYear && (
                    <input
                      type="text"
                      value={activityName}
                      onChange={e => setActivityName(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          const v = activityName.trim();
                          if (v) onCreateFolder(`${activityYear}/${v}`);
                          setCreatingActivity(false);
                          setActivityYear('');
                          setActivityName('');
                        }
                        if (e.key === 'Escape') {
                          setCreatingActivity(false);
                          setActivityYear('');
                          setActivityName('');
                        }
                      }}
                      placeholder="ชื่อกิจกรรม เช่น ทัศนศึกษา"
                      className="w-full px-2 py-1 text-xs border rounded focus:outline-none focus:ring-1 focus:ring-primary-500"
                      autoFocus
                    />
                  )}
                </div>
              )}
            </div>
          )}
```

วาง JSX นี้ระหว่าง `<div className="p-3 border-b bg-white">` block และ `<div className="py-2">` block

- [ ] **Step 5: Commit**

```bash
git add src/components/FolderNav.tsx
git commit -m "feat: add folders prop and onCreateFolder UI to FolderNav"
```

---

### Task 2: ปรับ layout upload page ใช้ FolderNav + flex sidebar

**Files:**
- Modify: `src/app/admin/upload/page.tsx`

- [ ] **Step 1: เปลี่ยน import — ลบ FolderPicker, เพิ่ม FolderNav**

เปลี่ยน:
```tsx
import FolderPicker from '@/components/FolderPicker';
```
เป็น:
```tsx
import FolderNav from '@/components/FolderNav';
```

- [ ] **Step 2: เปลี่ยน layout container**

เปลี่ยน:
```tsx
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <UploadZone onFilesSelected={(entries) => setFiles(prev => [...prev, ...entries])} />
        </div>
        <div className="card p-5 space-y-4 h-fit">
          <div>
            <label className="text-xs font-medium text-slate-600 block mb-1">โฟลเดอร์</label>
            <FolderPicker folders={folders} selected={folder} onSelect={setFolder} />
          </div>
          {files.filter(f => f.status === 'pending').length > 0 && (
            <Button
              onClick={handleUploadAll}
              disabled={uploading}
              className="w-full"
              size="lg"
            >
              {uploading ? 'กำลังอัปโหลด...' : syncing ? (syncProgress ? `กำลังซิงค์... ${syncProgress.done}/${syncProgress.total}` : 'กำลังซิงค์...') : `⬆️ อัปโหลด (${files.filter(f => f.status === 'pending').length} รูป)`}
            </Button>
          )}
        </div>
      </div>
```
เป็น:
```tsx
      <div className="flex gap-6">
        <div className="hidden lg:block w-64 flex-shrink-0">
          <div className="sticky top-20 h-[calc(100vh-10rem)]">
            <FolderNav
              selectedFolder={folder}
              onSelectFolder={setFolder}
              folders={folders}
              onCreateFolder={handleCreateFolder}
            />
          </div>
        </div>
        <div className="flex-1 min-w-0 space-y-4">
          <UploadZone onFilesSelected={(entries) => setFiles(prev => [...prev, ...entries])} />
        </div>
      </div>
```

- [ ] **Step 3: เพิ่ม handleCreateFolder และลบ useEffect auto-create**

เปลี่ยน useEffect ที่ auto-create folder (ลบทิ้ง):
```tsx
  useEffect(() => {
    if (folder && !folders.includes(folder)) {
      fetch('/api/folders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: folder }) })
        .then(() => setFolders(prev => [...prev, folder]))
        .catch(() => {});
    }
  }, [folder, folders]);
```

เพิ่มฟังก์ชัน handleCreateFolder ก่อน return (หลัง retryFile):
```tsx
  const handleCreateFolder = async (path: string) => {
    if (folders.includes(path)) {
      toast('error', 'โฟลเดอร์นี้มีอยู่แล้ว');
      return;
    }
    const token = await auth.currentUser?.getIdToken();
    const res = await fetch('/api/folders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ path }),
    });
    if (res.ok) {
      setFolder(path);
      setFolders(prev => [...prev, path]);
      toast('success', `สร้างโฟลเดอร์ "${path}" สำเร็จ`);
    } else {
      toast('error', 'สร้างโฟลเดอร์ไม่สำเร็จ');
    }
  };
```

- [ ] **Step 4: เพิ่ม bottom bar sticky**

เพิ่ม JSX ก่อนปิด `</div>` สุดท้าย (ก่อน `});`):
```tsx
      {/* Bottom bar */}
      {files.filter(f => f.status === 'pending').length > 0 && (
        <div className="sticky bottom-0 z-10 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3 bg-white/95 backdrop-blur border-t flex items-center justify-between">
          <div className="text-sm text-slate-600">
            {folder ? (
              <span>📂 <span className="font-medium">{folder}</span></span>
            ) : (
              <span className="text-slate-400">ยังไม่ได้เลือกโฟลเดอร์</span>
            )}
          </div>
          <Button
            onClick={handleUploadAll}
            disabled={uploading || !folder}
            size="lg"
          >
            {uploading ? 'กำลังอัปโหลด...' : syncing ? (syncProgress ? `กำลังซิงค์... ${syncProgress.done}/${syncProgress.total}` : 'กำลังซิงค์...') : `⬆️ อัปโหลด (${files.filter(f => f.status === 'pending').length} รูป)`}
          </Button>
        </div>
      )}
```

- [ ] **Step 5: ปรับการแสดง "all done" message**

เปลี่ยน padding:
```tsx
        <div className="text-center py-4">
```
เป็น (margin bottom เพื่อไม่ให้ชน bottom bar):
```tsx
        <div className="text-center py-4 mb-16">
```

- [ ] **Step 6: Commit**

```bash
git add src/app/admin/upload/page.tsx
git commit -m "feat: replace FolderPicker with FolderNav sidebar in upload page"
```

---

### Task 3: ลบ FolderPicker.tsx

**Files:**
- Delete: `src/components/FolderPicker.tsx`

- [ ] **Step 1: ลบไฟล์**

```bash
git rm src/components/FolderPicker.tsx
```

- [ ] **Step 2: Commit**

```bash
git commit -m "chore: remove unused FolderPicker component"
```

---

### Task 4: Build และ Deploy

- [ ] **Step 1: Build**

Run: `npm run build`
Expected: Compiled successfully, all routes generated

- [ ] **Step 2: Deploy**

Run: `npx firebase deploy --only functions,hosting`
Expected: Deploy complete

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "feat: upload page folder UI with tree sidebar and create buttons"
```
