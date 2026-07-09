import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { getValidAccessToken } from '@/lib/onedrive';

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const photoDoc = await db.collection('photos').doc(params.id).get();
  if (!photoDoc.exists) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const photo = photoDoc.data()!;
  const accessToken = await getValidAccessToken();
  const size = request.nextUrl.searchParams.get('size');
  const download = request.nextUrl.searchParams.get('download');

  // size=full หรือ download → ใช้ไฟล์ต้นฉบับ โดยตรง
  if (size === 'full' || download === '1') {
    const contentRes = await fetch(`https://graph.microsoft.com/v1.0/me/drive/items/${photo.oneDriveItemId}/content`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!contentRes.ok) return NextResponse.json({ error: 'Image not found' }, { status: 404 });
    const arrayBuffer = await contentRes.arrayBuffer();
    return new NextResponse(arrayBuffer, {
      headers: {
        'Content-Type': contentRes.headers.get('Content-Type') || photo.mimeType || 'image/jpeg',
        'Content-Disposition': download === '1' ? `attachment; filename="${photo.fileName}"` : 'inline',
        'Cache-Control': 'public, max-age=3600',
      },
    });
  }

  const thumbRes = await fetch(`https://graph.microsoft.com/v1.0/me/drive/items/${photo.oneDriveItemId}/thumbnails/0/large/content`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (thumbRes.ok) {
    const arrayBuffer = await thumbRes.arrayBuffer();
    return new NextResponse(arrayBuffer, {
      headers: {
        'Content-Type': thumbRes.headers.get('Content-Type') || 'image/jpeg',
        'Cache-Control': 'public, max-age=3600',
      },
    });
  }

  const contentRes = await fetch(`https://graph.microsoft.com/v1.0/me/drive/items/${photo.oneDriveItemId}/content`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!contentRes.ok) return NextResponse.json({ error: 'Image not found' }, { status: 404 });

  const arrayBuffer = await contentRes.arrayBuffer();
  return new NextResponse(arrayBuffer, {
    headers: {
      'Content-Type': contentRes.headers.get('Content-Type') || photo.mimeType || 'image/jpeg',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
