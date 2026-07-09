import { NextRequest, NextResponse } from 'next/server';
import { db, auth, firebaseAdmin } from '@/lib/firebase';

export async function GET() {
  const snapshot = await db.collection('folders').orderBy('path').get();
  const data = snapshot.docs.map(d => d.data().path);
  return NextResponse.json({ data });
}

async function verifyAdmin(request: NextRequest): Promise<string | null> {
  const token = request.headers.get('Authorization')?.split('Bearer ')[1];
  if (!token) return null;
  try {
    const decoded = await auth.verifyIdToken(token);
    const adminDoc = await db.collection('admins').doc(decoded.uid).get();
    return adminDoc.exists ? decoded.uid : null;
  } catch { return null; }
}

export async function DELETE(request: NextRequest) {
  const uid = await verifyAdmin(request);
  if (!uid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const folderPath = request.nextUrl.searchParams.get('path') || '';
  if (!folderPath) return NextResponse.json({ error: 'No folder path' }, { status: 400 });

  let foldersDeleted = 0, photosDeleted = 0;

  // Delete matching folder docs (prefix match)
  const folderSnapshot = await db.collection('folders').get();
  const folderBatch = db.batch();
  for (const doc of folderSnapshot.docs) {
    const p: string = doc.data().path;
    if (p === folderPath || p.startsWith(folderPath + '/')) {
      folderBatch.delete(doc.ref);
      foldersDeleted++;
    }
  }
  if (foldersDeleted > 0) await folderBatch.commit();

  // Delete photos in this folder (exact match or subfolder)
  let oneDriveIds: string[] = [];
  const photoSnapshot = await db.collection('photos').get();
  const photoBatch = db.batch();
  let photoCount = 0;
  for (const doc of photoSnapshot.docs) {
    const f: string = doc.data().folder || '';
    if (f === folderPath || f.startsWith(folderPath + '/')) {
      const itemId = doc.data().oneDriveItemId;
      if (itemId) oneDriveIds.push(itemId);
      photoBatch.delete(doc.ref);
      photoCount++;
    }
  }
  if (photoCount > 0) await photoBatch.commit();
  photosDeleted = photoCount;

  // Delete files from OneDrive
  let oneDriveDeleted = 0, oneDriveErrors = 0;
  const { getValidAccessToken } = await import('@/lib/onedrive');
  const accessToken = await getValidAccessToken();
  for (const itemId of oneDriveIds) {
    try {
      const res = await fetch(`https://graph.microsoft.com/v1.0/me/drive/items/${itemId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (res.ok || res.status === 404) oneDriveDeleted++;
      else oneDriveErrors++;
    } catch { oneDriveErrors++; }
  }
  // Also try to delete the OneDrive folder itself
  try {
    const oneDriveFolderPath = `SchoolPhotos/${folderPath}`.split('/').map(encodeURIComponent).join('/');
    await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${oneDriveFolderPath}:`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  } catch { /* folder may not exist */ }

  return NextResponse.json({ success: true, foldersDeleted, photosDeleted, oneDriveDeleted, oneDriveErrors });
}

export async function POST(request: NextRequest) {
  const uid = await verifyAdmin(request);
  if (!uid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const path = request.nextUrl.searchParams.get('path') || '';
  if (!path) return NextResponse.json({ error: 'path required' }, { status: 400 });

  const parentPath = path.includes('/') ? path.split('/').slice(0, -1).join('/') : '';
  await db.collection('folders').add({
    path,
    parentPath,
    createdBy: uid,
    createdAt: firebaseAdmin.firestore.FieldValue.serverTimestamp(),
  });

  return NextResponse.json({ success: true });
}

export async function PATCH(request: NextRequest) {
  const uid = await verifyAdmin(request);
  if (!uid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { oldPath, newName } = await request.json();
  if (!oldPath || !newName) return NextResponse.json({ error: 'oldPath and newName required' }, { status: 400 });

  const trimmed = String(newName).trim();
  if (!trimmed) return NextResponse.json({ error: 'newName empty' }, { status: 400 });
  // ไม่อนุญาต slash ในชื่อโฟลเดอร์สุดท้าย
  if (trimmed.includes('/')) return NextResponse.json({ error: 'newName ต้องไม่มี /' }, { status: 400 });

  const parentPath = oldPath.includes('/') ? oldPath.split('/').slice(0, -1).join('/') : '';
  const newPath = parentPath ? `${parentPath}/${trimmed}` : trimmed;

  if (newPath === oldPath) return NextResponse.json({ success: true, foldersUpdated: 0, photosUpdated: 0 });

  let foldersUpdated = 0;
  let photosUpdated = 0;

  try {
    // อัปเดต docs ใน folders collection
    const folderSnap = await db.collection('folders').get();
    const folderBatch = db.batch();
    for (const doc of folderSnap.docs) {
      const p: string = doc.data().path;
      let np: string | null = null;
      if (p === oldPath) np = newPath;
      else if (p.startsWith(oldPath + '/')) np = newPath + p.slice(oldPath.length);
      if (np) {
        folderBatch.update(doc.ref, { path: np, parentPath: np.includes('/') ? np.split('/').slice(0, -1).join('/') : '' });
        foldersUpdated++;
      }
    }
    if (foldersUpdated > 0) await folderBatch.commit();

    // อัปเดต photos ใน folder นั้นรวม subfolder
    const photoSnap = await db.collection('photos').get();
    let photoBatch = db.batch();
    for (const doc of photoSnap.docs) {
      const f: string = doc.data().folder || '';
      let nf: string | null = null;
      if (f === oldPath) nf = newPath;
      else if (f.startsWith(oldPath + '/')) nf = newPath + f.slice(oldPath.length);
      if (nf) {
        photoBatch.update(doc.ref, { folder: nf });
        photosUpdated++;
        if (photosUpdated % 500 === 0) {
          await photoBatch.commit();
          photoBatch = db.batch();
        }
      }
    }
    await photoBatch.commit();
  } catch (e: unknown) {
    return NextResponse.json({ error: `เปลี่ยนชื่อไม่สำเร็จ: ${(e as Error)?.message || ''}` }, { status: 500 });
  }

  return NextResponse.json({ success: true, foldersUpdated, photosUpdated, newPath });
}
