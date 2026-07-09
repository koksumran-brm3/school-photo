import { NextResponse } from 'next/server';

export async function GET() {
  const clientId = process.env.MICROSOFT_CLIENT_ID;
  const redirectUri = process.env.MICROSOFT_REDIRECT_URI;

  const url = new URL('https://login.microsoftonline.com/common/oauth2/v2.0/authorize');
  url.searchParams.set('client_id', clientId!);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('redirect_uri', redirectUri!);
  url.searchParams.set('scope', 'Files.ReadWrite.All offline_access');
  url.searchParams.set('response_mode', 'query');

  return NextResponse.json({ url: url.toString() });
}
