import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validation';
import * as benefitController from '../controllers/benefit.controller';
import { authenticate, authorize, authorizeWithPermission } from '../middleware/auth';

const router = Router();

const benefitValidation = z.object({
  body: z.object({
    name: z.string().min(1),
    description: z.string().min(1),
    imageUrl: z.string().url().optional().or(z.literal('')),
    type: z.enum(['DESCUENTO_PORCENTUAL', 'PLAZO_PAGO', 'ENVIO_GRATIS', 'MULTIPLICADOR_PUNTOS', 'PRODUCTO_BONIFICADO', 'ACCESO_ANTICIPADO', 'REGALO_CUMPLEANOS', 'ATENCION_PRIORITARIA']),
    value: z.number().positive(),
    isActive: z.boolean().optional(),
    startDate: z.string().datetime().optional(),
    endDate: z.string().datetime().optional(),
    autoApply: z.boolean().optional(),
    isCurrentAccountOnly: z.boolean().optional(), minimumPurchase: z.number().nonnegative().optional(), maximumDiscount: z.number().positive().optional(),
    paymentTermDays: z.number().int().min(1).max(365).optional(), applicableCategories: z.array(z.string()).optional(), applicableBrands: z.array(z.string()).optional(),
    applicableProducts: z.array(z.string()).optional(), applicableClientIds: z.array(z.string()).optional(), stackable: z.boolean().optional(), priority: z.number().int().min(0).max(1000).optional(),
  }),
});

const updateBenefitValidation = z.object({
  body: z.object({
    name: z.string().optional(),
    description: z.string().optional(),
    imageUrl: z.string().url().optional().or(z.literal('')),
    type: z.enum(['DESCUENTO_PORCENTUAL', 'PLAZO_PAGO', 'ENVIO_GRATIS', 'MULTIPLICADOR_PUNTOS', 'PRODUCTO_BONIFICADO', 'ACCESO_ANTICIPADO', 'REGALO_CUMPLEANOS', 'ATENCION_PRIORITARIA']).optional(),
    value: z.number().positive().optional(),
    isActive: z.boolean().optional(),
    startDate: z.string().datetime().optional(),
    endDate: z.string().datetime().optional(),
    autoApply: z.boolean().optional(),
    isCurrentAccountOnly: z.boolean().optional(), minimumPurchase: z.number().nonnegative().optional(), maximumDiscount: z.number().positive().optional(),
    paymentTermDays: z.number().int().min(1).max(365).optional(), applicableCategories: z.array(z.string()).optional(), applicableBrands: z.array(z.string()).optional(),
    applicableProducts: z.array(z.string()).optional(), applicableClientIds: z.array(z.string()).optional(), stackable: z.boolean().optional(), priority: z.number().int().min(0).max(1000).optional(),
  }),
  params: z.object({ id: z.string() }),
});

router.get('/', authenticate, authorizeWithPermission(['CAJERA', 'ADMIN'], 'beneficios'), benefitController.getBenefits);
router.get('/:id', authenticate, authorizeWithPermission(['CAJERA', 'ADMIN'], 'beneficios'), benefitController.getBenefitById);
router.post('/', authenticate, authorize('ADMIN'), validate(benefitValidation), benefitController.createBenefit);
router.put('/:id', authenticate, authorize('ADMIN'), validate(updateBenefitValidation), benefitController.updateBenefit);
router.delete('/:id', authenticate, authorize('ADMIN'), benefitController.deleteBenefit);

export default router;