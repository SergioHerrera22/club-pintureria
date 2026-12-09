import { createHash, randomUUID } from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { prisma } from '../config/prisma';
import { Prisma } from '@prisma/client';
import { AppError } from '../middleware/errorHandler';
import { extractStatementPdf } from './accountStatementParser.service';

const MAX_PDF_BYTES = 20 * 1024 * 1024;

function storageDirectory(): string {
  if (process.env.NODE_ENV === 'production' && !process.env.ACCOUNT_STATEMENTS_DIR) {
    throw new AppError(500, 'Falta configurar ACCOUNT_STATEMENTS_DIR con una ruta persistente fuera del directorio de despliegue.');
  }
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

  static async process(importId: string) {
    const record = await prisma.accountStatementImport.findUnique({
      where: { id: importId },
      include: { account: { select: { id: true, cuit: true, razonSocial: true } } },
    });
    if (!record) throw new AppError(404, 'No se encontró la importación.');
    if (record.status === 'CONFIRMADO' || record.status === 'RECHAZADO') {
      throw new AppError(409, 'Esta importación ya fue cerrada y no puede volver a procesarse.');
    }

    await prisma.accountStatementImport.update({ where: { id: importId }, data: { status: 'PROCESANDO', validation: Prisma.DbNull } });
    try {
      const buffer = await fs.readFile(path.join(storageDirectory(), record.storageKey));
      const parsed = await extractStatementPdf(buffer);
      const errors = [...parsed.errors];
      const accountCuit = (record.account.cuit || '').replace(/\D/g, '');
      const extractedCuit = (parsed.cuit || '').replace(/\D/g, '');
      if (!accountCuit) errors.push('La cuenta seleccionada no tiene CUIT cargado. Completalo antes de validar el estado de cuenta.');
      else if (accountCuit !== extractedCuit) errors.push('El CUIT del PDF no coincide con el CUIT de la cuenta corriente seleccionada.');

      const latest = await prisma.accountStatementImport.findFirst({
        where: { accountId: record.accountId, status: 'CONFIRMADO', reportDate: { not: null } },
        orderBy: { reportDate: 'desc' }, select: { id: true, reportDate: true },
      });
      const isHistorical = Boolean(latest?.reportDate && parsed.reportDate && parsed.reportDate.getTime() < latest.reportDate.getTime());
      const sameDateVersion = parsed.reportDate ? await prisma.accountStatementImport.findFirst({ where: { accountId: record.accountId, status: 'CONFIRMADO', reportDate: parsed.reportDate, id: { not: importId } }, select: { id: true, sha256: true, originalName: true, validation: true } }) : null;
      const validation = {
        accountName: parsed.accountName, accountNumber: parsed.accountNumber, extractedCuit: parsed.cuit,
        reportDate: parsed.reportDate?.toISOString() ?? null, periodFrom: parsed.periodFrom?.toISOString() ?? null,
        periodTo: parsed.periodTo?.toISOString() ?? null, pageCount: parsed.pageCount,
        openingBalance: parsed.openingBalance, openingDebits: parsed.openingDebits, openingCredits: parsed.openingCredits,
        totalDebits: parsed.totalDebits, totalCredits: parsed.totalCredits,
        closingBalance: parsed.closingBalance, calculatedBalance: parsed.calculatedBalance, difference: parsed.difference,
        movementCount: parsed.movements.length, errors, warnings: parsed.warnings, isHistorical,
        latestConfirmedImportId: latest?.id ?? null, latestConfirmedReportDate: latest?.reportDate?.toISOString() ?? null,
        sameDateVersion: sameDateVersion ? { importId: sameDateVersion.id, sha256: sameDateVersion.sha256, originalName: sameDateVersion.originalName, validation: sameDateVersion.validation } : null,
      };
      await prisma.$transaction(async tx => {
        await tx.accountStatementMovement.deleteMany({ where: { importId } });
        if (parsed.movements.length) await tx.accountStatementMovement.createMany({
          data: parsed.movements.map(m => ({
            importId, sequence: m.sequence, pageNumber: m.pageNumber, movementDate: m.movementDate,
            documentType: m.documentType, documentNumber: m.documentNumber, installment: m.installment,
            dueDate: m.dueDate, daysOverdue: m.daysOverdue, debit: m.debit, credit: m.credit,
            balance: m.balance, rawText: m.rawText,
          })),
        });
        await tx.accountStatementImport.update({
          where: { id: importId },
          data: {
            reportDate: parsed.reportDate, periodFrom: parsed.periodFrom, periodTo: parsed.periodTo,
            isHistorical, validation: validation as any, status: errors.length || isHistorical ? 'OBSERVADO' : 'VALIDADO',
          },
        });
      });
      return { importId, status: errors.length || isHistorical ? 'OBSERVADO' : 'VALIDADO', isHistorical, validation, movements: parsed.movements };
    } catch (error) {
      await prisma.accountStatementImport.update({
        where: { id: importId },
        data: { status: 'OBSERVADO', validation: { errors: [error instanceof Error ? error.message : 'Error al procesar el PDF'] } },
      }).catch(() => undefined);
      if (error instanceof AppError) throw error;
      throw new AppError(422, 'No se pudo interpretar el PDF. La importación quedó observada y no modifica el saldo vigente.');
    }
  }


  static async listImports(accountId?: string) {
    return prisma.accountStatementImport.findMany({
      where: accountId ? { accountId } : undefined,
      orderBy: [{ reportDate: 'desc' }, { createdAt: 'desc' }],
      include: { account: { select: { id: true, razonSocial: true, cuit: true } }, snapshot: true },
      take: 500,
    });
  }

  static async getFinanceOverview() {
    const imports = await prisma.accountStatementImport.findMany({
      where: { status: 'CONFIRMADO', reportDate: { not: null } },
      orderBy: [{ reportDate: 'desc' }, { confirmedAt: 'desc' }],
      take: 2000,
      include: {
        account: { select: { id: true, razonSocial: true, client: { select: { firstName: true, lastName: true, dni: true } } } },
        snapshot: true,
        movements: { where: { dueDate: { not: null }, debit: { gt: 0 } }, orderBy: { dueDate: 'asc' }, select: { id: true, movementDate: true, documentType: true, documentNumber: true, dueDate: true, debit: true, balance: true } },
      },
    });
    const latest = new Map<string, typeof imports[number]>();
    for (const record of imports) if (!latest.has(record.accountId) && record.snapshot) latest.set(record.accountId, record);
    const current = Array.from(latest.values());
    const dueItems = current.flatMap(record => record.movements.map(movement => ({
      id: movement.id, accountId: record.accountId,
      accountName: record.account.razonSocial || (record.account.client.firstName + ' ' + record.account.client.lastName),
      clientDni: record.account.client.dni, reportDate: record.reportDate, movementDate: movement.movementDate,
      documentType: movement.documentType, documentNumber: movement.documentNumber, dueDate: movement.dueDate,
      debit: Number(movement.debit), balanceAtMovement: Number(movement.balance),
    }))).sort((a,b) => new Date(a.dueDate!).getTime() - new Date(b.dueDate!).getTime());
    const observedImports = await prisma.accountStatementImport.count({ where: { status: 'OBSERVADO' } });
    return {
      summary: {
        accountsWithConfirmedStatement: current.length,
        consolidatedImportedBalance: Math.round(current.reduce((sum, record) => sum + Number(record.snapshot!.closingBalance), 0) * 100) / 100,
        accountsWithPositiveBalance: current.filter(record => Number(record.snapshot!.closingBalance) > 0).length,
        observedImports, overdueDebt: null, overdueDebtStatus: 'NO_DETERMINABLE_SIN_IMPUTACION_DE_PAGOS',
      },
      dueItems,
      dueItemsDisclaimer: 'El calendario refleja vencimientos que figuran en el último PDF confirmado de cada cuenta. No acredita que la factura siga impaga: el PDF no permite imputar recibos a facturas.',
    };
  }

  static async confirm(importId: string, confirmedById: string, acknowledgeSameDate = false) {
    return prisma.$transaction(async tx => {
      const record = await tx.accountStatementImport.findUnique({
        where: { id: importId },
        include: { movements: { orderBy: { sequence: 'asc' } } },
      });
      if (!record) throw new AppError(404, 'No se encontró la importación.');
      if (record.status !== 'VALIDADO') throw new AppError(409, 'Solo se puede confirmar una importación validada. Revisá los errores o advertencias primero.');
      if (record.isHistorical) throw new AppError(409, 'Este estado de cuenta es histórico. Se conserva para consulta y no puede reemplazar el estado vigente.');
      if (!record.reportDate || !record.periodFrom || !record.periodTo || !record.movements.length) {
        throw new AppError(409, 'La importación no tiene todos los datos obligatorios para confirmar.');
      }
      const validation = record.validation as Record<string, any> | null;
      if (!validation || !Array.isArray(validation.errors) || validation.errors.length) {
        throw new AppError(409, 'La validación del PDF no está completa o contiene errores.');
      }
      const latest = await tx.accountStatementImport.findFirst({
        where: { accountId: record.accountId, status: 'CONFIRMADO', reportDate: { not: null } },
        orderBy: { reportDate: 'desc' },
        select: { id: true, reportDate: true },
      });
      if (latest?.reportDate && record.reportDate.getTime() < latest.reportDate.getTime()) {
        throw new AppError(409, 'Hay un estado de cuenta más reciente confirmado. Esta versión debe quedar como histórica.');
      }
      const sameDate = latest?.reportDate?.getTime() === record.reportDate.getTime();
      if (sameDate && !acknowledgeSameDate) {
        throw new AppError(409, 'Ya existe una versión confirmada con la misma fecha. Compará ambas versiones y confirmá expresamente si corresponde reemplazarla.', { existingImportId: latest?.id });
      }

      const snapshotData = {
        openingBalance: validation.openingBalance,
        totalDebits: validation.totalDebits,
        totalCredits: validation.totalCredits,
        closingBalance: validation.closingBalance,
        calculatedBalance: validation.calculatedBalance,
        difference: validation.difference,
        movementCount: record.movements.length,
        pageCount: Number(validation.pageCount),
        isValid: true,
      };
      if (Object.values(snapshotData).some(value => value === null || value === undefined)) {
        throw new AppError(409, 'Faltan importes o metadatos del estado de cuenta para crear el saldo confirmado.');
      }
      await tx.accountStatementSnapshot.upsert({
        where: { importId },
        create: { importId, ...snapshotData },
        update: snapshotData,
      });
      return tx.accountStatementImport.update({
        where: { id: importId },
        data: { status: 'CONFIRMADO', confirmedAt: new Date(), confirmedById },
        include: { snapshot: true },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  static async reject(importId: string, reason: string) {
    const record = await prisma.accountStatementImport.findUnique({ where: { id: importId } });
    if (!record) throw new AppError(404, 'No se encontró la importación.');
    if (record.status === 'CONFIRMADO') throw new AppError(409, 'No se puede rechazar una importación ya confirmada.');
    if (reason.trim().length < 5) throw new AppError(400, 'Indicá un motivo de rechazo de al menos 5 caracteres.');
    return prisma.accountStatementImport.update({
      where: { id: importId },
      data: { status: 'RECHAZADO', rejectionReason: reason.trim() },
    });
  }

  static async download(importId: string) {
    const record = await prisma.accountStatementImport.findUnique({
      where: { id: importId },
      select: { storageKey: true, originalName: true },
    });
    if (!record) throw new AppError(404, 'No se encontró la importación.');
    const buffer = await fs.readFile(path.join(storageDirectory(), record.storageKey));
    return { buffer, originalName: record.originalName };
  }

  static async getImport(importId: string) {
    const record = await prisma.accountStatementImport.findUnique({
      where: { id: importId },
      include: {
        account: { select: { id: true, cuit: true, razonSocial: true, client: { select: { firstName: true, lastName: true, dni: true } } } },
        movements: { orderBy: { sequence: 'asc' } }, snapshot: true,
      },
    });
    if (!record) throw new AppError(404, 'No se encontró la importación.');
    return record;
  }
}
