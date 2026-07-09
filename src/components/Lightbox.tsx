'use client';
import { useEffect } from 'react';
import { ChevronLeftIcon, ChevronRightIcon, XMarkIcon, ArrowDownTrayIcon } from '@heroicons/react/24/outline';

interface Photo {
  id: string;
  fileName: string;
  thumbnailUrl: string;
  folder: string;
  uploadedByName: string;
}

interface LightboxProps {
  photo: Photo;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  hasPrev?: boolean;
  hasNext?: boolean;
}

export default function Lightbox({ photo, onClose, onPrev, onNext, hasPrev, hasNext }: LightboxProps) {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && hasPrev) onPrev?.();
      if (e.key === 'ArrowRight' && hasNext) onNext?.();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose, onPrev, onNext, hasPrev, hasNext]);

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="relative max-w-5xl w-full max-h-[90vh] flex flex-col md:flex-row bg-white rounded-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="relative flex-1 flex items-center bg-black/10">
          {hasPrev && (
            <button onClick={onPrev} className="absolute left-2 z-10 bg-white/80 hover:bg-white rounded-full p-2 shadow-lg text-slate-700 transition-colors">
              <ChevronLeftIcon className="w-5 h-5" />
            </button>
          )}
          <img
            src={`/api/photos/${photo.id}/image?size=full`}
            alt={photo.fileName}
            className="w-full max-h-[60vh] md:max-h-[85vh] object-contain"
          />
          {hasNext && (
            <button onClick={onNext} className="absolute right-2 z-10 bg-white/80 hover:bg-white rounded-full p-2 shadow-lg text-slate-700 transition-colors">
              <ChevronRightIcon className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="md:w-72 p-5 border-t md:border-t-0 md:border-l border-slate-100">
          <div className="flex items-start justify-between mb-4">
            <h3 className="font-semibold text-slate-800 text-sm leading-tight">{photo.fileName}</h3>
            <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-1 -mr-1 -mt-1">
              <XMarkIcon className="w-5 h-5" />
            </button>
          </div>
          <div className="space-y-2 text-sm text-slate-500">
            <p>📁 {photo.folder || '(ไม่มีโฟลเดอร์)'}</p>
            <p>👤 {photo.uploadedByName}</p>
          </div>
          <a
            href={`/api/photos/${photo.id}/image?download=1`}
            download={photo.fileName}
            className="mt-4 flex items-center justify-center gap-1.5 w-full py-2 text-sm font-medium text-white bg-primary-500 hover:bg-primary-600 rounded-lg transition-colors"
          >
            <ArrowDownTrayIcon className="w-4 h-4" />
            ดาวน์โหลด
          </a>
        </div>
      </div>
    </div>
  );
}
