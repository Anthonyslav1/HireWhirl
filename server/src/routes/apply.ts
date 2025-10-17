import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { requireAuth, AuthedRequest } from '../middleware/session';
import { getDbAdapter } from '../db';
import { draftCoverLetter } from '../services/openai';
import { getUserEmailAddress, sendEmail } from '../services/gmail';
import { aiLimiter, asyncHandler, validate, validations } from '../middleware/security';

const router = Router();

router.post('/preview', requireAuth, aiLimiter, validate([
  validations.jobPostId,
  validations.style,
]), asyncHandler(async (req: AuthedRequest, res) => {
  const { job_post_id, jobTitle, company, style } = req.body as {
      job_post_id?: string;
      jobTitle?: string;
      company?: string;
      style?: 'formal' | 'friendly' | 'concise' | 'enthusiastic';
    };

    const dbAdapter = getDbAdapter();
    const resume = await dbAdapter
      .prepare('SELECT id, path, text_content FROM resumes WHERE user_id = ? ORDER BY created_at DESC LIMIT 1')
      .get([req.userId as string]) as { id: string; path: string; text_content: string } | undefined;
    if (!resume) return res.status(400).json({ error: 'Please upload your CV first.' });

    let job: any = null;
    if (job_post_id) {
      job = await dbAdapter.prepare('SELECT * FROM job_posts WHERE id = ? AND user_id = ?').get([job_post_id, req.userId]);
      if (!job) return res.status(404).json({ error: 'Job post not found' });
      if (job.requirements_json && typeof job.requirements_json === 'string') {
        try { job.requirements_json = JSON.parse(job.requirements_json); } catch {}
      }
    }

    const applicant = await dbAdapter
      .prepare('SELECT id, email, name FROM users WHERE id = ?')
      .get([req.userId]) as { id: string; email: string; name?: string };

    const coverText = await draftCoverLetter({
      jobTitle: jobTitle || job?.title,
      company: company || job?.company,
      jobRequirements: job?.requirements_json || undefined,
      jobText: job?.raw_text || undefined,
      resumeText: resume.text_content || '',
      applicant: { name: applicant?.name, email: applicant?.email },
      style,
    });

    res.json({ coverText });
}));

router.post('/', requireAuth, aiLimiter, validate([
  validations.jobPostId,
  validations.toEmail,
  validations.style,
]), asyncHandler(async (req: AuthedRequest, res) => {
  const { job_post_id, toEmail, jobTitle, company, style } = req.body as {
      job_post_id?: string;
      toEmail?: string;
      jobTitle?: string;
      company?: string;
      style?: 'formal' | 'friendly' | 'concise' | 'enthusiastic';
    };

    const dbAdapter = getDbAdapter();

    // Get latest resume for user
    const resume = await dbAdapter
      .prepare('SELECT id, path, text_content FROM resumes WHERE user_id = ? ORDER BY created_at DESC LIMIT 1')
      .get([req.userId as string]) as { id: string; path: string; text_content: string } | undefined;
    if (!resume) return res.status(400).json({ error: 'Please upload your CV first.' });

    let job: any = null;
    if (job_post_id) {
      job = await dbAdapter.prepare('SELECT * FROM job_posts WHERE id = ? AND user_id = ?').get([job_post_id, req.userId]);
      if (!job) return res.status(404).json({ error: 'Job post not found' });
      if (job.requirements_json && typeof job.requirements_json === 'string') {
        try { job.requirements_json = JSON.parse(job.requirements_json); } catch {}
      }
    }

    const applicant = await dbAdapter
      .prepare('SELECT id, email, name FROM users WHERE id = ?')
      .get([req.userId]) as { id: string; email: string; name?: string };

    const coverText = await draftCoverLetter({
      jobTitle: jobTitle || job?.title,
      company: company || job?.company,
      jobRequirements: job?.requirements_json || undefined,
      jobText: job?.raw_text || undefined,
      resumeText: resume.text_content || '',
      applicant: { name: applicant?.name, email: applicant?.email },
      style,
    });

    const from = await getUserEmailAddress(req.userId!);
    const to = toEmail || job?.contact_email;
    if (!to) return res.status(400).json({ error: 'No contact email found. Provide toEmail.' });

    const absResumePath = path.isAbsolute(resume.path) ? resume.path : path.join(process.cwd(), resume.path);
    const filename = path.basename(absResumePath);
    const mimeType = filename.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream';
    const attachment = { filename, mimeType, content: fs.readFileSync(absResumePath) };

    const subject = `Application for ${jobTitle || job?.title || 'the role'} - ${applicant?.name || 'Candidate'}`;

    const sent = await sendEmail({
      user_id: req.userId!,
      fromEmail: from,
      toEmail: to,
      subject,
      text: coverText,
      attachments: [attachment],
    });

    const appId = (sent as any)?.id || `${Date.now()}`;
    await dbAdapter.prepare(
      `INSERT INTO applications (id, user_id, job_post_id, resume_id, cover_letter, sent_via, status)
       VALUES (?, ?, ?, ?, ?, 'email', 'sent')`
    ).run([appId, req.userId, job_post_id || null, resume.id, coverText]);

    res.json({ ok: true, id: appId, to, subject });
}));

export default router;
