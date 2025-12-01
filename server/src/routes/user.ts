import { Router } from 'express';
import { requireAuth, AuthedRequest } from '../middleware/session';
import { User, EmailToken, Resume } from '../models';

const router = Router();

router.get('/me', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const user = await User.findById(req.userId).select('id email name');
    const token = await EmailToken.findById(req.userId);
    res.json({ user, emailConnected: !!token });
  } catch (e: any) {
    res.status(500).json({ error: e?.message || 'Failed' });
  }
});

router.get('/resume', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const resume = await Resume.findOne({ user_id: req.userId })
      .sort({ created_at: -1 })
      .select('id original_filename mime_type path text_content created_at');

    if (resume && resume.text_content) {
      resume.text_content = resume.text_content.substring(0, 500);
    }

    res.json({ resume });
  } catch (e: any) {
    res.status(500).json({ error: e?.message || 'Failed' });
  }
});

export default router;
