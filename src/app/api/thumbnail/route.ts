import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { getValidAccessToken } from '@/lib/onedrive';

export async function GET(request: NextRequest) {
  const photoId = request.nextUrl.searchParams.get('photoId');
  if (!photoId) return NextResponse.json({ error: 'photoId required' }, { status: 400 });

  const photoDoc = await db.collection('photos').doc(photoId).get();
  if (!photoDoc.exists) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const photo = photoDoc.data()!;
  const accessToken = await getValidAccessToken();

  const thumbRes = await fetch(`https://graph.microsoft.com/v1.0/me/drive/items/${photo.oneDriveItemId}/thumbnails/0/large`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!thumbRes.ok) {
    return NextResponse.json({ error: 'Failed to fetch thumbnail' }, { status: 502 });
  }

  const thumbData = await thumbRes.json();
  const thumbnailUrl = thumbData.large?.url || thumbData.medium?.url || '';

  await db.collection('photos').doc(photoId).update({ thumbnailUrl });

  return NextResponse.json({ thumbnailUrl });
}
