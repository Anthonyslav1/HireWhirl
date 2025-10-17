import { Router } from 'express';
import { requireAuth, AuthedRequest } from '../middleware/session';
import { searchLinkedIn, searchTwitter, searchWeb, searchTwitterAdvanced } from '../services/search';
import { getDbAdapter } from '../db';
import { extractRequirements } from '../services/openai';
import { asyncHandler, validate, validations } from '../middleware/security';
import { cacheMiddleware } from '../middleware/cache';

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
        try { r.requirements_json = await extractRequirements(r.raw_text); } catch {}
      }
    }

    // Persist
    const dbAdapter = getDbAdapter();
    const toRows = results.map((r: any) => ({ ...r, requirements_json: r.requirements_json ? JSON.stringify(r.requirements_json) : null }));
    
    for (const row of toRows) {
      await dbAdapter.prepare(
        `INSERT INTO job_posts (id, user_id, source, url, title, company, location, contact_email, raw_text, requirements_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE
         url=VALUES(url), title=VALUES(title), company=VALUES(company), location=VALUES(location), 
         contact_email=VALUES(contact_email), raw_text=VALUES(raw_text), requirements_json=VALUES(requirements_json)`
      ).run([row.id, row.user_id, row.source, row.url, row.title, row.company, row.location, row.contact_email, row.raw_text, row.requirements_json]);
    }

    res.json({ results });
}));

router.get('/recent', requireAuth, cacheMiddleware(5 * 60 * 1000), asyncHandler(async (req: AuthedRequest, res) => {
  const dbAdapter = getDbAdapter();
  const rows = await dbAdapter
    .prepare(
      `SELECT id, source, url, title, company, location, contact_email, SUBSTRING(raw_text,1,400) as text_preview, created_at
       FROM job_posts WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`
    )
    .all([req.userId]);
  res.json({ jobs: rows });
}));

router.get('/:id', requireAuth, cacheMiddleware(10 * 60 * 1000), asyncHandler(async (req: AuthedRequest, res) => {
  const dbAdapter = getDbAdapter();
  const row: any = await dbAdapter
    .prepare('SELECT * FROM job_posts WHERE id = ? AND user_id = ?')
    .get([req.params.id, req.userId]);
  if (!row) return res.status(404).json({ error: 'Not found' });
  res.json({ job: { ...row, requirements_json: row.requirements_json ? JSON.parse(row.requirements_json) : null } });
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
    const dbAdapter = getDbAdapter();
    const toRows = results.map((r: any) => ({ ...r, requirements_json: r.requirements_json ? JSON.stringify(r.requirements_json) : null }));
    for (const row of toRows) {
      await dbAdapter
        .prepare(
          `INSERT INTO job_posts (id, user_id, source, url, title, company, location, contact_email, raw_text, requirements_json)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE
           url=VALUES(url), title=VALUES(title), company=VALUES(company), location=VALUES(location),
           contact_email=VALUES(contact_email), raw_text=VALUES(raw_text), requirements_json=VALUES(requirements_json)`
        )
        .run([
          row.id,
          row.user_id,
          row.source,
          row.url,
          row.title,
          row.company,
          row.location,
          row.contact_email,
          row.raw_text,
          row.requirements_json,
        ]);
    }

    res.json({ results, nextCursor });
}));

export default router;
