import { Router } from 'express';
import { cookies } from '../config';
import { uid } from '../utils';
import { exchangeCodeForTokens, generateAuthUrl, saveUserTokens } from '../services/gmail';
import { google } from 'googleapis';
import { createOAuthClient } from '../services/gmail';
import { authLimiter, asyncHandler } from '../middleware/security';
import { logSecurityEvent } from '../middleware/logger';
import { User, Session, EmailToken } from '../models';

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

async function getOrCreateUser(email: string, name?: string): Promise<string> {
  let user = await User.findOne({ email });
  if (user) return user._id;

  user = await User.create({
    _id: uid(),
    email,
    name: name || undefined,
    provider: 'google'
  });
  return user._id;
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

  const userId = await getOrCreateUser(email, name || undefined);
  await saveUserTokens(userId, tokens);

  const sessionId = uid();
  await Session.create({
    _id: sessionId,
    user_id: userId
  });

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

    const sess = await Session.findById(sid);
    if (!sess) return res.status(401).json({ error: 'Invalid session' });

    const user = await User.findById(sess.user_id).select('id email name');
    const token = await EmailToken.findById(sess.user_id); // _id is user_id for EmailToken

    res.json({ user, emailConnected: !!token });
  } catch (e: any) {
    res.status(500).json({ error: e?.message || 'Failed' });
  }
});

router.post('/logout', asyncHandler(async (req, res) => {
  const sid = (req as any).cookies?.[cookies.sessionName];
  if (sid) {
    // Get user info before deleting session for logging
    const session = await Session.findById(sid);

    if (session) {
      await Session.deleteOne({ _id: sid });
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
