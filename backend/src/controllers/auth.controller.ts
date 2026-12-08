import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../prisma.js';
import { AuthenticatedRequest, jwtSecret } from '../middleware/auth.js';
import { NextFunction } from 'express';
import { z } from 'zod';

const credentials = z.object({
  email: z.string().trim().email().max(254).toLowerCase(),
  password: z.string().min(1).refine((password) => Buffer.byteLength(password) <= 72),
  role: z.enum(['ADMIN', 'MEMBER']).optional(),
});

const loginAttempts = new Map<string, { count: number; expires: number }>();

export function limitLogin(req: Request, res: Response, next: NextFunction) {
  const now = Date.now();
  const key = req.ip ?? req.socket.remoteAddress ?? 'unknown';
  if (loginAttempts.size >= 2000) {
    for (const [ip, entry] of loginAttempts) if (entry.expires <= now) loginAttempts.delete(ip);
    if (loginAttempts.size >= 2000 && !loginAttempts.has(key)) {
      return res.status(429).json({ error: 'Please try again shortly.', code: 'LOGIN_LIMIT' });
    }
  }
  const entry = loginAttempts.get(key);
  const attempt = entry && entry.expires > now ? entry : { count: 0, expires: now + 5 * 60_000 };
  loginAttempts.set(key, attempt);
  if (++attempt.count > 40) {
    res.setHeader('Retry-After', Math.ceil((attempt.expires - now) / 1000));
    return res.status(429).json({ error: 'Too many sign-in attempts.', code: 'LOGIN_LIMIT' });
  }
  next();
}

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    const parsed = credentials.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter a valid email and password.', code: 'INVALID_INPUT' });
      return;
    }
    const { email, password, role } = parsed.data;

    const user = await prisma.user.findUnique({
      where: { email },
      include: { member: { include: { group: { select: { status: true } } } } },
    });

    const validPassword = await bcrypt.compare(password, user?.passwordHash ??
      '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy');
    if (!validPassword || !user?.enabled || (role && user.role !== role) ||
        (process.env.NODE_ENV === 'production' && ['admin123', 'member-demo-2026'].includes(password)) ||
        (user.role !== 'ADMIN' && user.role !== 'MEMBER') ||
        (user.role === 'MEMBER' && (user.member?.status !== 'Active' || user.member.group.status !== 'Active'))) {
      res.status(401).json({ error: 'Invalid email or password, or account unavailable.', code: 'INVALID_CREDENTIALS' });
      return;
    }

    const token = jwt.sign(
      { version: user.tokenVersion },
      jwtSecret(),
      { algorithm: 'HS256', issuer: 'women-shg', subject: user.id, expiresIn: user.role === 'MEMBER' ? '7d' : '12h' },
    );

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        memberId: user.memberId,
      },
    });
  } catch (error: any) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'An unexpected server error occurred during login' });
  }
};

export const getMe = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        memberId: true,
        createdAt: true,
      },
    });

    if (!user) {
      res.status(404).json({ error: 'User profile not found' });
      return;
    }

    res.json({ user });
  } catch (error: any) {
    console.error('Get me error:', error);
    res.status(500).json({ error: 'Failed to fetch user profile' });
  }
};
