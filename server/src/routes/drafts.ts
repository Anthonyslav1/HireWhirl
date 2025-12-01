import { Router } from 'express';
import { requireAuth } from '../middleware/session';
import { asyncHandler, aiLimiter } from '../middleware/security';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { Draft, JobPost, EmailToken } from '../models';
import * as gmailService from '../services/gmail';

const router = Router();

// Validation schemas
const createDraftSchema = z.object({
  job_post_id: z.string().optional(),
  title: z.string().min(1, 'Title is required'),
  to_email: z.string().email().optional(),
  style: z.enum(['formal', 'friendly', 'concise', 'enthusiastic']).optional(),
  cover_letter: z.string().optional(),
});

const updateDraftSchema = createDraftSchema.partial().extend({
  id: z.string().uuid(),
});

// GET /drafts - List all drafts for user
router.get('/', requireAuth, asyncHandler(async (req: any, res) => {
  const drafts = await Draft.find({ user_id: req.userId })
    .sort({ updated_at: -1 })
    .populate('job_post_id', 'title company');

  // Transform to match previous format
  const formattedDrafts = drafts.map(d => {
    const obj = d.toObject();
    if (obj.job_post_id && typeof obj.job_post_id === 'object') {
      const job = obj.job_post_id as any;
      (obj as any).job_title = job.title;
      (obj as any).job_company = job.company;
      (obj as any).job_post_id = job._id;
    }
    return obj;
  });

  res.json({ drafts: formattedDrafts });
}));

// GET /drafts/:id - Get specific draft
router.get('/:id', requireAuth, asyncHandler(async (req: any, res) => {
  const { id } = req.params;

  const draft = await Draft.findOne({ _id: id, user_id: req.userId })
    .populate('job_post_id', 'title company');

  if (!draft) {
    return res.status(404).json({ error: 'Draft not found' });
  }

  const obj = draft.toObject();
  if (obj.job_post_id && typeof obj.job_post_id === 'object') {
    const job = obj.job_post_id as any;
    (obj as any).job_title = job.title;
    (obj as any).job_company = job.company;
    (obj as any).job_post_id = job._id;
  }

  res.json({ draft: obj });
}));

// POST /drafts - Create new draft
router.post('/', requireAuth, aiLimiter, asyncHandler(async (req: any, res) => {
  const validation = createDraftSchema.safeParse(req.body);
  if (!validation.success) {
    return res.status(400).json({
      error: 'Validation failed',
      details: validation.error.errors
    });
  }

  const { job_post_id, title, to_email, style = 'formal', cover_letter = '' } = validation.data;
  const id = uuidv4();

  // Verify job_post_id belongs to user if provided
  if (job_post_id) {
    const job = await JobPost.findOne({ _id: job_post_id, user_id: req.userId });
    if (!job) {
      return res.status(404).json({ error: 'Job post not found' });
    }
  }

  // Check if user has Gmail connected and create Gmail draft
  let gmail_draft_id: string | undefined;
  const emailToken = await EmailToken.findById(req.userId);
  if (emailToken && to_email && cover_letter) {
    try {
      gmail_draft_id = await gmailService.createDraft({
        user_id: req.userId,
        to: to_email,
        subject: title,
        body: cover_letter
      });
    } catch (error: any) {
      console.error('Failed to create Gmail draft:', error.message);
      // Continue without Gmail draft - we don't want to fail the entire operation
    }
  }

  await Draft.create({
    _id: id,
    user_id: req.userId,
    job_post_id: job_post_id || undefined,
    title,
    to_email,
    style,
    cover_letter,
    gmail_draft_id
  });

  const draft = await Draft.findById(id).populate('job_post_id', 'title company');

  const obj = draft!.toObject();
  if (obj.job_post_id && typeof obj.job_post_id === 'object') {
    const job = obj.job_post_id as any;
    (obj as any).job_title = job.title;
    (obj as any).job_company = job.company;
    (obj as any).job_post_id = job._id;
  }

  res.status(201).json({ draft: obj });
}));

// PUT /drafts/:id - Update existing draft
router.put('/:id', requireAuth, aiLimiter, asyncHandler(async (req: any, res) => {
  const { id } = req.params;
  const validation = updateDraftSchema.safeParse({ ...req.body, id });
  if (!validation.success) {
    return res.status(400).json({
      error: 'Validation failed',
      details: validation.error.errors
    });
  }

  const { job_post_id, title, to_email, style, cover_letter } = validation.data;

  // Check if draft exists and belongs to user
  const existingDraft = await Draft.findOne({ _id: id, user_id: req.userId });
  if (!existingDraft) {
    return res.status(404).json({ error: 'Draft not found' });
  }

  // Verify job_post_id belongs to user if provided
  if (job_post_id) {
    const job = await JobPost.findOne({ _id: job_post_id, user_id: req.userId });
    if (!job) {
      return res.status(404).json({ error: 'Job post not found' });
    }
  }

  const updates: any = {};
  if (title !== undefined) updates.title = title;
  if (to_email !== undefined) updates.to_email = to_email;
  if (style !== undefined) updates.style = style;
  if (cover_letter !== undefined) updates.cover_letter = cover_letter;
  if (job_post_id !== undefined) updates.job_post_id = job_post_id;

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ error: 'No fields to update' });
  }

  // Check if user has Gmail connected and update/create Gmail draft
  const emailToken = await EmailToken.findById(req.userId);
  if (emailToken) {
    const currentTo = to_email !== undefined ? to_email : existingDraft.to_email;
    const currentTitle = title !== undefined ? title : existingDraft.title;
    const currentBody = cover_letter !== undefined ? cover_letter : existingDraft.cover_letter;

    if (currentTo && currentBody) {
      try {
        if (existingDraft.gmail_draft_id) {
          // Update existing Gmail draft
          await gmailService.updateDraft({
            user_id: req.userId,
            draft_id: existingDraft.gmail_draft_id,
            to: currentTo,
            subject: currentTitle,
            body: currentBody
          });
        } else {
          // Create new Gmail draft if it doesn't exist
          const gmail_draft_id = await gmailService.createDraft({
            user_id: req.userId,
            to: currentTo,
            subject: currentTitle,
            body: currentBody
          });
          updates.gmail_draft_id = gmail_draft_id;
        }
      } catch (error: any) {
        console.error('Failed to sync Gmail draft:', error.message);
        // Continue without Gmail sync - we don't want to fail the entire operation
      }
    }
  }

  const draft = await Draft.findOneAndUpdate(
    { _id: id, user_id: req.userId },
    { $set: updates },
    { new: true }
  ).populate('job_post_id', 'title company');

  const obj = draft!.toObject();
  if (obj.job_post_id && typeof obj.job_post_id === 'object') {
    const job = obj.job_post_id as any;
    (obj as any).job_title = job.title;
    (obj as any).job_company = job.company;
    (obj as any).job_post_id = job._id;
  }

  res.json({ draft: obj });
}));

// DELETE /drafts/:id - Delete draft
router.delete('/:id', requireAuth, asyncHandler(async (req: any, res) => {
  const { id } = req.params;

  const result = await Draft.deleteOne({ _id: id, user_id: req.userId });

  if (result.deletedCount === 0) {
    return res.status(404).json({ error: 'Draft not found' });
  }

  res.json({ success: true });
}));

export default router;
