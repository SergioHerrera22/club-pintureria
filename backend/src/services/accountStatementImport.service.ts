import { createHash, randomUUID } from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { prisma } from '../config/prisma';
import { AppError } from '../middleware/errorHandler';

const MAX_PDF_BYTES = 20 * 1024 * 1024;

function storageDirectory(): string {
  return path.resolve(process.env.ACCOUNT_STATEMENTS_DIR || path.join(process.cwd(), 'private', 'account-statements'));
}

function safeOriginalName(name: string): string {
  const base = path.basename(name || 'estado-de-cuenta.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
  return base.toLowerCase().endsWith('.pdf') ? base : `${base}.pdf`;
}

export class AccountStatementImportService {
  static async upload(accountId: string, uploadedById: string, originalName: string, buffer: Buffer) {
    if (!Buffer.isBuffer(buffer) || buffer.length < 8) {
      throw new AppError(400, 'El archivo está vacío o no es un PDF válido');
    }
    if (buffer.length > MAX_PDF_BYTES) {
      throw new AppError(413, 'El PDF supera el límite permitido de 20 MB');
    }
    if (buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
      throw new AppError(400, 'El archivo no tiene una cabecera PDF válida');
    }

    const account = await prisma.currentAccount.findUnique({
      where: { id: accountId },
      select: { id: true, active: true, cuit: true, razonSocial: true },
    });
    if (!account) throw new AppError(404, 'No se encontró la cuenta corriente indicada');
    if (!account.active) throw new AppError(409, 'La cuenta corriente está inactiva');

    const sha256 = createHash('sha256').update(buffer).digest('hex');
    const duplicate = await prisma.accountStatementImport.findUnique({
      where: { sha256 },
      select: { id: true, accountId: true, originalName: true, status: true, createdAt: true },
    });
    if (duplicate) {
      throw new AppError(409, 'Este PDF ya fue importado. No se creó una nueva importación.', {
        importId: duplicate.id,
        accountId: duplicate.accountId,
        originalName: duplicate.originalName,
        status: duplicate.status,
        importedAt: duplicate.createdAt,
      });
    }

    const id = randomUUID();
    const directory = storageDirectory();
    const storageKey = `${id}.pdf`;
    const absolutePath = path.join(directory, storageKey);
    await fs.mkdir(directory, { recursive: true, mode: 0o700 });
    await fs.writeFile(absolutePath, buffer, { flag: 'wx', mode: 0o600 });

    try {
      const created = await prisma.accountStatementImport.create({
        data: {
          id,
          accountId,
          sha256,
          originalName: safeOriginalName(originalName),
          storageKey,
          mimeType: 'application/pdf',
          fileSize: buffer.length,
          uploadedById,
          status: 'SUBIDO',
        },
        select: { id: true, accountId: true, sha256: true, originalName: true, status: true, createdAt: true },
      });
      return {
        import: created,
        message: 'PDF recibido. Todavía debe analizarse y validarse antes de poder confirmar el estado de cuenta.',
      };
    } catch (error) {
      await fs.unlink(absolutePath).catch(() => undefined);
      // La restricción UNIQUE de sha256 resuelve también las cargas simultáneas.
      const racedDuplicate = await prisma.accountStatementImport.findUnique({ where: { sha256 }, select: { id: true } });
      if (racedDuplicate) {
        throw new AppError(409, 'Este PDF ya fue importado. No se creó una nueva importación.', { importId: racedDuplicate.id });
      }
      throw error;
    }
  }
}
