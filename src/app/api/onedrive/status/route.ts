export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';

export async function GET() {
  const doc = await db.collection('tokens').doc('onedrive').get();
  return NextResponse.json({ connected: doc.exists });
}
