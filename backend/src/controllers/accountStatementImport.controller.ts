import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { AccountStatementImportService } from '../services/accountStatementImport.service';


export const listStatements = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try { res.json(await AccountStatementImportService.listImports(typeof req.query.accountId === 'string' ? req.query.accountId : undefined)); } catch (error) { next(error); }
};

export const getFinanceOverview = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try { res.json(await AccountStatementImportService.getFinanceOverview()); } catch (error) { next(error); }
};

export const confirmStatement = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) throw new AppError(401, 'No autenticado');
    res.json(await AccountStatementImportService.confirm(req.params.id, req.user.id, req.body?.acknowledgeSameDate === true));
  } catch (error) { next(error); }
};

export const rejectStatement = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try { res.json(await AccountStatementImportService.reject(req.params.id, String(req.body?.reason || ''))); } catch (error) { next(error); }
};

export const downloadStatement = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const file = await AccountStatementImportService.download(req.params.id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${file.originalName.replace(/["\\\\]/g, '_')}"`);
    res.send(file.buffer);
  } catch (error) { next(error); }
};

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
    const encodedName = String(req.header('x-file-name') || 'estado-de-cuenta.pdf');
    let originalName = encodedName;
    try { originalName = decodeURIComponent(encodedName); } catch { originalName = 'estado-de-cuenta.pdf'; }
    const result = await AccountStatementImportService.upload(req.params.accountId, req.user.id, originalName, buffer);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
};
