import { NextRequest, NextResponse } from 'next/server';
import { db, auth, firebaseAdmin } from '@/lib/firebase';
import { getValidAccessToken } from '@/lib/onedrive';

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.tiff', '.heic', '.heif']);
const MIN_FILE_SIZE = 20 * 1024;
const MAX_ERRORS = 50;
const CONCURRENT = 5;

async function verifyAdmin(request: NextRequest) {
  const token = request.headers.get('Authorization')?.split('Bearer ')[1];
  if (!token) return null;
  try {
    const decoded = await auth.verifyIdToken(token);
    const adminDoc = await db.collection('admins').doc(decoded.uid).get();
    if (!adminDoc.exists) return null;
    const role = adminDoc.data()!.role;
    if (role !== 'super_admin' && role !== 'admin') return null;
    return { uid: decoded.uid, role, displayName: adminDoc.data()!.displayName || decoded.email || 'Unknown' };
  } catch {
    return null;
  }
}

function send(controller: ReadableStreamDefaultController, data: Record<string, unknown>) {
  controller.enqueue(new TextEncoder().encode(JSON.stringify(data) + '\n'));
}

function addError(stats: { errors: string[]; totalErrors: number }, msg: string) {
  stats.totalErrors++;
  if (stats.errors.length < MAX_ERRORS) stats.errors.push(msg);
}

