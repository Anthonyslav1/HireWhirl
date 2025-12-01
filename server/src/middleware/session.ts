import { Request, Response, NextFunction } from 'express';
import { cookies } from '../config';
import { Session } from '../models';

export interface AuthedRequest extends Request {
  userId?: string;
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const sid = req.cookies?.[cookies.sessionName];
  if (!sid) return res.status(401).json({ error: 'Not authenticated' });

  Session.findById(sid)
    .then((session) => {
      if (!session) return res.status(401).json({ error: 'Invalid session' });
      req.userId = session.user_id;
      next();
    })
    .catch(() => res.status(500).json({ error: 'Auth check failed' }));
}

export function attachUser(req: AuthedRequest, _res: Response, next: NextFunction) {
  const sid = req.cookies?.[cookies.sessionName];
  if (!sid) return next();

  Session.findById(sid)
    .then((session) => {
      if (session) req.userId = session.user_id;
      next();
    })
    .catch(() => next()); // Continue without auth on error
}
