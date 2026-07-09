import { NextRequest, NextResponse } from 'next/server';
import { db, auth, firebaseAdmin } from '@/lib/firebase';

export async function GET(request: NextRequest) {
  const token = request.headers.get('Authorization')?.split('Bearer ')[1];
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const decoded = await auth.verifyIdToken(token);
    const adminDoc = await db.collection('admins').doc(decoded.uid).get();
    if (!adminDoc.exists) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const admin = { uid: decoded.uid, displayName: adminDoc.data()!.displayName || decoded.email || 'Unknown' };

    const folder = request.nextUrl.searchParams.get('folder') || '';
    const fileName = request.nextUrl.searchParams.get('filename') || '';
    const oneDriveItemId = request.nextUrl.searchParams.get('oneDriveItemId') || '';
    const fileSize = Number(request.nextUrl.searchParams.get('fileSize') || '0');
    const mimeType = request.nextUrl.searchParams.get('mimeType') || 'image/jpeg';

    if (!fileName || !oneDriveItemId) {
      return NextResponse.json({ error: 'Missing fileName or oneDriveItemId' }, { status: 400 });
    }

    const oneDriveFolder = folder ? `SchoolPhotos/${folder.replace(/^\//, '')}` : 'SchoolPhotos';
    const oneDrivePath = `${oneDriveFolder}/${fileName}`;

    let thumbnailUrl = '';
    try {
      const { getValidAccessToken } = await import('@/lib/onedrive');
      const thumbToken = await getValidAccessToken();
      const thumbRes = await fetch(`https://graph.microsoft.com/v1.0/me/drive/items/${oneDriveItemId}/thumbnails/0/large`, {
        headers: { Authorization: `Bearer ${thumbToken}` },
      });
      if (thumbRes.ok) {
        const thumbData = await thumbRes.json();
        thumbnailUrl = thumbData.large?.url || thumbData.medium?.url || '';
      }
    } catch { /* ok */ }

    const ref = await db.collection('photos').add({
      fileName,
      fileSize,
      mimeType,
      oneDriveItemId,
      oneDrivePath,
      folder,
      uploadedBy: admin.uid,
      uploadedByName: admin.displayName,
      uploadedAt: firebaseAdmin.firestore.FieldValue.serverTimestamp(),
      thumbnailUrl,
    });

    return NextResponse.json({ id: ref.id }, { status: 201 });
  } catch (e: unknown) {
    return NextResponse.json({ error: (e as Error)?.message || 'Error' }, { status: 500 });
  }
}
