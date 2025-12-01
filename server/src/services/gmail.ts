import { google } from 'googleapis';
import { env } from '../config';
import { EmailToken } from '../models';
import { uid } from '../utils';

const SCOPES = [
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.compose',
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
  const updateData: any = {
    provider: 'google',
    access_token: tokens.access_token,
  };

  if (tokens.refresh_token) updateData.refresh_token = tokens.refresh_token;
  if (tokens.expiry_date) updateData.expiry_date = tokens.expiry_date;
  if (tokens.scope) updateData.scope = tokens.scope;
  if (tokens.token_type) updateData.token_type = tokens.token_type;

  await EmailToken.findOneAndUpdate(
    { _id: user_id },
    { $set: updateData },
    { upsert: true, new: true }
  );
}

export async function getUserOAuth(user_id: string) {
  const token = await EmailToken.findById(user_id);
  if (!token) return null;

  const oAuth2Client = createOAuthClient();
  oAuth2Client.setCredentials({
    access_token: token.access_token,
    refresh_token: token.refresh_token,
    expiry_date: token.expiry_date,
    scope: token.scope,
    token_type: token.token_type,
  });
  return oAuth2Client;
}

export function toBase64Url(str: string) {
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

export async function createDraft(params: {
  user_id: string;
  to: string;
  subject: string;
  body: string;
}): Promise<string> {
  const { user_id, to, subject, body } = params;
  const auth = await getUserOAuth(user_id);
  if (!auth) throw Object.assign(new Error('Email not connected'), { status: 400 });

  const fromEmail = await getUserEmailAddress(user_id);
  const lines: string[] = [];
  lines.push(`From: ${fromEmail}`);
  lines.push(`To: ${to}`);
  lines.push(`Subject: ${subject}`);
  lines.push('MIME-Version: 1.0');
  lines.push('Content-Type: text/plain; charset="UTF-8"');
  lines.push('');
  lines.push(body);

  const raw = toBase64Url(lines.join('\r\n'));
  const gmail = google.gmail({ version: 'v1', auth });
  const res = await gmail.users.drafts.create({
    userId: 'me',
    requestBody: {
      message: { raw }
    }
  });

  return res.data.id || '';
}

export async function updateDraft(params: {
  user_id: string;
  draft_id: string;
  to: string;
  subject: string;
  body: string;
}): Promise<string> {
  const { user_id, draft_id, to, subject, body } = params;
  const auth = await getUserOAuth(user_id);
  if (!auth) throw Object.assign(new Error('Email not connected'), { status: 400 });

  const fromEmail = await getUserEmailAddress(user_id);
  const lines: string[] = [];
  lines.push(`From: ${fromEmail}`);
  lines.push(`To: ${to}`);
  lines.push(`Subject: ${subject}`);
  lines.push('MIME-Version: 1.0');
  lines.push('Content-Type: text/plain; charset="UTF-8"');
  lines.push('');
  lines.push(body);

  const raw = toBase64Url(lines.join('\r\n'));
  const gmail = google.gmail({ version: 'v1', auth });
  const res = await gmail.users.drafts.update({
    userId: 'me',
    id: draft_id,
    requestBody: {
      message: { raw }
    }
  });

  return res.data.id || '';
}
