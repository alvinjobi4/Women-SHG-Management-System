import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../prisma.js';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { rateBasisPoints, rupees, toPaise } from '../money.js';
import { HttpError } from '../http.js';
import { audit, ledgerTransaction } from '../ledger.js';
import { z } from 'zod';

export const getSettings = async (req: Request, res: Response): Promise<void> => {
  try {
    let settings = await prisma.setting.findUnique({
      where: { id: 'global-settings' },
    });

    if (!settings) {
      settings = await prisma.setting.create({
        data: {
          id: 'global-settings',
          ngoName: 'Christ Women Empowerment Initiative & Community SHG Network',
          address: 'Christ University Extension Center, Hosur Road, Bengaluru, Karnataka 560029',
          phone: '+91 80 4012 9100',
          email: 'admin@womenshg.org',
          defaultInterestRate: 1.0,
          maxLoanAmount: 5_000_000,
        },
      });
    }

    res.json({ settings: { ...settings, maxLoanAmount: rupees(settings.maxLoanAmount) } });
  } catch (error: any) {
    console.error('Get settings error:', error);
    res.status(500).json({ error: 'Failed to retrieve application settings' });
  }
};

export const updateSettings = async (req: Request, res: Response): Promise<void> => {
  try {
    const { ngoName, address, phone, email, defaultInterestRate, maxLoanAmount } = z.object({
      ngoName: z.string().trim().min(1).max(250).optional(), address: z.string().trim().max(500).optional(),
      phone: z.string().trim().max(50).optional(), email: z.string().trim().email().max(254).optional(),
      defaultInterestRate: z.unknown(), maxLoanAmount: z.unknown(),
    }).parse(req.body);
    const rate = defaultInterestRate === undefined ? undefined : rateBasisPoints(defaultInterestRate) / 100;
    const maximum = maxLoanAmount === undefined ? undefined : toPaise(maxLoanAmount);

    const updated = await ledgerTransaction(async (tx) => {
      const values = { ngoName, address, phone, email, defaultInterestRate: rate, maxLoanAmount: maximum };
      const settings = await tx.setting.upsert({
        where: { id: 'global-settings' },
        update: values,
        create: { id: 'global-settings', ...values },
      });
      await audit(tx, (req as AuthenticatedRequest).user!, 'UPDATE_SETTINGS', settings.id);
      return settings;
    });

    res.json({ message: 'Settings saved successfully', settings: { ...updated, maxLoanAmount: rupees(updated.maxLoanAmount) } });
  } catch (error: any) {
    if (error instanceof HttpError || error instanceof z.ZodError) {
      res.status(400).json({ error: error instanceof HttpError ? error.message : 'Check the settings values.' });
      return;
    }
    console.error('Update settings error:', error);
    res.status(500).json({ error: 'Failed to update settings' });
  }
};

export const updateAdminProfile = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { name, email, newPassword } = z.object({
      name: z.string().trim().min(1).max(200).optional(),
      email: z.string().trim().email().toLowerCase().max(254).optional(),
      newPassword: z.string().min(10).refine((value) => Buffer.byteLength(value) <= 72).optional(),
    }).parse(req.body);
    const actor = req.user;
    const passwordHash = newPassword ? await bcrypt.hash(newPassword, 10) : undefined;
    const updatedUser = await ledgerTransaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: actor.id },
        data: { name, email, passwordHash, tokenVersion: passwordHash ? { increment: 1 } : undefined },
        select: { id: true, name: true, email: true, role: true, createdAt: true },
      });
      await audit(tx, actor, 'UPDATE_ADMIN_PROFILE', actor.id, passwordHash ? 'Password changed' : undefined);
      return user;
    });

    res.json({ message: 'Profile updated successfully', user: updatedUser });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Check your name and email. A new password must contain at least 10 characters and at most 72 bytes.' });
      return;
    }
    if (error?.code === 'P2002') {
      res.status(409).json({ error: 'That email is already assigned to another account.' });
      return;
    }
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
};
