'use client';
import { useEffect, useState, useCallback } from 'react';
import PhotoGrid from '@/components/PhotoGrid';
import FolderNav from '@/components/FolderNav';
import Drawer from '@/components/Drawer';
import { ChevronLeftIcon, ChevronRightIcon, Bars3Icon } from '@heroicons/react/24/outline';

const PAGE_SIZE = 40;

function buildUrl(folder: string, cursor?: string) {
  const params = new URLSearchParams({ limit: String(PAGE_SIZE) });
  if (folder) params.set('folder', folder);
  if (cursor) params.set('cursor', cursor);
  return '/api/photos?' + params.toString();
}

export default function HomePage() {
  const [photos, setPhotos] = useState<any[]>([]);
  const [folders, setFolders] = useState<string[]>([]);
  const [selectedFolder, setSelectedFolder] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingPage, setLoadingPage] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [cursorHistory, setCursorHistory] = useState<string[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    fetch('/api/folders')
      .then(r => r.json())
      .then(d => setFolders(d.data || []))
      .catch(() => {});
  }, []);

  const fetchPhotos = useCallback(async (cursor?: string) => {
    setLoading(true);
    try {
      const res = await fetch(buildUrl(selectedFolder, cursor));
      const d = await res.json();
      setPhotos((d.data || []).map((p: any) => ({ ...p, thumbnailUrl: `/api/photos/${p.id}/image` })));
      setNextCursor(d.nextCursor);
      setHasMore(d.hasMore);
      setTotalCount(typeof d.totalInFolder === 'number' ? d.totalInFolder : null);
    } catch { /* ignore */ }
    setLoading(false);
  }, [selectedFolder]);

  useEffect(() => {
    setCursorHistory([]);
    fetchPhotos();
  }, [fetchPhotos]);

  const goNext = useCallback(async () => {
    if (!nextCursor || loadingPage) return;
    setLoadingPage(true);
    try {
      const res = await fetch(buildUrl(selectedFolder, nextCursor));
      const d = await res.json();
      setCursorHistory(prev => [...prev, nextCursor!]);
      setPhotos((d.data || []).map((p: any) => ({ ...p, thumbnailUrl: `/api/photos/${p.id}/image` })));
      setNextCursor(d.nextCursor);
      setHasMore(d.hasMore);
      setTotalCount(typeof d.totalInFolder === 'number' ? d.totalInFolder : null);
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
      const cursor = newHistory.length > 0 ? newHistory[newHistory.length - 1] : undefined;
      const res = await fetch(buildUrl(selectedFolder, cursor));
      const d = await res.json();
      setPhotos((d.data || []).map((p: any) => ({ ...p, thumbnailUrl: `/api/photos/${p.id}/image` })));
      setNextCursor(d.nextCursor);
      setHasMore(d.hasMore);
      setTotalCount(typeof d.totalInFolder === 'number' ? d.totalInFolder : null);
    } catch { /* ignore */ }
    setLoadingPage(false);
  }, [cursorHistory, loadingPage, selectedFolder]);

  const currentPage = cursorHistory.length + 1;

  const heroBg = photos.length > 0 && !loading
    ? `/api/photos/${photos[Math.floor(Math.random() * Math.min(photos.length, 5))].id}/image`
    : null;

  return (
    <div className="space-y-8">
      <section className="relative -mx-4 sm:-mx-6 lg:-mx-8 -mt-6 px-4 sm:px-6 lg:px-8 pt-16 pb-12 overflow-hidden">
        {heroBg && (
          <div className="absolute inset-0 -z-10">
            <img src={heroBg} alt="" className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-b from-slate-900/70 via-slate-900/60 to-slate-900/80" />
          </div>
        )}
        {!heroBg && (
          <div className="absolute inset-0 -z-10 bg-gradient-to-br from-primary-700 via-primary-600 to-primary-800" />
        )}
        <div className="text-center text-white max-w-2xl mx-auto space-y-4">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">📸 โรงเรียนบ้านโคกสำราญหินลาดพัฒนา</h1>
        </div>
      </section>

      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)}>
        <FolderNav selectedFolder={selectedFolder} onSelectFolder={(f) => { setSelectedFolder(f); setDrawerOpen(false); }} />
      </Drawer>

      <div className="flex gap-6 -mx-4 sm:-mx-6 lg:-mx-8">
        <div className="hidden lg:block">
          <div className="sticky top-20 h-[calc(100vh-6rem)]">
            <FolderNav selectedFolder={selectedFolder} onSelectFolder={setSelectedFolder} />
          </div>
        </div>
        <div className="flex-1 min-w-0 px-4 sm:px-6 lg:px-0 lg:pr-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setDrawerOpen(true)}
                className="lg:hidden p-1.5 text-slate-500 hover:text-slate-700"
              >
                <Bars3Icon className="w-5 h-5" />
              </button>
              <h2 className="text-lg font-semibold text-slate-800">
                {loading ? '' : (selectedFolder ? `${selectedFolder} · ${totalCount ?? photos.length} รูป` : `ทั้งหมด · ${totalCount ?? photos.length} รูป`)}
              </h2>
            </div>
            {selectedFolder && (
              <button
                onClick={() => setSelectedFolder('')}
                className="text-xs text-primary-600 hover:text-primary-700 font-medium"
              >
                ดูทั้งหมด
              </button>
            )}
          </div>
          <PhotoGrid
            photos={photos}
            loading={loading || loadingPage}
          />
          {!loading && !loadingPage && (
            <div className="flex items-center justify-center gap-4 mt-6">
              <button
                onClick={goPrev}
                disabled={cursorHistory.length === 0}
                className="flex items-center gap-1 px-4 py-2 text-sm font-medium text-slate-700 bg-white border rounded-lg hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronLeftIcon className="w-4 h-4" />
                ก่อนหน้า
              </button>
              <span className="text-sm text-slate-500">หน้าที่ {currentPage}</span>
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
    </div>
  );
}
