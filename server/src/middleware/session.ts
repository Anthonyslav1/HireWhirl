import { Request, Response, NextFunction } from 'express';
import { getDbAdapter } from '../db';
import { cookies } from '../config';

export interface AuthedRequest extends Request {
  userId?: string;
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const sid = req.cookies?.[cookies.sessionName];
  if (!sid) return res.status(401).json({ error: 'Not authenticated' });
  
  getDbAdapter().prepare('SELECT user_id FROM sessions WHERE id = ?').get([sid])
    .then((row: { user_id?: string } | undefined) => {
      if (!row?.user_id) return res.status(401).json({ error: 'Invalid session' });
      req.userId = row.user_id;
      next();
    })
    .catch(() => res.status(500).json({ error: 'Auth check failed' }));
}

export function attachUser(req: AuthedRequest, _res: Response, next: NextFunction) {
  const sid = req.cookies?.[cookies.sessionName];
  if (!sid) return next();
  
  getDbAdapter().prepare('SELECT user_id FROM sessions WHERE id = ?').get([sid])
    .then((row: { user_id?: string } | undefined) => {
      if (row?.user_id) req.userId = row.user_id;
      next();
    })
    .catch(() => next()); // Continue without auth on error
}
