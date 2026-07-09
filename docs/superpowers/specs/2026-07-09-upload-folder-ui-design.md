# หน้า Upload — ออกแบบ UI โฟลเดอร์ใหม่

## Layout

```
┌──────────────────────────────────────────────────┐
│  ← จัดการรูป  │  อัปโหลดรูป                        │
├───────────────┬──────────────────────────────────┤
│  📁 โฟลเดอร์   │  UploadZone                       │
│  ───────────  │  (ลากรูปมาวาง หรือคลิกเลือก)     │
│  ＋ปี  ＋กิจกรรม│                                   │
│               │                                   │
│  ทั้งหมด       │                                   │
│  ├ 2566        │                                   │
│  │ ├ กีฬาสี    │                                   │
│  │ └ ลูกเสือ   │                                   │
│  ├ 2567        │                                   │
│  │ ├ กิจกรรม   │                                   │
│  │ └ กีฬาสี    │                                   │
│  └ 2568        │                                   │
│               ├──────────────────────────────────┤
│               │  UploadProgress                   │
│               │  (แถบสถานะแต่ละไฟล์)              │
├───────────────┴──────────────────────────────────┤
│  📂 2567/กีฬาสี  │  ⬆️ อัปโหลด (X รูป)           │
│  (bar ล่าง sticky)│                                │
└──────────────────────────────────────────────────┘
```

## Component ที่ต้องปรับ

### 1. FolderNav.tsx

**Props เพิ่ม:**
- `folders?: string[]` — ถ้าไม่ส่งมา ให้ fetch `/api/folders` เองเหมือนเดิม
- `onCreateFolder?: (path: string) => void` — parent จะเป็นคนเรียก `POST /api/folders`

**UI เพิ่ม:**
- เมื่อมี `onCreateFolder`: แสดงปุ่ม "＋ ปี" และ "＋ กิจกรรม" ที่หัว sidebar (เหนือ "ทั้งหมด")
- เมื่อคลิกสร้าง → Parent ได้รับ callback พร้อม path → Parent สร้างใน Firestore → refresh tree → select folder นั้น

#### วิธีสร้างโฟลเดอร์

**"＋ ปี"**
- กด → มี input text โผล่
- placeholder: `กรอกปี เช่น 2568`
- Enter → callback `onCreateFolder("2568")`
- ถ้า folder ซ้ำ → toast แจ้ง ไม่สร้าง

**"＋ กิจกรรม"**
- กด → แสดง 2 ขั้นตอน:
  1. dropdown เลือกปีที่มีอยู่ (จาก `folders`)
  2. input ชื่อกิจกรรม → placeholder `ชื่อกิจกรรม เช่น ทัศนศึกษา`
- Enter → callback `onCreateFolder("ปี/ชื่อกิจกรรม")`
- ถ้ายังไม่มีปีใน dropdown → toast "กรุณาสร้างปีก่อน"
- ถ้าสำเร็จ → select folder นั้นใน tree

### 2. admin/upload/page.tsx

**Layout ใหม่:**
- `grid-cols-3` → เปลี่ยนเป็น `flex`:
  - ซ้าย: `FolderNav` sidebar (w-64, sticky)
  - ขวา: `UploadZone` + `UploadProgress`
  - ล่าง: bottom bar sticky แสดง `📂 โฟลเดอร์ที่เลือก` + ปุ่ม "⬆️ อัปโหลด"

**State เพิ่ม:**
- `creatingYear: boolean` — ควบคุมเปิด/ปิด input ปี
- `creatingActivity: boolean` — ควบคุมเปิด/ปิด input ปี dropdown + ชื่อกิจกรรม

**handleCreateFolder(path):**
1. ตรวจว่า `folders` มี path นี้แล้ว → ถ้ามี toast("โฟลเดอร์นี้มีอยู่แล้ว")
2. `POST /api/folders { path }` → ถ้าสำเร็จ `setFolder(path)` + refresh `folders`
3. ปิด `creatingYear` หรือ `creatingActivity`

**ลบออก:**
- `FolderPicker` component (ทั้ง import และ usage)
- useEffect ที่ auto-create folder (ย้ายไป handleCreateFolder แทน)
- sidebar card ที่มี `<select>` + ปุ่มอัปโหลด

## Data Flow

1. กด "＋ ปี" → input ปี → Enter → `POST /api/folders { path: "2568" }` → Firestore → refresh tree → select `2568`
2. กด "＋ กิจกรรม" → เลือกปี → input ชื่อ → Enter → `POST /api/folders { path: "2568/กิจกรรม" }` → Firestore → refresh tree → select
3. คลิก folder ใน tree → `setFolder(path)` → folder state อัปเดต
4. กดอัปโหลด → ใช้ `folder` state ส่งไป `uploadOne()` → รูปไปที่ OneDrive/Firestore ตาม path นั้น

## ไฟล์ที่เกี่ยวข้อง

| ไฟล์ | สิ่งที่ต้องทำ |
|---|---|
| `src/components/FolderNav.tsx` | เพิ่ม props `folders`, `onCreateFolder` + UI สร้างโฟลเดอร์ |
| `src/app/admin/upload/page.tsx` | ใช้ FolderNav แทน FolderPicker, layout ใหม่, handleCreateFolder |
| `src/components/FolderPicker.tsx` | **คงไว้** — ยังใช้ใน admin edit modal |
