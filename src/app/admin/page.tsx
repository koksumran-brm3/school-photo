'use client';
import { useEffect, useState, useCallback, useRef } from 'react';
import { useAuth } from '@/lib/auth-context';
import { auth } from '@/lib/firebase-client';
import PhotoGrid from '@/components/PhotoGrid';
import FolderNav from '@/components/FolderNav';
import Drawer from '@/components/Drawer';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import ConfirmModal from '@/components/ui/ConfirmModal';
import FolderPicker from '@/components/FolderPicker';
import { useToast } from '@/components/ui/Toast';
import { ChevronLeftIcon, ChevronRightIcon, PhotoIcon, FolderOpenIcon, CloudIcon, Bars3Icon } from '@heroicons/react/24/outline';

const PAGE_SIZE = 50;

export default function AdminDashboard() {
  const { user, role } = useAuth();
  const { toast } = useToast();
  const [photos, setPhotos] = useState<any[]>([]);
  const [folders, setFolders] = useState<string[]>([]);
  const [selectedFolder, setSelectedFolder] = useState('');
  const [myOnly, setMyOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingPage, setLoadingPage] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [cursorHistory, setCursorHistory] = useState<string[]>([]);
  const mountedRef = useRef(true);

  const [editPhoto, setEditPhoto] = useState<any | null>(null);
  const [editFolder, setEditFolder] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [deleteFolderTarget, setDeleteFolderTarget] = useState<string | null>(null);
  const [deletingFolder, setDeletingFolder] = useState(false);

  const [renameTarget, setRenameTarget] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    fetch('/api/folders').then(r => r.json()).then(d => setFolders(d.data || [])).catch(() => {});
  }, []);

  const fetchPhotos = useCallback(async (cursor?: string) => {
    if (!mountedRef.current) return;
    setLoading(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      const params = new URLSearchParams({ limit: String(PAGE_SIZE) });
      if (selectedFolder) params.set('folder', selectedFolder);
      if (cursor) params.set('cursor', cursor);
      const res = await fetch('/api/photos?' + params.toString(), { headers: { Authorization: `Bearer ${token}` } });
      const d = await res.json();
      if (mountedRef.current) {
        setPhotos((d.data || []).map((p: any) => ({ ...p, thumbnailUrl: `/api/photos/${p.id}/image` })));
        setNextCursor(d.nextCursor);
        setHasMore(d.hasMore);
        setTotalCount(typeof d.totalInFolder === 'number' ? d.totalInFolder : null);
      }
    } catch { /* ignore */ }
    if (mountedRef.current) setLoading(false);
  }, [selectedFolder]);

  useEffect(() => {
    setCursorHistory([]);
    fetchPhotos();
  }, [fetchPhotos]);

  useEffect(() => {
    return () => { mountedRef.current = false; };
  }, []);

  const goNext = useCallback(async () => {
    if (!nextCursor || loadingPage) return;
    setLoadingPage(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      const params = new URLSearchParams({ limit: String(PAGE_SIZE), cursor: nextCursor });
      if (selectedFolder) params.set('folder', selectedFolder);
      const res = await fetch('/api/photos?' + params.toString(), { headers: { Authorization: `Bearer ${token}` } });
      const d = await res.json();
      setCursorHistory(prev => [...prev, nextCursor!]);
      setPhotos((d.data || []).map((p: any) => ({ ...p, thumbnailUrl: `/api/photos/${p.id}/image` })));
      setNextCursor(d.nextCursor);
      setHasMore(d.hasMore);
    } catch { /* ignore */ }
    setLoadingPage(false);
  }, [nextCursor, loadingPage, selectedFolder]);

  const goPrev = useCallback(async () => {
    if (cursorHistory.length === 0 || loadingPage) return;
    setLoadingPage(true);
    const newHistory = [...cursorHistory];
    newHistory.pop();
    setCursorHistory(newHistory);
    try {
      const token = await auth.currentUser?.getIdToken();
      const params = new URLSearchParams({ limit: String(PAGE_SIZE) });
      if (selectedFolder) params.set('folder', selectedFolder);
      if (newHistory.length > 0) params.set('cursor', newHistory[newHistory.length - 1]);
      const res = await fetch('/api/photos?' + params.toString(), { headers: { Authorization: `Bearer ${token}` } });
      const d = await res.json();
      setPhotos((d.data || []).map((p: any) => ({ ...p, thumbnailUrl: `/api/photos/${p.id}/image` })));
      setNextCursor(d.nextCursor);
      setHasMore(d.hasMore);
    } catch { /* ignore */ }
    setLoadingPage(false);
  }, [cursorHistory, loadingPage, selectedFolder]);

  const handleDeleteFolder = async (path: string) => {
    setDeletingFolder(true);
    const token = await auth.currentUser?.getIdToken();
    const res = await fetch(`/api/folders?path=${encodeURIComponent(path)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const d = await res.json();
      toast('success', `ลบโฟลเดอร์ "${path}" สำเร็จ (${d.photosDeleted} รูป, ${d.foldersDeleted} โฟลเดอร์${d.oneDriveDeleted ? `, OneDrive ${d.oneDriveDeleted} ไฟล์` : ''})`);
      setDeleteFolderTarget(null);
      setDeletingFolder(false);
      fetch('/api/folders').then(r => r.json()).then(d => setFolders(d.data || [])).catch(() => {});
      fetchPhotos();
    } else {
      toast('error', 'ลบโฟลเดอร์ไม่สำเร็จ');
      setDeletingFolder(false);
    }
  };

  const handleDelete = async (id: string) => {
    const token = await auth.currentUser?.getIdToken();
    const res = await fetch(`/api/photos/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      toast('success', 'ลบรูปสำเร็จ');
      fetchPhotos();
    } else {
      toast('error', 'ลบรูปไม่สำเร็จ');
    }
  };

  const openRename = (path: string) => {
    setRenameTarget(path);
    setRenameValue(path.split('/').pop() || '');
  };

  const handleRename = async () => {
    if (!renameTarget) return;
    setRenaming(true);
    const token = await auth.currentUser?.getIdToken();
    try {
      const res = await fetch('/api/folders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ oldPath: renameTarget, newName: renameValue }),
      });
      const d = await res.json();
      if (res.ok) {
        toast('success', `เปลี่ยนชื่อโฟลเดอร์เป็น "${d.newPath}" สำเร็จ (${d.photosUpdated} รูป)`);
        setRenameTarget(null);
        fetch('/api/folders').then(r => r.json()).then(d => setFolders(d.data || [])).catch(() => {});
        if (selectedFolder === renameTarget || selectedFolder.startsWith(renameTarget + '/')) {
          setSelectedFolder(d.newPath);
        }
        fetchPhotos();
      } else {
        toast('error', d.error || 'เปลี่ยนชื่อไม่สำเร็จ');
      }
    } catch {
      toast('error', 'เปลี่ยนชื่อไม่สำเร็จ');
    }
    setRenaming(false);
  };

  const openEdit = (photo: any) => {
    setEditPhoto(photo);
    setEditFolder(photo.folder || '');
  };

  const saveEdit = async () => {
    if (!editPhoto) return;
    const token = await auth.currentUser?.getIdToken();
    const res = await fetch(`/api/photos/${editPhoto.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ folder: editFolder }),
    });
    if (res.ok) {
      toast('success', 'แก้ไขรูปสำเร็จ');
      setEditPhoto(null);
      fetchPhotos();
    } else {
      toast('error', 'แก้ไขรูปไม่สำเร็จ');
    }
  };

  const filtered = myOnly ? photos.filter(p => p.uploadedBy === user?.uid) : photos;

  const currentPage = cursorHistory.length + 1;
  const uniqueYears = new Set(folders.map(f => f.split('/')[0]).filter(Boolean));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-800">จัดการรูป</h1>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 text-sm text-slate-600 cursor-pointer">
            <input type="checkbox" checked={myOnly} onChange={(e) => setMyOnly(e.target.checked)} className="rounded border-slate-300 text-primary-600 focus:ring-primary-500" />
            เฉพาะของฉัน
          </label>
          <a href="/admin/upload">
            <Button size="md">+ อัปโหลด</Button>
          </a>
        </div>
      </div>

      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)}>
        <FolderNav selectedFolder={selectedFolder} onSelectFolder={(f) => { setSelectedFolder(f); setDrawerOpen(false); }} onDeleteFolder={(path) => setDeleteFolderTarget(path)} onRenameFolder={(path) => openRename(path)} />
      </Drawer>

      <div className="flex gap-6">
        <div className="hidden lg:block">
          <div className="sticky top-20 h-[calc(100vh-10rem)]">
            <FolderNav selectedFolder={selectedFolder} onSelectFolder={setSelectedFolder} onDeleteFolder={(path) => setDeleteFolderTarget(path)} onRenameFolder={(path) => openRename(path)} />
          </div>
        </div>
        <div className="flex-1 min-w-0 space-y-4">
          <div className="flex items-center gap-2 lg:hidden">
            <button
              onClick={() => setDrawerOpen(true)}
              className="p-1.5 text-slate-500 hover:text-slate-700"
            >
              <Bars3Icon className="w-5 h-5" />
            </button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <div className="card p-4 flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary-50 text-primary-600"><PhotoIcon className="w-5 h-5" /></div>
              <div><p className="text-xs text-slate-500">{selectedFolder ? 'รูปทั้งหมดในโฟลเดอร์นี้' : 'รูปทั้งหมด'}</p><p className="text-lg font-semibold text-slate-800">{totalCount ?? photos.length}</p></div>
            </div>
            <div className="card p-4 flex items-center gap-3">
              <div className="p-2 rounded-lg bg-amber-50 text-amber-600"><FolderOpenIcon className="w-5 h-5" /></div>
              <div><p className="text-xs text-slate-500">ปี</p><p className="text-lg font-semibold text-slate-800">{uniqueYears.size}</p></div>
            </div>
            <div className="card p-4 flex items-center gap-3">
              <div className="p-2 rounded-lg bg-sky-50 text-sky-600"><CloudIcon className="w-5 h-5" /></div>
              <div><p className="text-xs text-slate-500">OneDrive</p><p className="text-lg font-semibold text-slate-800">{role === 'super_admin' ? 'เชื่อมต่อ' : '-'}</p></div>
            </div>
          </div>

          <PhotoGrid
            photos={filtered}
            loading={loading}
            showActions
            currentUserId={user?.uid}
            isSuperAdmin={role === 'super_admin'}
            onEdit={openEdit}
            onDelete={(id) => setDeleteTarget(id)}
          />

          {!loading && !loadingPage && photos.length > 0 && (
            <div className="flex items-center justify-center gap-4 mt-4">
              <button
                onClick={goPrev}
                disabled={cursorHistory.length === 0}
                className="flex items-center gap-1 px-4 py-2 text-sm font-medium text-slate-700 bg-white border rounded-lg hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronLeftIcon className="w-4 h-4" />
                ก่อนหน้า
              </button>
              <span className="text-sm text-slate-500">หน้า {currentPage}</span>
              <button
                onClick={goNext}
                disabled={!hasMore}
                className="flex items-center gap-1 px-4 py-2 text-sm font-medium text-slate-700 bg-white border rounded-lg hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                ถัดไป
                <ChevronRightIcon className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      <Modal open={!!editPhoto} onClose={() => setEditPhoto(null)} title="แก้ไขรูป">
        {editPhoto && (
          <div className="space-y-4">
            <img src={`/api/photos/${editPhoto.id}/image`} alt="" className="w-full h-40 object-cover rounded-lg" />
            <p className="text-sm text-slate-500">{editPhoto.fileName}</p>
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">โฟลเดอร์</label>
              <FolderPicker folders={folders} selected={editFolder} onSelect={setEditFolder} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setEditPhoto(null)}>ยกเลิก</Button>
              <Button onClick={saveEdit}>บันทึก</Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => { if (deleteTarget) handleDelete(deleteTarget); }}
        title="ลบรูป"
        message="แน่ใจหรือว่าต้องการลบรูปนี้? การกระทำนี้ไม่สามารถย้อนกลับได้"
        confirmLabel="ลบ"
        variant="danger"
      />

      <ConfirmModal
        open={!!deleteFolderTarget}
        onClose={() => { if (!deletingFolder) setDeleteFolderTarget(null); }}
        onConfirm={() => { if (deleteFolderTarget) handleDeleteFolder(deleteFolderTarget); }}
        title={`ลบโฟลเดอร์${deleteFolderTarget ? ` "${deleteFolderTarget}"` : ''}`}
        message={deletingFolder ? 'กำลังลบไฟล์จาก OneDrive และ Firestore...' : 'การลบโฟลเดอร์จะลบรูปทั้งหมดในโฟลเดอร์นี้และโฟลเดอร์ย่อยด้วย แน่ใจหรือไม่?'}
        confirmLabel={deletingFolder ? 'กำลังลบ...' : 'ลบโฟลเดอร์และรูปทั้งหมด'}
        confirmDisabled={deletingFolder}
        variant="danger"
      />

      <Modal
        open={!!renameTarget}
        onClose={() => { if (!renaming) setRenameTarget(null); }}
        title={`เปลี่ยนชื่อโฟลเดอร์${renameTarget ? ` "${renameTarget}"` : ''}`}
      >
        <div className="space-y-4">
          <div>
            <label className="text-xs font-medium text-slate-600 block mb-1">ชื่อโฟลเดอร์ใหม่</label>
            <input
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              placeholder="ชื่อโฟลเดอร์"
              autoFocus
            />
            <p className="text-xs text-slate-400 mt-1">เปลี่ยนได้เฉพาะชื่อสุดท้าย รูปทั้งหมดในโฟลเดอร์และโฟลเดอร์ย่อยจะอัปเดตตามไป</p>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setRenameTarget(null)} disabled={renaming}>ยกเลิก</Button>
            <Button onClick={handleRename} disabled={renaming || !renameValue.trim()}>{renaming ? 'กำลังบันทึก...' : 'บันทึก'}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
