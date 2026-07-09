'use client';
import { ArrowPathIcon } from '@heroicons/react/24/outline';

interface FileEntry {
  file: File;
  path: string;
  progress: number;
  status: 'pending' | 'uploading' | 'done' | 'error';
  error?: string;
}

export default function UploadProgress({ files, onRetry }: { files: FileEntry[]; onRetry?: (entry: FileEntry) => void }) {
  const done = files.filter(f => f.status === 'done').length;
  const total = files.length;

  return (
    <div className="card p-4 space-y-3">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-slate-700">รายการอัปโหลด ({done}/{total})</span>
        <span className="text-slate-400">{total > 0 ? Math.round((done / total) * 100) : 0}%</span>
      </div>
      <div className="w-full bg-slate-100 rounded-full h-2">
        <div className="bg-primary-500 h-2 rounded-full transition-all duration-300" style={{ width: `${total > 0 ? (done / total) * 100 : 0}%` }} />
      </div>
      <div className="space-y-2 max-h-64 overflow-y-auto">
        {files.map((entry, i) => (
          <div key={i} className="flex items-center gap-3 text-sm bg-slate-50 rounded-lg p-2">
            <div className="w-10 h-10 rounded-lg bg-slate-200 flex items-center justify-center text-xs text-slate-500 shrink-0 overflow-hidden">
              {entry.status === 'done' ? (
                <img src={URL.createObjectURL(entry.file)} alt="" className="w-full h-full object-cover" />
              ) : (
                <span>📷</span>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="truncate text-slate-700">{entry.path}</p>
              <div className="w-full bg-slate-200 rounded-full h-1.5 mt-1">
                <div className={`h-1.5 rounded-full transition-all ${
                  entry.status === 'done' ? 'bg-green-500' :
                  entry.status === 'error' ? 'bg-red-500' :
                  'bg-primary-500'
                }`} style={{ width: `${entry.progress}%` }} />
              </div>
            </div>
            <div className="shrink-0 text-xs w-16 text-right">
              {entry.status === 'done' ? <span className="text-green-600">✓ เสร็จ</span> :
                entry.status === 'error' ? (
                 <div className="flex flex-col items-end gap-1">
                    <div className="flex items-center gap-1">
                      <span className="text-red-500" title={entry.error}>ผิดพลาด</span>
                      {onRetry && (
                        <button onClick={() => onRetry(entry)} className="text-primary-600 hover:text-primary-700">
                          <ArrowPathIcon className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    {entry.error && <span className="text-red-400 text-[10px] max-w-[120px] truncate">{entry.error}</span>}
                  </div>
                ) :
               entry.status === 'uploading' ? <span className="text-primary-600">{entry.progress}%</span> :
               <span className="text-slate-400">รอ...</span>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
