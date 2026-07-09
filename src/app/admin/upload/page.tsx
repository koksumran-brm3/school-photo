'use client';
import { useState, useEffect } from 'react';
import { auth } from '@/lib/firebase-client';
import UploadZone from '@/components/UploadZone';
import UploadProgress from '@/components/UploadProgress';
import FolderNav from '@/components/FolderNav';
import Button from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { ArrowLeftIcon } from '@heroicons/react/24/outline';
import Link from 'next/link';

interface FileEntry {
  file: File;
  path: string;
  progress: number;
  status: 'pending' | 'uploading' | 'done' | 'error';
  error?: string;
}

export default function UploadPage() {
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [folder, setFolder] = useState('');
  const [folders, setFolders] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState<{ done: number; total: number } | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    fetch('/api/folders').then(r => r.json()).then(d => setFolders(d.data || [])).catch(() => {});
  }, []);

  const CHUNK_SIZE = 4 * 1024 * 1024;
  const MAX_CONCURRENT = 4;
  const MAX_RETRIES = 3;

  let cachedToken = '';

  const ensureToken = async (force = false) => {
    if (force || !cachedToken) {
      cachedToken = (await auth.currentUser?.getIdToken(force)) || '';
    }
    return cachedToken;
  };

  async function apiFetch(url: string, options: RequestInit = {}): Promise<Response> {
    const headers = { ...options.headers, Authorization: `Bearer ${cachedToken}` };
    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      if (attempt > 0) await new Promise(r => setTimeout(r, 1000 * attempt));
      try {
        const res = await fetch(url, { ...options, headers });
        if (res.status === 401 && attempt < MAX_RETRIES - 1) {
          await ensureToken(true);
          headers.Authorization = `Bearer ${cachedToken}`;
          continue;
        }
        return res;
      } catch {
        if (attempt >= MAX_RETRIES - 1) throw new Error('API fetch error');
      }
    }
    throw new Error('API fetch failed');
  }

  async function uploadChunked(uploadUrl: string, file: File, onProgress: (pct: number) => void): Promise<string> {
    const totalSize = file.size;
    let start = 0;
    while (start < totalSize) {
      const end = Math.min(start + CHUNK_SIZE, totalSize);
      const contentRange = `bytes ${start}-${end - 1}/${totalSize}`;
      onProgress(Math.round((start / totalSize) * 90) + 10);

      let lastErr: Error | null = null;
      for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
        if (attempt > 0) await new Promise(r => setTimeout(r, 1000 * attempt));
        try {
          const chunk = file.slice(start, end);
          const res = await fetch(uploadUrl, {
            method: 'PUT',
            headers: { 'Content-Length': String(chunk.size), 'Content-Range': contentRange },
            body: chunk,
          });
          const result = await res.json();
          if (result.id) return result.id;
          if (res.ok) { start = end; lastErr = null; break; }
          lastErr = new Error(result.error?.message || `Upload failed at byte ${start}`);
        } catch (e: unknown) {
          lastErr = e as Error;
        }
      }
      if (lastErr) throw lastErr;
    }
    throw new Error('Upload did not complete');
  }

  const uploadOne = async (file: File, updateOne: (p: Partial<FileEntry>) => void, folderPath: string) => {
    updateOne({ status: 'uploading', progress: 10 });
    const initParams = new URLSearchParams({ filename: file.name });
    if (folderPath) initParams.set('folder', folderPath);

    let uploadUrl: string | null = null;
    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      if (attempt > 0) await new Promise(r => setTimeout(r, 1000 * attempt));
      try {
        const initRes = await apiFetch(`/api/onedrive/init-upload?${initParams.toString()}`);
        if (initRes.ok) {
          const data = await initRes.json();
          uploadUrl = data.uploadUrl;
          break;
        }
        const err = await initRes.json();
        if (attempt >= MAX_RETRIES - 1) {
          updateOne({ status: 'error', error: err.error || 'Init upload failed' });
          return;
        }
      } catch {
        if (attempt >= MAX_RETRIES - 1) { updateOne({ status: 'error', error: 'Init upload error' }); return; }
      }
    }
    if (!uploadUrl) { updateOne({ status: 'error', error: 'Init upload failed' }); return; }
    updateOne({ progress: 20 });

    const oneDriveItemId = await uploadChunked(uploadUrl, file, (pct) => updateOne({ progress: Math.round(pct * 0.7 + 20) }));

    const createParams = new URLSearchParams({
      filename: file.name, oneDriveItemId, fileSize: String(file.size),
      mimeType: file.type || 'image/jpeg',
    });
    if (folderPath) createParams.set('folder', folderPath);

    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      if (attempt > 0) await new Promise(r => setTimeout(r, 1000 * attempt));
      try {
        const createRes = await apiFetch(`/api/photos/create?${createParams.toString()}`);
        if (createRes.ok) {
          updateOne({ progress: 100, status: 'done' });
          return;
        }
        const err = await createRes.json();
        if (attempt >= MAX_RETRIES - 1) {
          updateOne({ status: 'error', error: err.error || 'Create record failed' });
          return;
        }
      } catch {
        if (attempt >= MAX_RETRIES - 1) { updateOne({ status: 'error', error: 'Create record error' }); return; }
      }
    }
  };

  const handleUploadAll = async () => {
    setUploading(true);
    await ensureToken();
    const pending = files.filter(f => f.status === 'pending');
    let idx = 0;

    const runNext = async (): Promise<void> => {
      while (true) {
        const i = idx++;
        if (i >= pending.length) return;
        const file = pending[i].file;
        const updateOne = (patch: Partial<FileEntry>) =>
          setFiles(prev => prev.map(f => f.file === file ? { ...f, ...patch } as FileEntry : f));
        try {
          await uploadOne(file, updateOne, folder);
        } catch (e: unknown) {
          updateOne({ status: 'error', error: (e as Error)?.message || 'Upload error' });
        }
      }
    };

    const workers = Array.from({ length: Math.min(MAX_CONCURRENT, pending.length) }, () => runNext());
    await Promise.all(workers);
    setUploading(false);

    // Auto-sync folder after upload
    if (folder) {
      setSyncing(true);
      setSyncProgress(null);
      try {
        const syncRes = await fetch(`/api/photos/sync?folder=${encodeURIComponent(folder)}`, {
          headers: { Authorization: `Bearer ${cachedToken}` },
        });
        if (syncRes.ok) {
          const reader = syncRes.body?.getReader();
          if (reader) {
            const decoder = new TextDecoder();
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              const lines = decoder.decode(value, { stream: true }).split('\n').filter(Boolean);
              for (const line of lines) {
                const evt = JSON.parse(line);
                if (evt.type === 'photo_progress') {
                  setSyncProgress({ done: evt.done as number, total: evt.total as number });
                } else if (evt.type === 'folder_done') {
                  setSyncProgress(null);
                  toast('success', `ซิงค์โฟลเดอร์เสร็จ: เพิ่ม ${evt.added} รูป, ลบทิ้ง ${evt.deleted || 0} รูป`);
                }
              }
            }
          }
        }
      } catch { /* ignore */ }
      setSyncing(false);
      setSyncProgress(null);
    }

    toast('success', 'อัปโหลดและซิงค์เสร็จสิ้น');
  };

  const retryFile = async (entry: FileEntry) => {
    setFiles(prev => prev.map(f => f === entry ? { ...f, status: 'pending' as const, progress: 0, error: undefined } : f));
  };

  const handleCreateFolder = async (path: string) => {
    if (folders.includes(path)) {
      toast('error', 'โฟลเดอร์นี้มีอยู่แล้ว');
      return;
    }
    await ensureToken();
    try {
      const res = await fetch(`/api/folders?path=${encodeURIComponent(path)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${cachedToken}` },
      });
      if (res.ok) {
        setFolder(path);
        setFolders(prev => [...prev, path]);
        toast('success', `สร้างโฟลเดอร์ "${path}" สำเร็จ`);
      } else {
        const err = await res.json().catch(() => ({}));
        toast('error', err.error || `สร้างโฟลเดอร์ไม่สำเร็จ (${res.status})`);
      }
    } catch {
      toast('error', 'สร้างโฟลเดอร์ไม่สำเร็จ: ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์');
    }
  };

  const pendingFiles = files.filter(f => f.status === 'pending');
  const allDone = files.length > 0 && files.every(f => f.status === 'done');
  const uploadLabel = uploading ? 'กำลังอัปโหลด...' : syncing ? (syncProgress ? `กำลังซิงค์... ${syncProgress.done}/${syncProgress.total}` : 'กำลังซิงค์...') : `⬆️ อัปโหลด (${pendingFiles.length} รูป)`;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/admin" className="text-slate-400 hover:text-slate-600">
          <ArrowLeftIcon className="w-5 h-5" />
        </Link>
        <h1 className="text-xl font-bold text-slate-800">อัปโหลดรูป</h1>
      </div>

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

      {files.length > 0 && (
        <UploadProgress files={files} onRetry={retryFile} />
      )}

      {/* Bottom bar */}
      {pendingFiles.length > 0 && (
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
            {uploadLabel}
          </Button>
        </div>
      )}

      {allDone && (
        <div className="text-center py-4 mb-16">
          <p className="text-green-600 font-medium">✅ อัปโหลดเสร็จสิ้นทั้งหมด {files.length} รูป</p>
        </div>
      )}
    </div>
  );
}
