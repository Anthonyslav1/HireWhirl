import { google } from 'googleapis';
import { env } from '../config';
import { getDb } from '../db';
import { TokenRecord } from '../types';
import { uid } from '../utils';

const SCOPES = [
  'https://www.googleapis.com/auth/gmail.send',
  'openid',
  'email',
  'profile',
];

export function createOAuthClient() {
  return new google.auth.OAuth2({
    clientId: env.GOOGLE_CLIENT_ID,
    clientSecret: env.GOOGLE_CLIENT_SECRET,
    redirectUri: env.GOOGLE_REDIRECT_URI,
  });
}

export function generateAuthUrl(state?: string) {
  const oAuth2Client = createOAuthClient();
  return oAuth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    prompt: 'consent',
    state,
  });
}

export async function exchangeCodeForTokens(code: string) {
  const oAuth2Client = createOAuthClient();
  const { tokens } = await oAuth2Client.getToken(code);
  return tokens;
}

export async function saveUserTokens(user_id: string, tokens: any) {
  const db = getDb();
  const rec: TokenRecord = {
    user_id,
    provider: 'google',
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    expiry_date: tokens.expiry_date,
    scope: tokens.scope,
    token_type: tokens.token_type,
  };
  // MySQL syntax for upsert
  await db.execute(
    `INSERT INTO email_tokens (user_id, provider, access_token, refresh_token, expiry_date, scope, token_type)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
      access_token=VALUES(access_token),
      refresh_token=COALESCE(VALUES(refresh_token), email_tokens.refresh_token),
      expiry_date=VALUES(expiry_date),
      scope=VALUES(scope),
      token_type=VALUES(token_type)`,
    [rec.user_id, rec.provider, rec.access_token, rec.refresh_token, rec.expiry_date, rec.scope, rec.token_type]
  );
}

export async function getUserOAuth(user_id: string) {
  const db = getDb();
  const [rows] = await db.execute('SELECT * FROM email_tokens WHERE user_id = ?', [user_id]);
  const row = Array.isArray(rows) && rows.length > 0 ? rows[0] as TokenRecord : undefined;
  if (!row) return null;
  const oAuth2Client = createOAuthClient();
  oAuth2Client.setCredentials({
    access_token: row.access_token,
    refresh_token: row.refresh_token,
    expiry_date: row.expiry_date,
    scope: row.scope,
    token_type: row.token_type,
  });
  return oAuth2Client;
}

function toBase64Url(str: string) {
  return Buffer.from(str).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function sendEmail(params: {
  user_id: string;
  fromEmail: string;
  toEmail: string;
  subject: string;
  text: string;
  attachments?: Array<{ filename: string; mimeType: string; content: Buffer }>;
}) {
  const { user_id, fromEmail, toEmail, subject, text, attachments = [] } = params;
  const auth = await getUserOAuth(user_id);
  if (!auth) throw Object.assign(new Error('Email not connected'), { status: 400 });

  const boundary = 'mixed_' + uid();
  const lines: string[] = [];
  lines.push(`From: ${fromEmail}`);
  lines.push(`To: ${toEmail}`);
  lines.push(`Subject: ${subject}`);
  lines.push('MIME-Version: 1.0');
  if (attachments.length > 0) {
    lines.push(`Content-Type: multipart/mixed; boundary=${boundary}`);
    lines.push('');
    // Text part
    lines.push(`--${boundary}`);
    lines.push('Content-Type: text/plain; charset="UTF-8"');
    lines.push('Content-Transfer-Encoding: 7bit');
    lines.push('');
    lines.push(text);
    // Attachments
    for (const a of attachments) {
      lines.push(`--${boundary}`);
      lines.push(`Content-Type: ${a.mimeType}; name="${a.filename}"`);
      lines.push('Content-Transfer-Encoding: base64');
      lines.push(`Content-Disposition: attachment; filename="${a.filename}"`);
      lines.push('');
      lines.push(a.content.toString('base64'));
    }
    lines.push(`--${boundary}--`);
  } else {
    lines.push('Content-Type: text/plain; charset="UTF-8"');
    lines.push('');
    lines.push(text);
  }

  const raw = toBase64Url(lines.join('\r\n'));
  const gmail = google.gmail({ version: 'v1', auth });
  const res = await gmail.users.messages.send({ userId: 'me', requestBody: { raw } });
  return res.data;
}

export async function getUserEmailAddress(user_id: string): Promise<string> {
  const auth = await getUserOAuth(user_id);
  if (!auth) throw Object.assign(new Error('Email not connected'), { status: 400 });
  const gmail = google.gmail({ version: 'v1', auth });
  const prof = await gmail.users.getProfile({ userId: 'me' });
  return prof.data.emailAddress || '';
}
