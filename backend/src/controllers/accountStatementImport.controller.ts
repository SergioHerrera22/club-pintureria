import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { AccountStatementImportService } from '../services/accountStatementImport.service';

export const processStatement = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try { res.json(await AccountStatementImportService.process(req.params.id)); } catch (error) { next(error); }
};

export const getStatement = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try { res.json(await AccountStatementImportService.getImport(req.params.id)); } catch (error) { next(error); }
};

export const uploadStatement = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) throw new AppError(401, 'No autenticado');
    const buffer = req.body;
    if (!Buffer.isBuffer(buffer)) throw new AppError(400, 'Enviá el PDF como cuerpo binario (Content-Type: application/pdf)');
    const originalName = String(req.header('x-file-name') || 'estado-de-cuenta.pdf');
    const result = await AccountStatementImportService.upload(req.params.accountId, req.user.id, originalName, buffer);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
};
