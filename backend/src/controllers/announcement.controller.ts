import { Response, NextFunction } from 'express';
import { prisma } from '../config/prisma';
import { AppError } from '../middleware/errorHandler';
import { AuthRequest } from '../middleware/auth';

const AUDIENCES = ['TODOS', 'CUENTAS_CORRIENTES', 'CLIENTES_Y_PINTORES'] as const;

export const listAnnouncements = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const now = new Date();
    if (req.user?.role === 'ADMIN' && req.query.manage === 'true') {
      const announcements = await prisma.announcement.findMany({ orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }] });
      res.json({ announcements });
      return;
    }

    const user = req.user!;
    const [ownedAccount, painterAccount] = user.role === 'CLIENTE'
      ? await Promise.all([
          prisma.currentAccount.findUnique({ where: { clientUserId: user.id }, select: { id: true, active: true } }),
          prisma.currentAccount.findFirst({ where: { painterUserId: user.id, active: true }, select: { id: true } }),
        ])
      : [null, null];

    const visibleAudiences = ['TODOS'];
    if (ownedAccount?.active) visibleAudiences.push('CUENTAS_CORRIENTES');
    if (user.role === 'CLIENTE' && (painterAccount || !ownedAccount?.active)) visibleAudiences.push('CLIENTES_Y_PINTORES');

    const announcements = await prisma.announcement.findMany({
      where: { isActive: true, publishedAt: { lte: now }, audience: { in: visibleAudiences } },
      orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
    });
    res.json({ announcements });
  } catch (error) {
    next(error);
  }
};

export const createAnnouncement = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { title, message, imageUrl, audience } = req.body;
    if (!AUDIENCES.includes(audience)) throw new AppError(400, 'Público de anuncio inválido');
    const announcement = await prisma.announcement.create({
      data: { title: title.trim(), message: message.trim(), imageUrl: imageUrl?.trim() || null, audience },
    });
    res.status(201).json({ announcement });
  } catch (error) {
    next(error);
  }
};

export const updateAnnouncement = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    const { title, message, imageUrl, audience, isActive } = req.body;
    if (audience !== undefined && !AUDIENCES.includes(audience)) throw new AppError(400, 'Público de anuncio inválido');
    const announcement = await prisma.announcement.update({
      where: { id },
      data: {
        ...(title !== undefined ? { title: title.trim() } : {}),
        ...(message !== undefined ? { message: message.trim() } : {}),
        ...(imageUrl !== undefined ? { imageUrl: imageUrl?.trim() || null } : {}),
        ...(audience !== undefined ? { audience } : {}),
        ...(isActive !== undefined ? { isActive } : {}),
      },
    });
    res.json({ announcement });
  } catch (error) {
    next(error);
  }
};

export const deleteAnnouncement = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    await prisma.announcement.delete({ where: { id: req.params.id } });
    res.json({ message: 'Anuncio eliminado' });
  } catch (error) {
    next(error);
  }
};
