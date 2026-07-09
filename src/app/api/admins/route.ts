import { NextRequest, NextResponse } from 'next/server';
import { db, auth } from '@/lib/firebase';

export async function GET() {
  try {
    const snapshot = await db.collection('admins').get();
    const data = snapshot.docs.map(d => ({ uid: d.id, ...d.data() }));
    return NextResponse.json({ data });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch admins' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.text();
    let email = '';
    try { email = JSON.parse(body).email; } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }

    if (!email) return NextResponse.json({ error: 'กรุณากรอกอีเมล' }, { status: 400 });

    const fbUser = await auth.getUserByEmail(email);
    if (!fbUser) return NextResponse.json({ error: 'ไม่พบผู้ใช้นี้ในระบบ กรุณาให้คุณครูเข้าสู่ระบบก่อน' }, { status: 404 });

    const existing = await db.collection('admins').doc(fbUser.uid).get();
    if (existing.exists) return NextResponse.json({ error: 'คุณครูคนนี้เป็น Admin อยู่แล้ว' }, { status: 409 });

    await db.collection('admins').doc(fbUser.uid).set({
      uid: fbUser.uid,
      email: fbUser.email,
      displayName: fbUser.displayName || email,
      role: 'admin',
      addedBy: 'super_admin',
      addedAt: new Date().toISOString(),
    });

    return NextResponse.json({ success: true, uid: fbUser.uid });
  } catch (err: unknown) {
    const error = err as Error;
    if (error.message?.includes('auth/user-not-found')) {
      return NextResponse.json({ error: 'ไม่พบผู้ใช้นี้ในระบบ — ต้องให้คุณครูเข้าสู่ระบบด้วย Google ก่อน 1 ครั้ง' }, { status: 404 });
    }
    return NextResponse.json({ error: `เกิดข้อผิดพลาด: ${error.message}` }, { status: 500 });
  }
}
