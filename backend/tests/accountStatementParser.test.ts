import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStatementText, extractStatementPdf } from '../src/services/accountStatementParser.service.js';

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


test('extrae un PDF digital completo usando PDF.js en Node', async () => {
  const pdf = Buffer.from('JVBERi0xLjMKJZOMi54gUmVwb3J0TGFiIEdlbmVyYXRlZCBQREYgZG9jdW1lbnQgKG9wZW5zb3VyY2UpCjEgMCBvYmoKPDwKL0YxIDIgMCBSCj4+CmVuZG9iagoyIDAgb2JqCjw8Ci9CYXNlRm9udCAvSGVsdmV0aWNhIC9FbmNvZGluZyAvV2luQW5zaUVuY29kaW5nIC9OYW1lIC9GMSAvU3VidHlwZSAvVHlwZTEgL1R5cGUgL0ZvbnQKPj4KZW5kb2JqCjMgMCBvYmoKPDwKL0NvbnRlbnRzIDcgMCBSIC9NZWRpYUJveCBbIDAgMCA2MTIgNzkyIF0gL1BhcmVudCA2IDAgUiAvUmVzb3VyY2VzIDw8Ci9Gb250IDEgMCBSIC9Qcm9jU2V0IFsgL1BERiAvVGV4dCAvSW1hZ2VCIC9JbWFnZUMgL0ltYWdlSSBdCj4+IC9Sb3RhdGUgMCAvVHJhbnMgPDwKCj4+IAogIC9UeXBlIC9QYWdlCj4+CmVuZG9iago0IDAgb2JqCjw8Ci9QYWdlTW9kZSAvVXNlTm9uZSAvUGFnZXMgNiAwIFIgL1R5cGUgL0NhdGFsb2cKPj4KZW5kb2JqCjUgMCBvYmoKPDwKL0F1dGhvciAoYW5vbnltb3VzKSAvQ3JlYXRpb25EYXRlIChEOjIwMjYxMjA5MTEzNzAzKzAwJzAwJykgL0NyZWF0b3IgKGFub255bW91cykgL0tleXdvcmRzICgpIC9Nb2REYXRlIChEOjIwMjYxMjA5MTEzNzAzKzAwJzAwJykgL1Byb2R1Y2VyIChSZXBvcnRMYWIgUERGIExpYnJhcnkgLSBcKG9wZW5zb3VyY2VcKSkgCiAgL1N1YmplY3QgKHVuc3BlY2lmaWVkKSAvVGl0bGUgKHVudGl0bGVkKSAvVHJhcHBlZCAvRmFsc2UKPj4KZW5kb2JqCjYgMCBvYmoKPDwKL0NvdW50IDEgL0tpZHMgWyAzIDAgUiBdIC9UeXBlIC9QYWdlcwo+PgplbmRvYmoKNyAwIG9iago8PAovRmlsdGVyIFsgL0FTQ0lJODVEZWNvZGUgL0ZsYXRlRGVjb2RlIF0gL0xlbmd0aCAzOTEKPj4Kc3RyZWFtCkdhc2FrYj4sci8mQTdgZmpwM0FYRnJmPS9cM1hlKlYmZzJVMzspOFghSjlsLUQ+QVtPS1NnZmhKTG1wKGYkPFgrZkY3PitMUkwwO11nXUdBWV83RS4vInBBJj1QMCVWa0ZZVT9MYyoiLFw2OWw0WTM4XUhhTSxnamtjUz5ZP3VJWHRBMjQuTkFjRCo/QV1QUVhQJUdVdEFjT3JZcWVgLU8yZixIWiopXGc/aVRnSTRRcF9CR1VWOXFYUk0zcDhcNjM1YlQjRmtVVTNYdD5NNTZpVVQmcWJKZT9iLEteSyVCPDpYOkxPMVJpTzNrSiNdXXAvcD1ORCJGWytdVGBtOmhBPlcxaGRzSmkwKUJiT2xDc2FwanRYaGAkRUxWWC8iX0RjIVo9cTBQUydtSjE0ZjA+a1haIjxpJzhZTjg2TGdwM1s6MlU9ZUNEW2JdIWUyaWtFZGxuMHIwLU9XWTInOT5BOkdvWildMkhqLzdGPyFTTSM1S2xeM1NlP08oKVJGPyYncVc7fj5lbmRzdHJlYW0KZW5kb2JqCnhyZWYKMCA4CjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDA2MSAwMDAwMCBuIAowMDAwMDAwMDkyIDAwMDAwIG4gCjAwMDAwMDAxOTkgMDAwMDAgbiAKMDAwMDAwMDM5MiAwMDAwMCBuIAowMDAwMDAwNDYwIDAwMDAwIG4gCjAwMDAwMDA3MjEgMDAwMDAgbiAKMDAwMDAwMDc4MCAwMDAwMCBuIAp0cmFpbGVyCjw8Ci9JRCAKWzxkZTYwMmZjODNmZDJkYTZiMmQwN2UxNzQzYjAwZmJmOT48ZGU2MDJmYzgzZmQyZGE2YjJkMDdlMTc0M2IwMGZiZjk+XQolIFJlcG9ydExhYiBnZW5lcmF0ZWQgUERGIGRvY3VtZW50IC0tIGRpZ2VzdCAob3BlbnNvdXJjZSkKCi9JbmZvIDUgMCBSCi9Sb290IDQgMCBSCi9TaXplIDgKPj4Kc3RhcnR4cmVmCjEyNjEKJSVFT0YK', 'base64');
  const parsed = await extractStatementPdf(pdf);
  assert.equal(parsed.pageCount, 1);
  assert.equal(parsed.cuit, '30718632605');
  assert.equal(parsed.movements.length, 1);
  assert.equal(parsed.movements[0].documentType, 'FC A');
  assert.equal(parsed.closingBalance, '1586012.76');
  assert.deepEqual(parsed.errors, []);
});


