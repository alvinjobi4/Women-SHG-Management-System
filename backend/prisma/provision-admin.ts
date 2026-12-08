import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../src/prisma.js';

async function main() {
  const email = z.string().trim().email().max(254).toLowerCase().parse(process.env.SHG_ADMIN_EMAIL);
  const password = process.env.SHG_ADMIN_PASSWORD ?? '';
  if (password.length < 12 || Buffer.byteLength(password) > 72) {
    throw new Error('SHG_ADMIN_PASSWORD must contain at least 12 characters and at most 72 bytes.');
  }
  const passwordHash = await bcrypt.hash(password, 12);
  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true, role: true } });
  if (existing) {
    if (existing.role !== 'ADMIN' || !process.argv.includes('--rotate')) {
      throw new Error('This email already exists. Use --rotate to change the password of an existing administrator.');
    }
    await prisma.user.update({
      where: { id: existing.id },
      data: { passwordHash, enabled: true, tokenVersion: { increment: 1 } },
    });
    console.log('Administrator password rotated.');
  } else {
    const name = z.string().trim().min(1).max(200).parse(process.env.SHG_ADMIN_NAME);
    await prisma.user.create({ data: { name, email, passwordHash, role: 'ADMIN' } });
    console.log('Administrator account created.');
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Could not provision administrator.');
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
