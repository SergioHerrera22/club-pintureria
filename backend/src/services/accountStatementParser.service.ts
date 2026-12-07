import { AppError } from '../middleware/errorHandler';

export interface ParsedStatementMovement {
  sequence: number;
  pageNumber: number;
  movementDate: Date;
  documentType: string;
  documentNumber: string | null;
  installment: string | null;
  dueDate: Date | null;
  daysOverdue: number | null;
  debit: string;
  credit: string;
  balance: string;
  rawText: string;
}

export interface ParsedStatement {
  accountName: string | null;
  accountNumber: string | null;
  cuit: string | null;
  reportDate: Date | null;
  periodFrom: Date | null;
  periodTo: Date | null;
  pageCount: number;
  openingBalance: string | null;
  openingDebits: string | null;
  openingCredits: string | null;
  totalDebits: string | null;
  totalCredits: string | null;
  closingBalance: string | null;
  calculatedBalance: string | null;
  difference: string | null;
  movements: ParsedStatementMovement[];
  errors: string[];
  warnings: string[];
}

interface TextItem {
  str?: string;
  transform?: number[];
  width?: number;
}

const moneyPattern = /-?\d{1,3}(?:,\d{3})*\.\d{2}|-?\d+\.\d{2}/g;
const datePattern = /\b\d{2}\/\d{2}\/\d{4}\b/g;

function parseDate(value: string | undefined): Date | null {
  if (!value || !/^\d{2}\/\d{2}\/\d{4}$/.test(value)) return null;
  const [day, month, year] = value.split('/').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date;
}

function isValidCuit(value: string): boolean {
  const digits = value.replace(/\D/g, '');
  if (!/^\d{11}$/.test(digits)) return false;
  const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const sum = weights.reduce((total, weight, index) => total + Number(digits[index]) * weight, 0);
  const remainder = sum % 11;
  const prefix = digits.slice(0, 2);
  const check = remainder === 0 ? 0 : remainder === 1 ? (prefix === '20' || prefix === '27' ? 9 : 4) : 11 - remainder;
  return Number(digits[10]) === check;
}

function amount(value: string): string {
  return value.replace(/,/g, '');
}

function cents(value: string): bigint {
  const negative = value.startsWith('-');
  const normalized = value.replace('-', '');
  const [whole, fraction = '00'] = normalized.split('.');
  const result = BigInt(whole || '0') * 100n + BigInt((fraction + '00').slice(0, 2));
  return negative ? -result : result;
}

function money(value: bigint): string {
  const negative = value < 0n;
  const abs = negative ? -value : value;
  return `${negative ? '-' : ''}${abs / 100n}.${String(abs % 100n).padStart(2, '0')}`;
}

