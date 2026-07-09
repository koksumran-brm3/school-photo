import { NextRequest, NextResponse } from 'next/server';
import { getValidAccessToken } from '@/lib/onedrive';

export async function GET(request: NextRequest) {
  const secret = request.headers.get('x-cron-secret');
  if (secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const token = await getValidAccessToken();
    return NextResponse.json({ status: 'ok', refreshed: true });
  } catch (e: any) {
    return NextResponse.json({ status: 'failed', error: e.message }, { status: 500 });
  }
}
