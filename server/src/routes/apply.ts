import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { requireAuth, AuthedRequest } from '../middleware/session';
import { draftCoverLetter } from '../services/gemini';
import { getUserEmailAddress, sendEmail } from '../services/gmail';
import { aiLimiter, asyncHandler, validate, validations } from '../middleware/security';
import { Application, JobPost, Resume, User } from '../models';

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

  const resume = await Resume.findOne({ user_id: req.userId })
    .sort({ created_at: -1 })
    .select('_id path text_content');

  if (!resume) return res.status(400).json({ error: 'Please upload your CV first.' });

  let job: any = null;
  if (job_post_id) {
    job = await JobPost.findOne({ _id: job_post_id, user_id: req.userId });
    if (!job) return res.status(404).json({ error: 'Job post not found' });

    const jobObj = job.toObject();
    if (jobObj.requirements_json && typeof jobObj.requirements_json === 'string') {
      try { jobObj.requirements_json = JSON.parse(jobObj.requirements_json); } catch { }
    }
    job = jobObj;
  }

  const applicant = await User.findById(req.userId).select('id email name');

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

  // Get latest resume for user
  const resume = await Resume.findOne({ user_id: req.userId })
    .sort({ created_at: -1 })
    .select('_id path text_content');

  if (!resume) return res.status(400).json({ error: 'Please upload your CV first.' });

  let job: any = null;
  if (job_post_id) {
    job = await JobPost.findOne({ _id: job_post_id, user_id: req.userId });
    if (!job) return res.status(404).json({ error: 'Job post not found' });

    const jobObj = job.toObject();
    if (jobObj.requirements_json && typeof jobObj.requirements_json === 'string') {
      try { jobObj.requirements_json = JSON.parse(jobObj.requirements_json); } catch { }
    }
    job = jobObj;
  }

  const applicant = await User.findById(req.userId).select('id email name');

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

  // Security Fix: Prevent Open Mail Relay
  // If applying to a specific job post, force use of that job's contact email.
  // User cannot override destination email for saved jobs.
  let to = job?.contact_email;

  if (!job_post_id) {
    // Only allow manual toEmail if this is a "cold" application (no job post ID)
    to = toEmail;
  }

  if (!to) return res.status(400).json({ error: 'No contact email found. If applying manually, provide toEmail.' });

  const absResumePath = path.isAbsolute(resume.path) ? resume.path : path.join(process.cwd(), resume.path);
  const filename = path.basename(absResumePath);

  // Enhanced MIME type detection
  let mimeType = 'application/octet-stream';
  const ext = filename.toLowerCase().split('.').pop();
  switch (ext) {
    case 'pdf':
      mimeType = 'application/pdf';
      break;
    case 'doc':
      mimeType = 'application/msword';
      break;
    case 'docx':
      mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      break;
    case 'txt':
      mimeType = 'text/plain';
      break;
  }

  // Read file with error handling
  let fileContent: Buffer;
  try {
    fileContent = fs.readFileSync(absResumePath);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to read resume file. Please re-upload your CV.' });
  }

  const attachment = { filename, mimeType, content: fileContent };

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

  await Application.create({
    _id: appId,
    user_id: req.userId,
    job_post_id: job_post_id || undefined, // Mongoose handles undefined by not setting field if not required, but here we might want null or omit
    resume_id: resume._id,
    cover_letter: coverText,
    sent_via: 'email',
    status: 'sent'
  });

  res.json({ ok: true, id: appId, to, subject });
}));

export default router;
