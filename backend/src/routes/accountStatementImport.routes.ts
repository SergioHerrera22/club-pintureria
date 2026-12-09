import { Router } from 'express';
import { authenticate, authorize, requireMenuPermission } from '../middleware/auth';
import * as controller from '../controllers/accountStatementImport.controller';

const router = Router();

// Los estados de cuenta contienen información financiera sensible: solo ADMIN.
router.get('/', authenticate, authorize('ADMIN'), requireMenuPermission('cuentas-corrientes'), controller.listStatements);
router.get('/calendar', authenticate, authorize('ADMIN'), requireMenuPermission('cuentas-corrientes'), controller.getFinanceOverview);
router.get('/:id', authenticate, authorize('ADMIN'), requireMenuPermission('cuentas-corrientes'), controller.getStatement);
router.post('/:id/confirm', authenticate, authorize('ADMIN'), requireMenuPermission('cuentas-corrientes'), controller.confirmStatement);
router.post('/:id/reject', authenticate, authorize('ADMIN'), requireMenuPermission('cuentas-corrientes'), controller.rejectStatement);
router.get('/:id/file', authenticate, authorize('ADMIN'), requireMenuPermission('cuentas-corrientes'), controller.downloadStatement);
router.post('/:id/process', authenticate, authorize('ADMIN'), requireMenuPermission('cuentas-corrientes'), controller.processStatement);
router.post(
  '/:accountId/upload',
  authenticate,
  authorize('ADMIN'),
  requireMenuPermission('cuentas-corrientes'),
  (req, res, next) => {
    const contentType = String(req.headers['content-type'] || '').toLowerCase();
    if (!contentType.includes('application/pdf')) {
      res.status(415).json({ error: 'El archivo debe enviarse como PDF (application/pdf)' });
      return;
    }
    next();
  },
  // El parser raw está limitado a 20 MB. No se publica el directorio privado.
  require('express').raw({ type: 'application/pdf', limit: '20mb' }),
  controller.uploadStatement
);

export default router;