function buildPageLines(items: TextItem[]): string[] {
  const positioned = items
    .filter(item => typeof item.str === 'string' && item.str.trim() && Array.isArray(item.transform))
    .map(item => ({ text: item.str!.trim(), x: item.transform![4] ?? 0, y: item.transform![5] ?? 0 }))
    .sort((a, b) => (b.y - a.y) || (a.x - b.x));

  const rows: Array<{ y: number; parts: Array<{ x: number; text: string }> }> = [];
  for (const item of positioned) {
    let row = rows.find(candidate => Math.abs(candidate.y - item.y) <= 2.5);
    if (!row) {
      row = { y: item.y, parts: [] };
      rows.push(row);
    }
    row.parts.push({ x: item.x, text: item.text });
  }
  return rows
    .sort((a, b) => b.y - a.y)
    .map(row => row.parts.sort((a, b) => a.x - b.x).map(part => part.text).join(' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

function parseMovement(line: string, pageNumber: number, sequence: number): ParsedStatementMovement | null {
  const dateMatch = line.match(/^(\d{2}\/\d{2}\/\d{4})\s+/);
  if (!dateMatch) return null;
  const date = parseDate(dateMatch[1]);
  if (!date) return null;

  const values = [...line.matchAll(moneyPattern)];
  if (values.length < 3) return null;
  const tail = values.slice(-3).map(match => amount(match[0]));
  const firstAmountIndex = values[values.length - 3].index ?? -1;
  if (firstAmountIndex < 0) return null;

  let descriptor = line.slice(dateMatch[0].length, firstAmountIndex).trim();
  const overdueMatch = descriptor.match(/\((-?\d+)\)\s*$/);
  const daysOverdue = overdueMatch ? Number(overdueMatch[1]) : null;
  if (overdueMatch) descriptor = descriptor.slice(0, overdueMatch.index).trim();

  let dueDate: Date | null = null;
  const dueMatch = descriptor.match(/(\d{2}\/\d{2}\/\d{4})\s*$/);
  if (dueMatch) {
    dueDate = parseDate(dueMatch[1]);
    descriptor = descriptor.slice(0, dueMatch.index).trim();
  } else {
    descriptor = descriptor.replace(/\/\s*\/\s*$/, '').trim();
  }

  const typeMatch = descriptor.match(/^((?:FC|NC)\s+[A-Z]|[A-Z]{1,4}(?:\s+[A-Z])?)(?:\s+|$)/i);
  if (!typeMatch) return null;
  const documentType = typeMatch[1].toUpperCase().replace(/\s+/g, ' ');
  const rest = descriptor.slice(typeMatch[0].length).trim();
  const tokens = rest.split(/\s+/).filter(Boolean);
  const documentNumber = tokens.length >= 2 && /^\d+$/.test(tokens[0]) && /^\d+$/.test(tokens[1])
    ? `${tokens[0]}-${tokens[1]}`
    : tokens.find(token => /^\d{4,}$/.test(token)) ?? null;
  const installment = tokens.find(token => /^\d{3}\/\d{3}$/.test(token)) ?? null;

  return {
    sequence,
    pageNumber,
    movementDate: date,
    documentType,
    documentNumber,
    installment,
    dueDate,
    daysOverdue,
    debit: tail[0],
    credit: tail[1],
    balance: tail[2],
    rawText: line,
  };
}

export function parseStatementText(pages: string[][]): ParsedStatement {
  const result: ParsedStatement = {
    accountName: null, accountNumber: null, cuit: null, reportDate: null,
    periodFrom: null, periodTo: null, pageCount: pages.length,
    openingBalance: null, openingDebits: null, openingCredits: null, totalDebits: null, totalCredits: null,
    closingBalance: null, calculatedBalance: null, difference: null,
    movements: [], errors: [], warnings: [],
  };

  const allLines = pages.flatMap((lines, index) => lines.map(line => ({ line, page: index + 1 })));
  pages.forEach((lines, index) => { if (!lines.length) result.errors.push(`La página ${index + 1} no contiene texto extraíble.`); });
  const joined = allLines.map(item => item.line).join('\n');
  for (const item of allLines) {
    const pageHeader = item.line.match(/Página\\s+(\\d+)/i);
    if (pageHeader && Number(pageHeader[1]) !== item.page) {
      result.errors.push(`La numeración del PDF no coincide: la página física ${item.page} figura como página ${pageHeader[1]}.`);
    }
  }

  const reportDateMatch = joined.match(/Fecha\s+(\d{2}\/\d{2}\/\d{4})/i);
  result.reportDate = parseDate(reportDateMatch?.[1]);

  const periodMatch = joined.match(/del\s+(\d{2}\/\d{2}\/\d{4})\s+al\s+(\d{2}\/\d{2}\/\d{4})/i);
  result.periodFrom = parseDate(periodMatch?.[1]);
  result.periodTo = parseDate(periodMatch?.[2]);

  const accountLine = allLines.find(item => /Cuenta\s*:/i.test(item.line))?.line;
  if (accountLine) {
    const match = accountLine.match(/Cuenta\s*:\s*(?:(\d+)\s*-\s*)?(.+?)(?:\s+(\d{2}-\d{8}-\d))?\s*$/i);
    if (match) {
      result.accountNumber = match[1] ?? null;
      result.accountName = match[2]?.trim() ?? null;
      result.cuit = match[3]?.replace(/\D/g, '') ?? null;
    }
    if (!result.cuit) {
      const cuitMatch = accountLine.match(/\b(\d{2}-\d{8}-\d)\b/);
      result.cuit = cuitMatch?.[1].replace(/\D/g, '') ?? null;
      if (cuitMatch) result.accountName = accountLine.slice(accountLine.indexOf('-') + 1, cuitMatch.index).trim();
    }
  }

  let openingIndex = -1;
  let previousBalance: bigint | null = null;
  let calculated: bigint | null = null;
  let sequence = 0;

  for (const { line, page } of allLines) {
    if (/Saldo\s+Inicial/i.test(line)) {
      const values = [...line.matchAll(moneyPattern)];
      if (values.length >= 3) {
        const initialDebit = amount(values[values.length - 3][0]);
        const initialCredit = amount(values[values.length - 2][0]);
        const initialBalance = amount(values[values.length - 1][0]);
        result.openingBalance = initialBalance;
        result.openingDebits = initialDebit;
        result.openingCredits = initialCredit;
        previousBalance = cents(initialBalance);
        calculated = previousBalance;
        openingIndex = sequence;
        // Los acumulados históricos de esta fila no son movimientos del período.
        if (cents(initialDebit) < 0n || cents(initialCredit) < 0n) result.errors.push('El saldo inicial contiene importes negativos no esperados.');
      }
      continue;
    }

    if (/Totales\s+de\s+Cuenta/i.test(line)) {
      const values = [...line.matchAll(moneyPattern)];
      if (values.length >= 3) {
        result.totalDebits = amount(values[values.length - 3][0]);
        result.totalCredits = amount(values[values.length - 2][0]);
        result.closingBalance = amount(values[values.length - 1][0]);
      }
      continue;
    }

    if (/Totales\s+generales|Listado de saldos|Fecha\s+Comprobante|^Hora\s|^Página\s+\d+/i.test(line)) continue;

    const movement = parseMovement(line, page, sequence + 1);
    if (!movement) {
      if (/^\\d{2}\\/\\d{2}\\/\\d{4}\\s+/.test(line)) result.errors.push(`No se pudo interpretar un movimiento de la página ${page}: ${line.slice(0, 120)}`);
      continue;
    }
    sequence += 1;
    result.movements.push(movement);
    if (result.periodFrom && movement.movementDate < result.periodFrom || result.periodTo && movement.movementDate > result.periodTo) {
      result.errors.push(`Movimiento ${sequence}: la fecha está fuera del período informado.`);
    }

    const debit = cents(movement.debit);
    const credit = cents(movement.credit);
    const shownBalance = cents(movement.balance);
    if (debit < 0n || credit < 0n) result.errors.push(`Movimiento ${sequence}: débito o crédito negativo.`);
    if (debit > 0n && credit > 0n) result.errors.push(`Movimiento ${sequence}: tiene débito y crédito simultáneos.`);

    if (calculated !== null) {
      calculated = calculated + debit - credit;
      const delta = calculated > shownBalance ? calculated - shownBalance : shownBalance - calculated;
      if (delta > 1n) result.errors.push(`Movimiento ${sequence}: el saldo no coincide con el cálculo acumulado.`);
    }
    previousBalance = shownBalance;
  }

  if (openingIndex < 0 || result.openingBalance === null) result.errors.push('No se encontró la fila de Saldo Inicial.');
  if (!result.reportDate) result.errors.push('No se pudo identificar la fecha del informe.');
  if (!result.periodFrom || !result.periodTo) result.errors.push('No se pudo identificar el período del estado de cuenta.');
  if (!result.cuit) result.errors.push('No se pudo extraer el CUIT de la cuenta.');
  else if (!isValidCuit(result.cuit)) result.errors.push('El CUIT extraído del PDF no supera la validación de dígito verificador.');
  if (!result.totalDebits || !result.totalCredits || !result.closingBalance) result.errors.push('No se encontró el total de la cuenta.');

  if (result.openingDebits !== null && result.openingCredits !== null && result.totalDebits !== null && result.totalCredits !== null) {
    const movementDebits = result.movements.reduce((sum, movement) => sum + cents(movement.debit), 0n);
    const movementCredits = result.movements.reduce((sum, movement) => sum + cents(movement.credit), 0n);
    const debitDifference = cents(result.openingDebits) + movementDebits - cents(result.totalDebits);
    const creditDifference = cents(result.openingCredits) + movementCredits - cents(result.totalCredits);
    if (debitDifference > 1n || debitDifference < -1n) result.errors.push('El total de débitos no coincide con el saldo inicial más los movimientos del período.');
    if (creditDifference > 1n || creditDifference < -1n) result.errors.push('El total de créditos no coincide con el saldo inicial más los movimientos del período.');
  }

  if (calculated !== null && result.closingBalance !== null) {
    result.calculatedBalance = money(calculated);
    const closing = cents(result.closingBalance);
    const diff = calculated - closing;
    result.difference = money(diff);
    if (diff > 1n || diff < -1n) result.errors.push('El saldo final calculado no coincide con el saldo informado en el total de cuenta.');
  }

  if (result.reportDate && result.periodTo && result.reportDate.getTime() < result.periodTo.getTime()) {
    result.warnings.push('La fecha del informe es anterior al fin del período informado; requiere revisión.');
  }

  const uniqueRows = new Set<string>();
  for (const movement of result.movements) {
    const key = movement.rawText.replace(/\s+/g, ' ').trim();
    if (uniqueRows.has(key)) result.errors.push('Se detectaron movimientos duplicados idénticos en el documento.');
    uniqueRows.add(key);
  }

  return result;
}

export async function extractStatementPdf(buffer: Buffer): Promise<ParsedStatement> {
  if (buffer.length < 8 || buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
    throw new AppError(400, 'El archivo no tiene una estructura PDF válida.');
  }
  const moduleName = 'pdfjs-dist/legacy/build/pdf.mjs';
  const pdfjs: any = await import(moduleName);
  const document = await pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    isEvalSupported: false,
    stopAtErrors: true,
  }).promise;

  try {
    if (!Number.isInteger(document.numPages) || document.numPages < 1 || document.numPages > 100) {
      throw new AppError(422, 'El PDF debe tener entre 1 y 100 páginas.');
    }
    const pages: string[][] = [];
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      pages.push(buildPageLines(content.items as TextItem[]));
      page.cleanup();
    }
    const parsed = parseStatementText(pages);
    if (parsed.pageCount !== document.numPages) parsed.errors.push('No se pudieron procesar todas las páginas del PDF.');
    return parsed;
  } finally {
    await document.destroy();
  }
}
