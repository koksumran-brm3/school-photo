import { NextRequest, NextResponse } from 'next/server';
import { db, auth, firebaseAdmin } from '@/lib/firebase';
import { getValidAccessToken } from '@/lib/onedrive';

async function verifyAdmin(request: NextRequest): Promise<{ uid: string; role: string } | null> {
  const token = request.headers.get('Authorization')?.split('Bearer ')[1];
  if (!token) return null;
  try {
    const decoded = await auth.verifyIdToken(token);
    const adminDoc = await db.collection('admins').doc(decoded.uid).get();
    if (!adminDoc.exists) return null;
    return { uid: decoded.uid, role: adminDoc.data()!.role };
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const folder = searchParams.get('folder');
  const admin = await verifyAdmin(request);
  const maxLimit = admin ? 99999 : 500;
  const limit = Math.min(Number(searchParams.get('limit') || '40'), maxLimit);
  const cursor = searchParams.get('cursor');

  let q: FirebaseFirestore.Query = db.collection('photos');

  if (folder) {
    q = q.where('folder', '>=', folder).where('folder', '<', folder + '\uf8ff');
    // No orderBy here: avoids requiring composite index (folder+uploadedAt).
    // Sorting is done in-memory below.
  } else {
    q = q.orderBy('uploadedAt', 'desc');
  }

  if (cursor) {
    const cursorDoc = await db.collection('photos').doc(cursor).get();
    q = q.startAfter(cursorDoc);
  }

  const snapshot = await q.limit(limit + 1).get();
  const hasMore = snapshot.docs.length > limit;
  const docs = hasMore ? snapshot.docs.slice(0, limit) : snapshot.docs;
  let photos = docs.map(doc => ({ id: doc.id, ...doc.data() }));

  if (folder) {
    photos.sort((a: any, b: any) => {
      const ta = a.uploadedAt?.toMillis?.() || 0;
      const tb = b.uploadedAt?.toMillis?.() || 0;
      return tb - ta;
    });
  }

  let totalInFolder = photos.length;
  if (folder) {
    try {
      const countSnap = await db.collection('photos')
        .where('folder', '>=', folder)
        .where('folder', '<', folder + '\uf8ff')
        .count()
        .get();
      totalInFolder = countSnap.data().count;
    } catch { /* count not critical, fall back to page size */ }
  }

  return NextResponse.json({
    data: photos,
    nextCursor: hasMore ? docs[docs.length - 1].id : null,
    hasMore,
    totalInFolder,
  });
}

export async function POST(request: NextRequest) {
  const admin = await verifyAdmin(request);
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const folder = request.nextUrl.searchParams.get('folder') || '';
  const fileName = request.nextUrl.searchParams.get('filename') || '';
  const mimeType = request.nextUrl.searchParams.get('mime') || 'image/jpeg';
  if (!fileName) return NextResponse.json({ error: 'No filename provided' }, { status: 400 });

  const buffer = Buffer.from(await request.arrayBuffer());
  if (buffer.length === 0) return NextResponse.json({ error: 'No file data' }, { status: 400 });

  const accessToken = await getValidAccessToken();

  const oneDriveFolder = folder ? `SchoolPhotos/${folder.replace(/^\//, '')}` : 'SchoolPhotos';
  const oneDrivePath = `${oneDriveFolder}/${fileName}`;
  const encodedDrivePath = oneDrivePath.split('/').map(encodeURIComponent).join('/');

  const sessionRes = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${encodedDrivePath}:/createUploadSession`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      item: { '@microsoft.graph.conflictBehavior': 'rename' },
    }),
  });

  if (!sessionRes.ok) {
    const errText = await sessionRes.text();
    return NextResponse.json({ error: `OneDrive session failed: ${errText}` }, { status: 502 });
  }

  const session = await sessionRes.json();

  const CHUNK_SIZE = 4 * 1024 * 1024;
  let start = 0;
  const totalSize = buffer.length;
  let fileInfo: Record<string, unknown> | null = null;

  while (start < totalSize) {
    const end = Math.min(start + CHUNK_SIZE, totalSize);
    const chunk = buffer.slice(start, end);
    const contentRange = `bytes ${start}-${end - 1}/${totalSize}`;

    const uploadRes = await fetch(session.uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Length': String(chunk.length),
        'Content-Range': contentRange,
      },
      body: chunk,
    });

    const result = await uploadRes.json();
    if (result.id) {
      fileInfo = result;
      break;
    }
    if (!uploadRes.ok) {
      return NextResponse.json({ error: `Upload chunk failed: ${result.error?.message || 'Unknown'}` }, { status: 502 });
    }
    start = end;
  }

  if (!fileInfo || !fileInfo.id) {
    return NextResponse.json({ error: 'Upload did not complete' }, { status: 502 });
  }

  let thumbnailUrl = '';
  try {
    const thumbRes = await fetch(`https://graph.microsoft.com/v1.0/me/drive/items/${fileInfo.id}/thumbnails/0/large`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (thumbRes.ok) {
      const thumbData = await thumbRes.json();
      thumbnailUrl = thumbData.large?.url || thumbData.medium?.url || '';
    }
  } catch {
    // Thumbnail not critical
  }

  const adminDoc = await db.collection('admins').doc(admin.uid).get();
  const adminName = adminDoc.data()?.displayName || 'Unknown';

  const photoRef = await db.collection('photos').add({
    fileName,
    fileSize: totalSize,
    mimeType,
    oneDriveItemId: fileInfo.id,
    oneDrivePath,
    folder,
    uploadedBy: admin.uid,
    uploadedByName: adminName,
    uploadedAt: firebaseAdmin.firestore.FieldValue.serverTimestamp(),
    thumbnailUrl,
  });

  return NextResponse.json({ id: photoRef.id }, { status: 201 });
}
