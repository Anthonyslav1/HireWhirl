import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { requireAuth, AuthedRequest } from '../middleware/session';
import { parseResume } from '../services/cv';
import { getDbAdapter } from '../db';
import { uid } from '../utils';
import { uploadLimiter, validateFileUpload, asyncHandler } from '../middleware/security';
import { invalidateUserCache } from '../middleware/cache';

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

    const dbAdapter = getDbAdapter();
    const id = uid();
    await dbAdapter.prepare(
      `INSERT INTO resumes (id, user_id, original_filename, mime_type, path, text_content) VALUES (?,?,?,?,?,?)`
    ).run([id, req.userId, req.file.originalname, req.file.mimetype, relPath, text]);

    // Invalidate user cache after upload
    invalidateUserCache(req.userId!);

    res.json({
      id,
      original_filename: req.file.originalname,
      mime_type: req.file.mimetype,
      url: `/${relPath}`,
      text_preview: text.slice(0, 800),
    });
}));

router.get('/latest', requireAuth, async (req: AuthedRequest, res) => {
  const dbAdapter = getDbAdapter();
  const row = await dbAdapter
    .prepare(
      `SELECT id, original_filename, mime_type, path, SUBSTRING(text_content, 1, 800) as text_preview, created_at
       FROM resumes WHERE user_id = ? ORDER BY created_at DESC LIMIT 1`
    )
    .get([req.userId]);
  res.json({ resume: row || null });
});

export default router;
