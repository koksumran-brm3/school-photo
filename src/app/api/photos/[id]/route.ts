import { NextRequest, NextResponse } from 'next/server';
import { db, auth } from '@/lib/firebase';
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

export async function GET(_request: NextRequest, { params }: { params: { id: string } }) {
  const doc = await db.collection('photos').doc(params.id).get();
  if (!doc.exists) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ id: doc.id, ...doc.data() });
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const admin = await verifyAdmin(request);
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json();
  const photoDoc = await db.collection('photos').doc(params.id).get();
  if (!photoDoc.exists) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const photo = photoDoc.data()!;
  if (admin.role !== 'super_admin' && photo.uploadedBy !== admin.uid) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const updateData: Record<string, unknown> = {};
  if (body.folder !== undefined) updateData.folder = body.folder;

  await db.collection('photos').doc(params.id).update(updateData);
  return NextResponse.json({ success: true });
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  const admin = await verifyAdmin(request);
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const photoDoc = await db.collection('photos').doc(params.id).get();
  if (!photoDoc.exists) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const photo = photoDoc.data()!;
  if (admin.role !== 'super_admin' && photo.uploadedBy !== admin.uid) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const accessToken = await getValidAccessToken();
    await fetch(`https://graph.microsoft.com/v1.0/me/drive/items/${photo.oneDriveItemId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  } catch {
    // Proceed even if OneDrive deletion fails (orphaned file)
  }

  await db.collection('photos').doc(params.id).delete();
  return NextResponse.json({ success: true });
}
