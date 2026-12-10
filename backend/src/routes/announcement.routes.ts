import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validation';
import { authenticate, authorize } from '../middleware/auth';
import * as announcementController from '../controllers/announcement.controller';

const router = Router();
const audience = z.enum(['TODOS', 'CUENTAS_CORRIENTES', 'CLIENTES_Y_PINTORES']);

const createSchema = z.object({
  body: z.object({
    title: z.string().trim().min(3).max(120),
    message: z.string().trim().min(3).max(2000),
    imageUrl: z.string().url().optional().or(z.literal('')),
    audience,
  }),
});

const updateSchema = z.object({
  params: z.object({ id: z.string() }),
  body: z.object({
    title: z.string().trim().min(3).max(120).optional(),
    message: z.string().trim().min(3).max(2000).optional(),
    imageUrl: z.string().url().optional().or(z.literal('')),
    audience: audience.optional(),
    isActive: z.boolean().optional(),
  }),
});

router.get('/', authenticate, announcementController.listAnnouncements);
router.post('/', authenticate, authorize('ADMIN'), validate(createSchema), announcementController.createAnnouncement);
router.patch('/:id', authenticate, authorize('ADMIN'), validate(updateSchema), announcementController.updateAnnouncement);
router.delete('/:id', authenticate, authorize('ADMIN'), announcementController.deleteAnnouncement);

export default router;
