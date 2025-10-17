import { Router } from 'express';
import { cookies } from '../config';
import { getDbAdapter } from '../db';
import { uid } from '../utils';
import { exchangeCodeForTokens, generateAuthUrl, saveUserTokens } from '../services/gmail';
import { google } from 'googleapis';
import { createOAuthClient } from '../services/gmail';
import { authLimiter, asyncHandler } from '../middleware/security';
import { logSecurityEvent } from '../middleware/logger';

const router = Router();

router.get('/google', (_req, res) => {
  const url = generateAuthUrl();
  res.redirect(url);
});

function getUserOAuthFromTokens(tokens: any) {
  const client = createOAuthClient();
  client.setCredentials(tokens);
  return client;
}

async function getOrCreateUser(dbAdapter: ReturnType<typeof getDbAdapter>, email: string, name?: string): Promise<string> {
  const row = await dbAdapter.prepare('SELECT id FROM users WHERE email = ?').get([email]) as { id?: string } | undefined;
  if (row?.id) return row.id;
  const id = uid();
  await dbAdapter.prepare('INSERT INTO users (id, email, name, provider) VALUES (?, ?, ?, ?)').run([id, email, name || null, 'google']);
  return id;
}

router.get('/google/callback', authLimiter, asyncHandler(async (req, res) => {
  const code = req.query.code as string;
  if (!code) return res.status(400).send('Missing code');

    const tokens = await exchangeCodeForTokens(code);

    // Get user info
    const auth = getUserOAuthFromTokens(tokens);
    const oauth2 = google.oauth2({ version: 'v2', auth });
    const info = await oauth2.userinfo.get();
    const email = info.data.email;
    const name = info.data.name;
    if (!email) return res.status(400).send('Unable to get email');

    const dbAdapter = getDbAdapter();
    const userId = await getOrCreateUser(dbAdapter, email, name || undefined);
    await saveUserTokens(userId, tokens);

    const sessionId = uid();
    await dbAdapter.prepare('INSERT INTO sessions (id, user_id) VALUES (?, ?)').run([sessionId, userId]);

    res.cookie(cookies.sessionName, sessionId, {
      httpOnly: true,
      secure: cookies.secure,
      sameSite: cookies.sameSite,
      domain: cookies.domain,
      maxAge: 1000 * 60 * 60 * 24 * 30, // 30 days
    });

    // Log successful authentication
    logSecurityEvent('user_login', { userId, email, ip: req.ip });

    // Redirect back to frontend app
    const appUrl = process.env.APP_URL || 'http://localhost:5173';
    res.redirect(appUrl);
}));

router.get('/me', async (req, res) => {
  try {
    const sid = (req as any).cookies?.[cookies.sessionName];
    if (!sid) return res.status(401).json({ error: 'Not authenticated' });
    const dbAdapter = getDbAdapter();
    const sess = await dbAdapter.prepare('SELECT user_id FROM sessions WHERE id = ?').get([sid]) as { user_id?: string } | undefined;
    if (!sess?.user_id) return res.status(401).json({ error: 'Invalid session' });
    const user = await dbAdapter.prepare('SELECT id, email, name FROM users WHERE id = ?').get([sess.user_id]);
    const token = await dbAdapter.prepare('SELECT 1 FROM email_tokens WHERE user_id = ?').get([sess.user_id]);
    res.json({ user, emailConnected: !!token });
  } catch (e: any) {
    res.status(500).json({ error: e?.message || 'Failed' });
  }
});

router.post('/logout', asyncHandler(async (req, res) => {
  const sid = (req as any).cookies?.[cookies.sessionName];
  if (sid) {
    const dbAdapter = getDbAdapter();
    
    // Get user info before deleting session for logging
    const session = await dbAdapter.prepare('SELECT user_id FROM sessions WHERE id = ?').get([sid]) as any;
    
    await dbAdapter.prepare('DELETE FROM sessions WHERE id = ?').run([sid]);
    
    if (session?.user_id) {
      logSecurityEvent('user_logout', { userId: session.user_id, ip: req.ip });
    }
  }
  res.clearCookie(cookies.sessionName, {
    httpOnly: true,
    secure: cookies.secure,
    sameSite: cookies.sameSite,
    domain: cookies.domain,
  });
  res.json({ ok: true });
}));

export default router;