test('extrae un estado TGI digital con FC, NC, CH y RC mediante PDF.js', async () => {
  const pdf = Buffer.from('JVBERi0xLjMKJZOMi54gUmVwb3J0TGFiIEdlbmVyYXRlZCBQREYgZG9jdW1lbnQgKG9wZW5zb3VyY2UpCjEgMCBvYmoKPDwKL0YxIDIgMCBSIC9GMiAzIDAgUgo+PgplbmRvYmoKMiAwIG9iago8PAovQmFzZUZvbnQgL0hlbHZldGljYSAvRW5jb2RpbmcgL1dpbkFuc2lFbmNvZGluZyAvTmFtZSAvRjEgL1N1YnR5cGUgL1R5cGUxIC9UeXBlIC9Gb250Cj4+CmVuZG9iagozIDAgb2JqCjw8Ci9CYXNlRm9udCAvQ291cmllciAvRW5jb2RpbmcgL1dpbkFuc2lFbmNvZGluZyAvTmFtZSAvRjIgL1N1YnR5cGUgL1R5cGUxIC9UeXBlIC9Gb250Cj4+CmVuZG9iago0IDAgb2JqCjw8Ci9Db250ZW50cyA4IDAgUiAvTWVkaWFCb3ggWyAwIDAgNTk1LjI3NTYgODQxLjg4OTggXSAvUGFyZW50IDcgMCBSIC9SZXNvdXJjZXMgPDwKL0ZvbnQgMSAwIFIgL1Byb2NTZXQgWyAvUERGIC9UZXh0IC9JbWFnZUIgL0ltYWdlQyAvSW1hZ2VJIF0KPj4gL1JvdGF0ZSAwIC9UcmFucyA8PAoKPj4gCiAgL1R5cGUgL1BhZ2UKPj4KZW5kb2JqCjUgMCBvYmoKPDwKL1BhZ2VNb2RlIC9Vc2VOb25lIC9QYWdlcyA3IDAgUiAvVHlwZSAvQ2F0YWxvZwo+PgplbmRvYmoKNiAwIG9iago8PAovQXV0aG9yIChhbm9ueW1vdXMpIC9DcmVhdGlvbkRhdGUgKEQ6MjAyNjEyMDkxOTA0MzIrMDAnMDAnKSAvQ3JlYXRvciAoYW5vbnltb3VzKSAvS2V5d29yZHMgKCkgL01vZERhdGUgKEQ6MjAyNjEyMDkxOTA0MzIrMDAnMDAnKSAvUHJvZHVjZXIgKFJlcG9ydExhYiBQREYgTGlicmFyeSAtIFwob3BlbnNvdXJjZVwpKSAKICAvU3ViamVjdCAodW5zcGVjaWZpZWQpIC9UaXRsZSAoRXN0YWRvIGRlIGN1ZW50YSBkZSBwcnVlYmEpIC9UcmFwcGVkIC9GYWxzZQo+PgplbmRvYmoKNyAwIG9iago8PAovQ291bnQgMSAvS2lkcyBbIDQgMCBSIF0gL1R5cGUgL1BhZ2VzCj4+CmVuZG9iago4IDAgb2JqCjw8Ci9GaWx0ZXIgWyAvQVNDSUk4NURlY29kZSAvRmxhdGVEZWNvZGUgXSAvTGVuZ3RoIDU1Nwo+PgpzdHJlYW0KR2FzYlc+dS5MZCY7S1pQKCU3dWo9STw1bjhwYVhFTkAnVz4oL01VLCU4czl0OnBzTlxzNm04SjAvXThjOiJZZUBSOmo2QU9CSERncSRPVylpRDE6QU9GRF5JMDE3az8zNSlWQEpbZFFKXV1hJWpTVitfaixYVClab3FdWW4xSm0tZ3FncTRoa0JSWDBaRSxrTyVGVF9zczg7bCsqdC51OUtAOG0hJTBJTF1GZT1bXEhbOGpSUnIiZSYuKnVNVDY4X2pxTj1RdFlZdU1cNEQsRzVxVlIudDguVSRuIj1rT1d0Sl80VVVFRyI/KW1bcSlEQDpcJnRaR3BSV1wqSF8zVCwkbGY4SjhGN0NcPTosQDNmJmdfWVJLZEgrRUtiNTdhUjYpUz5UZlxQWW4+Lmk1PVhbQCkuXmZNdCk+TSUyZz5OI24vSGo3ayZEajglZVpIb0pwZClnTV5mYSEoZSNlO250NFNWUktRJy44TD0mYEJvSG8/dS4wMmYhazpvLEgvVj5EKU5AaHJEQl00NDNIMG1vaTZAaS1waHNlQWM+LC1bMnRNSUNrRVQpIiFdO1AuXyQzRVJKdWZKY2RXTkUwc1FAcTVyVkNSSmInZEIsSDNjMTUsdFE5N2pZMS5LLSZFcE8iT0ozS0EnXDRxOSQ1cmA7L1ZVTkRlRzBDOUZgMGhCUVo8cV1uOiJYRCUiOSowYiM5MV5sS15RRmdOPyJnOGtvN2o7IUphRipffj5lbmRzdHJlYW0KZW5kb2JqCnhyZWYKMCA5CjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDA2MSAwMDAwMCBuIAowMDAwMDAwMTAyIDAwMDAwIG4gCjAwMDAwMDAyMDkgMDAwMDAgbiAKMDAwMDAwMDMxNCAwMDAwMCBuIAowMDAwMDAwNTE3IDAwMDAwIG4gCjAwMDAwMDA1ODUgMDAwMDAgbiAKMDAwMDAwMDg2NCAwMDAwMCBuIAowMDAwMDAwOTIzIDAwMDAwIG4gCnRyYWlsZXIKPDwKL0lEIApbPDU4NjJiZmRjOGUyNTg5MzViMzVhZmYwMmNlOTE4NjUyPjw1ODYyYmZkYzhlMjU4OTM1YjM1YWZmMDJjZTkxODY1Mj5dCiUgUmVwb3J0TGFiIGdlbmVyYXRlZCBQREYgZG9jdW1lbnQgLS0gZGlnZXN0IChvcGVuc291cmNlKQoKL0luZm8gNiAwIFIKL1Jvb3QgNSAwIFIKL1NpemUgOQo+PgpzdGFydHhyZWYKMTU3MAolJUVPRgo=', 'base64');
  const parsed = await extractStatementPdf(pdf);
  assert.equal(parsed.pageCount, 1);
  assert.equal(parsed.cuit, '30123456781');
  assert.deepEqual(parsed.movements.map(movement => movement.documentType), ['FC A', 'CH', 'RC X', 'NC A']);
  assert.equal(parsed.totalDebits, '11500.00');
  assert.equal(parsed.totalCredits, '9500.00');
  assert.equal(parsed.closingBalance, '2000.00');
  assert.equal(parsed.difference, '0.00');
  assert.deepEqual(parsed.errors, []);
});
