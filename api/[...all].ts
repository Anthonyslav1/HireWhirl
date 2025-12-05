import type { VercelRequest, VercelResponse } from '@vercel/node';
import serverless from 'serverless-http';
import app, { ensureInit } from '../server/src/app';

let cachedHandler: any;

export default async function handler(req: VercelRequest, res: VercelResponse) {
    if (!cachedHandler) {
        await ensureInit();
        cachedHandler = serverless(app);
    }
    return cachedHandler(req as any, res as any);
}
