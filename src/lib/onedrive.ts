import { db, firebaseAdmin } from './firebase';
import { encrypt, decrypt } from './encrypt';

interface TokenDoc {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

export async function getStoredTokens(): Promise<TokenDoc | null> {
  const doc = await db.collection('tokens').doc('onedrive').get();
  if (!doc.exists) return null;
  const data = doc.data()!;
  return {
    accessToken: decrypt(data.accessToken),
    refreshToken: decrypt(data.refreshToken),
    expiresAt: data.expiresAt,
  };
}

export async function saveTokens(tokens: { accessToken: string; refreshToken: string; expiresIn: number }) {
  await db.collection('tokens').doc('onedrive').set({
    accessToken: encrypt(tokens.accessToken),
    refreshToken: encrypt(tokens.refreshToken),
    expiresAt: Date.now() + tokens.expiresIn * 1000,
    updatedAt: firebaseAdmin.firestore.FieldValue.serverTimestamp(),
  });
}

export async function getValidAccessToken(): Promise<string> {
  let tokens = await getStoredTokens();
  if (!tokens) throw new Error('OneDrive not connected');

  if (Date.now() >= tokens.expiresAt) {
    tokens = await refreshAccessToken(tokens.refreshToken);
  }

  return tokens.accessToken;
}

async function refreshAccessToken(refreshToken: string): Promise<TokenDoc> {
  const response = await fetch('https://login.microsoftonline.com/common/oauth2/v2.0/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.MICROSOFT_CLIENT_ID!,
      client_secret: process.env.MICROSOFT_CLIENT_SECRET!,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(`Failed to refresh token: ${data.error_description || response.statusText}`);
  }

  const newTokens = {
    accessToken: data.access_token,
    refreshToken: data.refresh_token || refreshToken,
    expiresIn: data.expires_in,
  };

  await saveTokens(newTokens);
  return {
    accessToken: newTokens.accessToken,
    refreshToken: newTokens.refreshToken,
    expiresAt: Date.now() + newTokens.expiresIn * 1000,
  };
}
