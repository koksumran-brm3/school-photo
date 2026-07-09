'use client';
import { useState, useCallback } from 'react';
import PhotoCard from './PhotoCard';
import Lightbox from './Lightbox';
import { SkeletonGrid } from './ui/Skeleton';
import EmptyState from './ui/EmptyState';
import Button from './ui/Button';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';

interface Photo {
  id: string;
  thumbnailUrl: string;
  fileName: string;
  folder: string;
  uploadedBy: string;
  uploadedByName: string;
}

interface PhotoGridProps {
  photos: Photo[];
  loading?: boolean;
  showActions?: boolean;
  currentUserId?: string;
  isSuperAdmin?: boolean;
  onEdit?: (photo: Photo) => void;
  onDelete?: (id: string) => void;
}

export default function PhotoGrid({ photos, loading, showActions, currentUserId, isSuperAdmin, onEdit, onDelete }: PhotoGridProps) {
  const [selectedPhoto, setSelectedPhoto] = useState<Photo | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [downloading, setDownloading] = useState(false);

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleCardClick = (photo: Photo) => {
    if (selectedIds.size > 0) {
      toggleSelect(photo.id);
    } else {
      setSelectedPhoto(photo);
    }
  };

  const handleDownloadZip = useCallback(async () => {
    setDownloading(true);
    const zip = new JSZip();
    const selectedPhotos = photos.filter(p => selectedIds.has(p.id));
    for (const photo of selectedPhotos) {
      try {
        const res = await fetch(`/api/photos/${photo.id}/image?size=full`);
        const blob = await res.blob();
        zip.file(photo.fileName, blob);
      } catch { /* skip failed */ }
    }
    const content = await zip.generateAsync({ type: 'blob' });
    saveAs(content, 'photos.zip');
    setSelectedIds(new Set());
    setDownloading(false);
  }, [selectedIds, photos]);

  const clearSelection = () => setSelectedIds(new Set());

  const currentIndex = selectedPhoto ? photos.findIndex(p => p.id === selectedPhoto.id) : -1;

  const handlePrev = () => {
    if (currentIndex > 0) setSelectedPhoto(photos[currentIndex - 1]);
  };
  const handleNext = () => {
    if (currentIndex < photos.length - 1) setSelectedPhoto(photos[currentIndex + 1]);
  };

  if (loading) return <SkeletonGrid count={8} />;

  if (photos.length === 0) {
    return (
      <EmptyState
        title="ไม่พบรูป"
        description="ลองเปลี่ยนคำค้นหาหรือตัวกรองดู"
      />
    );
  }

  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {photos.map((photo) => (
          <PhotoCard
            key={photo.id}
            id={photo.id}
            thumbnailUrl={photo.thumbnailUrl}
            fileName={photo.fileName}
            onClick={() => handleCardClick(photo)}
            showActions={showActions}
            isOwner={photo.uploadedBy === currentUserId}
            isSuperAdmin={isSuperAdmin}
            onEdit={() => onEdit?.(photo)}
            onDelete={() => onDelete?.(photo.id)}
            isSelected={selectedIds.has(photo.id)}
            onToggleSelect={() => toggleSelect(photo.id)}
          />
        ))}
      </div>

      {selectedIds.size > 0 && (
        <div className="sticky bottom-0 z-20 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3 bg-white/95 backdrop-blur border-t flex items-center justify-between">
          <span className="text-sm text-slate-600">เลือก <strong>{selectedIds.size}</strong> รูป</span>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={clearSelection} disabled={downloading}>ยกเลิก</Button>
            <Button onClick={handleDownloadZip} disabled={downloading}>
              {downloading ? 'กำลังบีบอัด...' : `⬇️ ดาวน์โหลด ZIP`}
            </Button>
          </div>
        </div>
      )}

      {selectedPhoto && (
        <Lightbox
          photo={selectedPhoto}
          onClose={() => setSelectedPhoto(null)}
          onPrev={currentIndex > 0 ? handlePrev : undefined}
          onNext={currentIndex < photos.length - 1 ? handleNext : undefined}
          hasPrev={currentIndex > 0}
          hasNext={currentIndex < photos.length - 1}
        />
      )}
    </>
  );
}
