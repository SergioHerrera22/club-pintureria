import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStatementText } from '../src/services/accountStatementParser.service.js';

const header = [
  'Fecha 22/10/2026 Página 1',
  'Listado de saldos por fecha de la cuenta corriente de clientes del 01/09/2026 al 22/10/2026',
  'Cuenta: 8518 - GSI S.R.L 30-71863260-5',
  'Fecha Comprobante Cuota Vencim. Días Débito Crédito Saldo',
  '01/09/2026 Saldo Inicial / / (0) 48,270,446.92 46,684,534.16 1,585,912.76',
  '02/09/2026 FC A 00006 00008182 001/001 02/10/2026 (30) 158,267.29 0.00 1,744,180.05',
];
const secondPage = [
  'Fecha 22/10/2026 Página 2',
  '15/10/2026 CH 00000 29670190 000/000 / / (0) 8,000,000.00 0.00 9,744,180.05',
  '15/10/2026 RC X 00006 00003990 000/000 / / (0) 0.00 8,000,000.00 1,744,180.05',
  'Totales de Cuenta: 8518 - GSI S.R.L 56,428,714.21 54,684,534.16 1,744,180.05',
  'Totales generales 56,428,714.21 54,684,534.16 1,744,180.05',
];

test('extrae movimientos de todas las páginas y conserva tipos de comprobante', () => {
  const parsed = parseStatementText([header, secondPage]);
  assert.equal(parsed.pageCount, 2);
  assert.equal(parsed.cuit, '30718632605');
  assert.equal(parsed.movements.length, 3);
  assert.equal(parsed.movements[1].documentType, 'CH');
  assert.equal(parsed.movements[2].documentType, 'RC X');
  assert.equal(parsed.closingBalance, '1744180.05');
  assert.equal(parsed.difference, '0.00');
  assert.deepEqual(parsed.errors, []);
});

test('marca como error un saldo acumulado inconsistente', () => {
  const invalid = [...header];
  invalid[5] = '02/09/2026 FC A 00006 00008182 001/001 02/10/2026 (30) 158,267.29 0.00 1,744,180.07';
  const parsed = parseStatementText([invalid, secondPage]);
  assert.ok(parsed.errors.some(error => error.includes('saldo no coincide')));
});

test('no acepta páginas vacías', () => {
  const parsed = parseStatementText([header, []]);
  assert.ok(parsed.errors.some(error => error.includes('página 2')));
});

test('acepta un estado de cuenta sin movimientos del período si los saldos concilian', () => {
  const quiet = [
    'Fecha 22/10/2026 Página 1',
    'Listado de saldos por fecha de la cuenta corriente de clientes del 01/09/2026 al 22/10/2026',
    'Cuenta: 8518 - GSI S.R.L 30-71863260-5',
    'Fecha Comprobante Cuota Vencim. Días Débito Crédito Saldo',
    '01/09/2026 Saldo Inicial / / (0) 48,270,446.92 46,684,534.16 1,585,912.76',
    'Totales de Cuenta: 8518 - GSI S.R.L 48,270,446.92 46,684,534.16 1,585,912.76',
  ];
  const parsed = parseStatementText([quiet]);
  assert.equal(parsed.movements.length, 0);
  assert.deepEqual(parsed.errors, []);
});

test('detecta una numeración de página interrumpida', () => {
  const wrongPage = [...secondPage];
  wrongPage[0] = 'Fecha 22/10/2026 Página 3';
  const parsed = parseStatementText([header, wrongPage]);
  assert.ok(parsed.errors.some(error => error.includes('numeración del PDF no coincide')));
});
