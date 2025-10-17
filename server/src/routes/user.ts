import { Router } from 'express';
import { requireAuth, AuthedRequest } from '../middleware/session';
import { getDbAdapter } from '../db';

const router = Router();

router.get('/me', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const dbAdapter = getDbAdapter();
    const user = await dbAdapter.prepare('SELECT id, email, name FROM users WHERE id = ?').get([req.userId]);
    const token = await dbAdapter.prepare('SELECT 1 FROM email_tokens WHERE user_id = ?').get([req.userId]);
    res.json({ user, emailConnected: !!token });
  } catch (e: any) {
    res.status(500).json({ error: e?.message || 'Failed' });
  }
});

router.get('/resume', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const dbAdapter = getDbAdapter();
    const resume = await dbAdapter
      .prepare(
        `SELECT id, original_filename, mime_type, path, SUBSTRING(text_content, 1, 500) as text_preview, created_at
         FROM resumes WHERE user_id = ? ORDER BY created_at DESC LIMIT 1`
      )
      .get([req.userId]);
    res.json({ resume });
  } catch (e: any) {
    res.status(500).json({ error: e?.message || 'Failed' });
  }
});

export default router;
