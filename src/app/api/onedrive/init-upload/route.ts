import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/firebase';
import { getValidAccessToken } from '@/lib/onedrive';

export async function GET(request: NextRequest) {
  const token = request.headers.get('Authorization')?.split('Bearer ')[1];
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const decoded = await auth.verifyIdToken(token);
    const adminDoc = await fetch(`https://firestore.googleapis.com/v1/projects/school-photo-ksr/databases/(default)/documents/admins/${decoded.uid}`).then(r => r.json());
    if (!adminDoc.fields) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const folder = request.nextUrl.searchParams.get('folder') || '';
  const fileName = request.nextUrl.searchParams.get('filename') || '';
  if (!fileName) return NextResponse.json({ error: 'No filename' }, { status: 400 });

  const accessToken = await getValidAccessToken();
  const oneDriveFolder = folder ? `SchoolPhotos/${folder.replace(/^\//, '')}` : 'SchoolPhotos';
  const oneDrivePath = `${oneDriveFolder}/${fileName}`;
  const encodedPath = oneDrivePath.split('/').map(encodeURIComponent).join('/');

  const res = await fetch(`https://graph.microsoft.com/v1.0/me/drive/root:/${encodedPath}:/createUploadSession`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ item: { '@microsoft.graph.conflictBehavior': 'rename' } }),
  });

  if (!res.ok) {
    const text = await res.text();
    return NextResponse.json({ error: `OneDrive error: ${text}` }, { status: 502 });
  }

  const data = await res.json();
  return NextResponse.json({ uploadUrl: data.uploadUrl, folder: oneDriveFolder });
}
