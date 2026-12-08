import { Prisma } from '@prisma/client';
import { NextFunction, Response } from 'express';
import { ZodError } from 'zod';
import { AuthenticatedRequest } from './middleware/auth.js';

export class HttpError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export function endpoint(handler: (req: AuthenticatedRequest, res: Response) => Promise<unknown>) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    void handler(req, res).catch((error: unknown) => {
      if (error instanceof HttpError) {
        return res.status(error.status).json({ error: error.message, code: error.code });
      }
      if (error instanceof ZodError) {
        const issue = error.issues[0];
        return res.status(400).json({ error: `${issue.path.join('.')}: ${issue.message}`, code: 'INVALID_INPUT' });
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
          return res.status(409).json({ error: 'A matching record already exists.', code: 'DUPLICATE' });
        }
        if (['P1008', 'P2024', 'P2028', 'P2034'].includes(error.code)) {
          return res.status(503).json({ error: 'Database busy. Please retry.', code: 'RETRY' });
        }
      }
      next(error);
    });
  };
}
