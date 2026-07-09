import { NextRequest, NextResponse } from 'next/server';
import { db, auth } from '@/lib/firebase';
import { getValidAccessToken } from '@/lib/onedrive';

export async function GET(request: NextRequest) {
  try {
    const token = request.headers.get('Authorization')?.split('Bearer ')[1];
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const decoded = await auth.verifyIdToken(token);
    const adminDoc = await db.collection('admins').doc(decoded.uid).get();
    if (!adminDoc.exists) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const path = request.nextUrl.searchParams.get('path') || 'SchoolPhotos';
    const accessToken = await getValidAccessToken();
    const encoded = path.split('/').map(encodeURIComponent).join('/');

    const url = `https://graph.microsoft.com/v1.0/me/drive/root:/${encoded}:/children?$select=id,name,size,folder&$top=200`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!res.ok) {
      const text = await res.text();
      return NextResponse.json({ error: `OneDrive error: ${text}` }, { status: 502 });
    }

    const data = await res.json();
    const folders = (data.value || [])
      .filter((f: { folder?: unknown }) => f.folder)
      .map((f: { name: string }) => ({
        name: f.name,
        path: `${path}/${f.name}`,
      }));

    return NextResponse.json({ folders });
  } catch (e: unknown) {
    const msg = (e as Error)?.message || 'Unknown error';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
