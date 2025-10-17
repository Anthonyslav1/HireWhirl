import type { VercelRequest, VercelResponse } from '@vercel/node';
import serverless from 'serverless-http';
import app, { ensureInit } from '../src/app';

let cachedHandler: any;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!cachedHandler) {
    await ensureInit();
    cachedHandler = serverless(app);
  }
  // Strip the /api base so Express routes like /jobs work
  const origUrl = req.url || '';
  if (origUrl.startsWith('/api')) {
    (req as any).url = origUrl.slice(4) || '/';
  }
  return cachedHandler(req as any, res as any);
}
