'use client';
import { useCallback, useRef, useState } from 'react';
import { CloudArrowUpIcon } from '@heroicons/react/24/outline';

interface FileEntry {
  file: File;
  path: string;
  progress: number;
  status: 'pending' | 'uploading' | 'done' | 'error';
  error?: string;
}

interface UploadZoneProps {
  onFilesSelected: (entries: FileEntry[]) => void;
}

export default function UploadZone({ onFilesSelected }: UploadZoneProps) {
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dirInputRef = useRef<HTMLInputElement>(null);

  const processItems = useCallback((items: DataTransferItemList) => {
    const traverseDir = (entry: FileSystemEntry | null): Promise<FileEntry[]> => {
      return new Promise((resolve) => {
        if (!entry) { resolve([]); return; }
        if (entry.isFile) {
          (entry as FileSystemFileEntry).file((file) => {
            resolve([{ file, path: entry.fullPath.replace(/^\//, ''), progress: 0, status: 'pending' as const }]);
          });
        } else if (entry.isDirectory) {
          const reader = (entry as FileSystemDirectoryEntry).createReader();
          reader.readEntries(async (entries) => {
            const results = await Promise.all(entries.map(e => traverseDir(e)));
            resolve(results.flat());
          });
        } else {
          resolve([]);
        }
      });
    };
    const processItemsAsync = async () => {
      const promises: Promise<FileEntry[]>[] = [];
      for (let i = 0; i < items.length; i++) {
        const entry = items[i].webkitGetAsEntry();
        promises.push(traverseDir(entry));
      }
      const results = await Promise.all(promises);
      onFilesSelected(results.flat());
    };
    processItemsAsync();
  }, [onFilesSelected]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.items) processItems(e.dataTransfer.items);
  }, [processItems]);

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const entries: FileEntry[] = Array.from(e.target.files).map(f => ({
        file: f,
        path: f.name,
        progress: 0,
        status: 'pending' as const,
      }));
      onFilesSelected(entries);
    }
    e.target.value = '';
  }, [onFilesSelected]);

  const handleDirChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const entries: FileEntry[] = Array.from(e.target.files).map(f => ({
        file: f,
        path: (f as any).webkitRelativePath || f.name,
        progress: 0,
        status: 'pending' as const,
      }));
      onFilesSelected(entries);
    }
    e.target.value = '';
  }, [onFilesSelected]);

  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="px-3 py-1.5 rounded-lg text-xs font-medium border bg-primary-600 text-white border-primary-600 hover:bg-primary-700 transition-colors"
        >
          เลือกไฟล์รูป
        </button>
        <button
          type="button"
          onClick={() => dirInputRef.current?.click()}
          className="px-3 py-1.5 rounded-lg text-xs font-medium border bg-white text-slate-600 border-slate-200 hover:border-slate-300 transition-colors"
        >
          เลือกโฟลเดอร์
        </button>
      </div>

      <div
        className={`card card-hover p-12 text-center cursor-pointer transition-all ${
          dragging ? 'border-primary-500 bg-primary-50 ring-2 ring-primary-200' : ''
        }`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
      >
        <CloudArrowUpIcon className="w-12 h-12 mx-auto text-slate-300 mb-3" />
        <p className="text-slate-600 font-medium mb-1">คลิกปุ่มด้านบน หรือลากไฟล์/โฟลเดอร์มาวางที่นี่</p>
        <p className="text-slate-400 text-sm">รองรับ JPG, PNG, WebP</p>
        <input ref={fileInputRef} type="file" multiple accept="image/*" className="hidden" onChange={handleFileChange} />
        <input ref={dirInputRef} type="file" multiple className="hidden" onChange={handleDirChange} {...({ webkitdirectory: '' } as React.HTMLAttributes<HTMLInputElement>)} />
      </div>
    </div>
  );
}