async function fetchWithTimeout(url: string, opts: RequestInit = {}, ms = 20000): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...opts, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(request: NextRequest) {
  try {
    const admin = await verifyAdmin(request);
    if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const folders = request.nextUrl.searchParams.getAll('folder');
    if (folders.length === 0) return NextResponse.json({ error: 'กรุณาเลือกอย่างน้อย 1 โฟลเดอร์' }, { status: 400 });

    const currentAdmin = admin!;
    const signal = request.signal;

    const stream = new ReadableStream({
      async start(controller) {
        const cumulative = { added: 0, skipped: 0, errors: [] as string[], totalErrors: 0 };
        const completedFolders: string[] = [];

        async function listChildren(path: string, token: string) {
          const encoded = path.split('/').map(encodeURIComponent).join('/');
          const items: Array<{ id: string; name: string; size: number; file?: { mimeType: string }; folder?: Record<string, unknown> }> = [];
          let url = `https://graph.microsoft.com/v1.0/me/drive/root:/${encoded}:/children?$select=id,name,size,file,folder`;
            while (url) {
            if (signal?.aborted) return { items, aborted: true };
            const res = await fetchWithTimeout(url, { headers: { Authorization: `Bearer ${token}` } });
            if (!res.ok) return { items, error: res.status === 404 ? 'not_found' : await res.text() };
            const data = await res.json();
            if (data.value) items.push(...data.value);
            url = data['@odata.nextLink'] || '';
          }
          return { items };
        }

        async function ensureFolder(folderPath: string) {
          try {
            const existing = await db.collection('folders').where('path', '==', folderPath).limit(1).get();
            if (!existing.empty) return;
            const parts = folderPath.split('/');
            for (let i = 1; i <= parts.length; i++) {
              const ancestor = parts.slice(0, i).join('/');
              const ancestorExisting = await db.collection('folders').where('path', '==', ancestor).limit(1).get();
              if (ancestorExisting.empty) {
                await db.collection('folders').add({
                  path: ancestor,
                  parentPath: parts.slice(0, i - 1).join('/'),
                  createdBy: currentAdmin.uid,
                  createdAt: firebaseAdmin.firestore.FieldValue.serverTimestamp(),
                });
              }
            }
          } catch (e: unknown) {
            addError(cumulative, `สร้างโฟลเดอร์ "${folderPath}" ไม่สำเร็จ: ${(e as Error)?.message || ''}`);
          }
        }

        async function scanFolder(folderPath: string, folderLabel: string, token: string, stats: { folderAdded: number; folderSkipped: number; folderFound: number; folderProcessed: number }, validIds: Set<string>) {
          if (signal?.aborted) return true;
          const { items, error, aborted } = await listChildren(folderPath, token);
          if (aborted || error === 'not_found') return !!aborted;
          if (error) { addError(cumulative, `OneDrive error for ${folderLabel}: ${error}`); send(controller, { type: 'error', msg: `OneDrive error: ${error}` }); return false; }

          await ensureFolder(folderLabel);

          const subFolders = items.filter(i => i.folder);
          const imageFiles = items.filter(i => {
            if (i.folder) return false;
            if ((i.size || 0) < MIN_FILE_SIZE) return false;
            if (i.file?.mimeType?.startsWith('image/')) return true;
            const ext = '.' + (i.name.split('.').pop() || '').toLowerCase();
            return IMAGE_EXTS.has(ext);
          });

          stats.folderFound += imageFiles.length;

          if (imageFiles.length > 0) {
            let done = 0;
            const total = imageFiles.length;
            send(controller, { type: 'photo_progress', folder: folderLabel, done, total });
            let idx = 0;

            const tick = (extra?: Record<string, unknown>) => {
              done++;
              send(controller, { type: 'photo_progress', folder: folderLabel, done, total, ...extra });
            };

            const fetchWithTimeout = async (url: string, opts: RequestInit = {}, ms = 15000) =>
              fetch(url, { ...opts, signal: AbortSignal.timeout(ms) });

            const processOne = async (): Promise<void> => {
              while (true) {
                const i = idx++;
                if (i >= imageFiles.length) return;
                const item = imageFiles[i];
                if (signal?.aborted) return;

                stats.folderProcessed++;
                validIds.add(item.id);

                try {
                  const existing = await db.collection('photos').where('oneDriveItemId', '==', item.id).get();
                  if (!existing.empty) {
                    stats.folderSkipped++;
                    tick({ currentName: item.name, status: 'skipped' });
                    continue;
                  }

                  let thumbnailUrl = '';
                  for (let attempt = 0; attempt < 3; attempt++) {
                    try {
                      const thumbToken = await getValidAccessToken();
                      const thumbRes = await fetchWithTimeout(
                        `https://graph.microsoft.com/v1.0/me/drive/items/${item.id}/thumbnails/0/large`,
                        { headers: { Authorization: `Bearer ${thumbToken}` } },
                        15000
                      );
                      if (thumbRes.ok) {
                        const thumbData = await thumbRes.json();
                        thumbnailUrl = thumbData.large?.url || thumbData.medium?.url || '';
                      }
                      break;
                    } catch { if (attempt >= 2) { /* drop thumbnail, not fatal */ } }
                  }

                  let added = false;
                  for (let attempt = 0; attempt < 3 && !added; attempt++) {
                    try {
                      await db.collection('photos').add({
                        fileName: item.name,
                        fileSize: item.size || 0,
                        mimeType: item.file?.mimeType || 'image/jpeg',
                        oneDriveItemId: item.id,
                        oneDrivePath: `${folderPath}/${item.name}`,
                        folder: folderLabel,
                        uploadedBy: currentAdmin.uid,
                        uploadedByName: currentAdmin.displayName,
                        uploadedAt: firebaseAdmin.firestore.FieldValue.serverTimestamp(),
                        thumbnailUrl,
                      });
                      added = true;
                    } catch (e: unknown) {
                      if (attempt >= 2) addError(cumulative, `${folderLabel}/${item.name}: ${(e as Error)?.message || ''}`);
                      else await new Promise(r => setTimeout(r, 1000 * (attempt + 1)));
                    }
                  }

                  if (added) stats.folderAdded++;
                } catch (e: unknown) {
                  addError(cumulative, `${folderLabel}/${item.name}: ${(e as Error)?.message || ''}`);
                }

                tick({ currentName: item.name });
              }
            };

            const workers = Array.from({ length: Math.min(CONCURRENT, imageFiles.length) }, () => processOne());
            await Promise.all(workers);
          }

          for (const sub of subFolders) {
            if (signal?.aborted) return true;
            const subLabel = folderLabel ? `${folderLabel}/${sub.name}` : sub.name;
            const ab = await scanFolder(`${folderPath}/${sub.name}`, subLabel, token, stats, validIds);
            if (ab) return true;
          }
          return false;
        }

        for (let fi = 0; fi < folders.length; fi++) {
          if (signal?.aborted) break;
          const folder = folders[fi];
          const drivePath = `SchoolPhotos/${folder.replace(/^\//, '')}`;

          send(controller, { type: 'folder_start', folder, index: fi + 1, total: folders.length });

          const token = await getValidAccessToken();
          const stats = { folderAdded: 0, folderSkipped: 0, folderFound: 0, folderProcessed: 0 };
          const validIds = new Set<string>();

          try {
            const aborted = await scanFolder(drivePath, folder, token, stats, validIds);
            if (aborted) break;

            cumulative.added += stats.folderAdded;
            cumulative.skipped += stats.folderSkipped;
            completedFolders.push(folder);

            let deleted = 0;
            try {
              const snapshot = await db.collection('photos')
                .orderBy('folder')
                .startAt(folder)
                .endAt(folder + '\uf8ff')
                .get();

              const toRemove: FirebaseFirestore.DocumentReference[] = [];
              for (const doc of snapshot.docs) {
                if (!validIds.has(doc.data().oneDriveItemId)) {
                  toRemove.push(doc.ref);
                }
              }

              for (let i = 0; i < toRemove.length; i += 500) {
                const batch = db.batch();
                const chunk = toRemove.slice(i, i + 500);
                chunk.forEach(ref => batch.delete(ref));
                await batch.commit();
              }

              deleted = toRemove.length;
            } catch (e: unknown) {
              addError(cumulative, `ลบข้อมูลรูปที่ไม่อยู่ใน OneDrive ไม่สำเร็จ: ${(e as Error)?.message || ''}`);
            }

            send(controller, {
              type: 'folder_done',
              folder,
              added: stats.folderAdded,
              skipped: stats.folderSkipped,
              deleted,
              totalFound: stats.folderFound,
              cumulativeAdded: cumulative.added,
              cumulativeSkipped: cumulative.skipped,
              index: fi + 1,
              total: folders.length,
            });
          } catch (e: unknown) {
            addError(cumulative, `${folder}: ${(e as Error)?.message || ''}`);
            send(controller, { type: 'folder_error', folder, msg: (e as Error)?.message || '' });
          }
        }

        if (!signal?.aborted) {
          send(controller, {
            type: 'done',
            added: cumulative.added,
            skipped: cumulative.skipped,
            totalErrors: cumulative.totalErrors,
            errors: cumulative.errors,
            folders: completedFolders,
          });
        }

        controller.close();
      },
    });

    return new Response(stream, {
      headers: { 'Content-Type': 'application/x-ndjson' },
    });
  } catch (e: unknown) {
    return NextResponse.json({ error: `ซิงค์ไม่สำเร็จ: ${(e as Error)?.message || ''}` }, { status: 500 });
  }
}
