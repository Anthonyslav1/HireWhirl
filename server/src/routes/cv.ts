import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { requireAuth, AuthedRequest } from '../middleware/session';
import { parseResume } from '../services/cv';
import { uid } from '../utils';
import { uploadLimiter, validateFileUpload, asyncHandler } from '../middleware/security';
import { invalidateUserCache } from '../middleware/cache';
import { Resume } from '../models';

const router = Router();

interface UploadRequest extends AuthedRequest {
  file?: Express.Multer.File;
}

const isServerless = !!process.env.VERCEL || !!process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.SERVERLESS === '1';
const uploadDir = isServerless ? path.join(os.tmpdir(), 'uploads') : path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req: any, _file: any, cb: (error: Error | null, destination: string) => void) => cb(null, uploadDir),
  filename: (_req: any, file: Express.Multer.File, cb: (error: Error | null, filename: string) => void) => {
    const safe = file.originalname.replace(/\s+/g, '_');
    cb(null, `${Date.now()}_${safe}`);
  },
});

// Vercel serverless body size limit is ~4.5MB; use a lower cap there
const serverlessLimit = 4 * 1024 * 1024; // 4MB
const upload = multer({ storage, limits: { fileSize: isServerless ? serverlessLimit : 10 * 1024 * 1024 } });

router.post('/upload', requireAuth, uploadLimiter, upload.single('file'), validateFileUpload, asyncHandler(async (req: UploadRequest, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  const absPath = req.file.path;
  const relPath = path.relative(process.cwd(), absPath).replace(/\\/g, '/');
  const text = await parseResume(absPath, req.file.mimetype);

  const id = uid();
  await Resume.create({
    _id: id,
    user_id: req.userId,
    original_filename: req.file.originalname,
    mime_type: req.file.mimetype,
    path: relPath,
    text_content: text
  });

  // Invalidate user cache after upload
  invalidateUserCache(req.userId!);

  res.json({
    id,
    original_filename: req.file.originalname,
    mime_type: req.file.mimetype,
    url: `/cv/download/${id}`, // Secure download URL
    text_preview: text.slice(0, 800),
  });
}));

router.get('/latest', requireAuth, async (req: AuthedRequest, res) => {
  const resume = await Resume.findOne({ user_id: req.userId })
    .sort({ created_at: -1 })
    .select('id original_filename mime_type path text_content created_at');

  if (resume && resume.text_content) {
    resume.text_content = resume.text_content.substring(0, 800);
  }

  res.json({ resume: resume || null });
});

router.get('/download/:id', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const resume = await Resume.findOne({ _id: req.params.id, user_id: req.userId });
    if (!resume) return res.status(404).json({ error: 'Resume not found' });

    // Determine absolute path safely
    const isServerless = !!process.env.VERCEL || !!process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.SERVERLESS === '1';
    let safePath = resume.path;

    // If path is relative, resolve it
    if (!path.isAbsolute(safePath)) {
      safePath = path.resolve(process.cwd(), safePath);
    }

    // Ensure file exists
    if (!fs.existsSync(safePath)) {
      // Fallback for serverless or moved files? 
      // In a real prod setup, use S3. For now, just 404.
      return res.status(404).json({ error: 'File not found on server' });
    }

    res.download(safePath, resume.original_filename);
  } catch (error) {
    res.status(500).json({ error: 'Download failed' });
  }
});

export default router;
