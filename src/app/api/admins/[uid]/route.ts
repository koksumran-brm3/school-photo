import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/firebase';

export async function DELETE(_request: NextRequest, { params }: { params: { uid: string } }) {
  await db.collection('admins').doc(params.uid).delete();
  return NextResponse.json({ success: true });
}
