import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { createHash } from 'node:crypto';
import { prisma } from '../prisma.js';

export type Role = 'ADMIN' | 'MEMBER';
export interface AuthUser {
  id: string;
  email: string;
  role: Role;
  name: string;
  memberId: string | null;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

export function jwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32 ||
      (process.env.NODE_ENV === 'production' && createHash('sha256').update(secret).digest('hex') ===
        '4ba7da7a7ac1e35e96395c71874b88edeafed59dd12d32ee336d2bf90595bf73')) {
    throw new Error('Set JWT_SECRET to a private value of at least 32 bytes.');
  }
  return secret;
}

export async function authenticateToken(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  res.setHeader('Cache-Control', 'no-store');
  const token = req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
  try {
    const claims = token ? jwt.verify(token, jwtSecret(), { algorithms: ['HS256'], issuer: 'women-shg' }) : null;
    if (!claims || typeof claims === 'string' || typeof claims.sub !== 'string') {
      return res.status(401).json({ error: 'Please sign in.', code: 'SESSION_EXPIRED' });
    }
    const user = await prisma.user.findUnique({
      where: { id: claims.sub },
      select: {
        id: true, name: true, email: true, role: true, enabled: true, memberId: true, tokenVersion: true,
        member: { select: { status: true, group: { select: { status: true } } } },
      },
    });
    if (!user?.enabled || user.tokenVersion !== claims.version ||
        (user.role !== 'ADMIN' && user.role !== 'MEMBER') ||
        (user.role === 'MEMBER' && (user.member?.status !== 'Active' || user.member.group.status !== 'Active'))) {
      return res.status(401).json({ error: 'Your session is no longer active.', code: 'SESSION_EXPIRED' });
    }
    req.user = { id: user.id, name: user.name, email: user.email, role: user.role, memberId: user.memberId };
    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return res.status(401).json({ error: 'Your session has expired. Please sign in.', code: 'SESSION_EXPIRED' });
    }
    next(error);
  }
}

export function requireRole(role: Role) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (req.user?.role !== role) {
      return res.status(403).json({ error: 'This account cannot access that feature.', code: 'FORBIDDEN' });
    }
    next();
  };
}
