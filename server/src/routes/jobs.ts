import { Router } from 'express';
import { requireAuth, AuthedRequest } from '../middleware/session';
import { searchLinkedIn, searchTwitter, searchWeb, searchTwitterAdvanced, searchPersonalPosts } from '../services/search';
import { extractRequirements } from '../services/gemini';
import { asyncHandler, validate, validations } from '../middleware/security';
import { cacheMiddleware } from '../middleware/cache';
import { JobPost } from '../models';

const router = Router();

router.post('/search', requireAuth, validate([
  validations.query,
  validations.sources,
]), asyncHandler(async (req: AuthedRequest, res) => {
  const { query, sources } = req.body as { query?: string; sources?: Array<'linkedin' | 'twitter' | 'web'> };
  const set = new Set(sources && sources.length ? sources : ['linkedin', 'twitter', 'web']);

  const tasks: Promise<any[]>[] = [];
  if (set.has('linkedin')) tasks.push(searchLinkedIn(query, req.userId!));
  if (set.has('twitter')) tasks.push(searchTwitter(query, req.userId!));
  if (set.has('web')) tasks.push(searchWeb(query, req.userId!));

  const resultsNested = await Promise.all(tasks);
  const results = resultsNested.flat();

  // Enrich with requirements (best effort)
  for (const r of results) {
    if (!r.requirements_json && r.raw_text) {
      try { r.requirements_json = await extractRequirements(r.raw_text); } catch { }
    }
  }

  // Persist
  for (const r of results) {
    const jobData = {
      user_id: req.userId,
      source: r.source,
      url: r.url,
      title: r.title,
      company: r.company,
      location: r.location,
      contact_email: r.contact_email,
      raw_text: r.raw_text,
      requirements_json: r.requirements_json ? JSON.stringify(r.requirements_json) : null
    };

    // Upsert based on URL if present, otherwise create new
    if (r.url) {
      await JobPost.findOneAndUpdate(
        { user_id: req.userId, url: r.url },
        { $set: jobData },
        { upsert: true, new: true }
      );
    } else {
      await JobPost.create(jobData);
    }
  }

  res.json({ results });
}));

router.get('/recent', requireAuth, cacheMiddleware(5 * 60 * 1000), asyncHandler(async (req: AuthedRequest, res) => {
  const jobs = await JobPost.find({ user_id: req.userId })
    .sort({ created_at: -1 })
    .limit(50)
    .select('id source url title company location contact_email raw_text created_at');

  // Create text preview manually since we don't have SQL SUBSTRING
  const jobsWithPreview = jobs.map(job => {
    const jobObj = job.toObject();
    if (jobObj.raw_text) {
      (jobObj as any).text_preview = jobObj.raw_text.substring(0, 400);
      delete jobObj.raw_text;
    }
    return jobObj;
  });

  res.json({ jobs: jobsWithPreview });
}));

router.get('/:id', requireAuth, cacheMiddleware(10 * 60 * 1000), asyncHandler(async (req: AuthedRequest, res) => {
  const job = await JobPost.findOne({ _id: req.params.id, user_id: req.userId });
  if (!job) return res.status(404).json({ error: 'Not found' });

  const jobObj = job.toObject();
  if (jobObj.requirements_json) {
    try {
      (jobObj as any).requirements_json = JSON.parse(jobObj.requirements_json);
    } catch { }
  }

  res.json({ job: jobObj });
}));

router.post('/twitter/advanced', requireAuth, validate([
  validations.query,
]), asyncHandler(async (req: AuthedRequest, res) => {
  const {
    query,
    queryType,
    since,
    until,
    lang,
    minLikes,
    minRetweets,
    minReplies,
    location,
    radius,
    synonymsTerms,
    synonymsPerTerm,
    includeJobFilters,
    cursor,
  } = req.body || {};

  if (!query || !query.trim()) return res.status(400).json({ error: 'Query is required' });

  const { results, nextCursor } = await searchTwitterAdvanced({
    user_id: req.userId!,
    query,
    queryType,
    since,
    until,
    lang,
    minLikes,
    minRetweets,
    minReplies,
    location,
    radius,
    synonymsTerms,
    synonymsPerTerm,
    includeJobFilters,
    cursor,
  });

  // Persist
  for (const r of results) {
    const jobData = {
      user_id: req.userId,
      source: r.source,
      url: r.url,
      title: r.title,
      company: r.company,
      location: r.location,
      contact_email: r.contact_email,
      raw_text: r.raw_text,
      requirements_json: r.requirements_json ? JSON.stringify(r.requirements_json) : null
    };

    if (r.url) {
      await JobPost.findOneAndUpdate(
        { user_id: req.userId, url: r.url },
        { $set: jobData },
        { upsert: true, new: true }
      );
    } else {
      await JobPost.create(jobData);
    }
  }

  res.json({ results, nextCursor });
}));

// GET /jobs/personal-posts - Search for personal posts from individuals
router.get('/personal-posts', requireAuth, validate([
  validations.query,
]), asyncHandler(async (req: AuthedRequest, res) => {
  const { query } = req.query as { query?: string };
  if (!query) return res.status(400).json({ error: 'Query parameter is required' });

  const results = await searchPersonalPosts(query, req.userId!);

  // Enrich with requirements (best effort)
  for (const r of results) {
    if (!r.requirements_json && r.raw_text) {
      try { r.requirements_json = await extractRequirements(r.raw_text); } catch { }
    }
  }

  res.json({ results });
}));

export default router;
