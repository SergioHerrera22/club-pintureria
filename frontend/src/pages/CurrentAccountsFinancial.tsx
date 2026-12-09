import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, RefreshCw, Loader2, Search, FileText, AlertTriangle, ExternalLink, X } from 'lucide-react';
import api from '../lib/api';

type Account = {
  id: string;
  active: boolean;
  alDia: boolean;
  discountsEnabled: boolean;
  termsEnabled: boolean;
  otherBenefitsEnabled: boolean;
  canRedeemProducts: boolean;
  razonSocial: string;
  cuit: string | null;
  client: { name: string; dni: string; branch?: { name: string } | null };
  painter: { name: string; dni: string } | null;
};
type Statement = {
  importId: string;
  accountId: string;
  accountName: string;
  clientName: string;
  clientDni: string;
  reportDate: string | null;
  snapshot: { closingBalance: string; openingBalance: string; totalDebits: string; totalCredits: string; difference: string; movementCount: number };
};
type Detail = {
  id: string;
  originalName: string;
  reportDate: string | null;
  snapshot: { closingBalance: string; openingBalance: string; totalDebits: string; totalCredits: string; difference: string; movementCount: number } | null;
  account?: { razonSocial: string; client: { firstName: string; lastName: string; dni: string } };
  movements?: Array<{ id: string; movementDate: string; documentType: string; documentNumber: string | null; installment: string | null; dueDate: string | null; debit: string; credit: string; balance: string }>;
};
const money = (value: unknown) => value == null ? '—' : new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(Number(value));
const date = (value: string | null | undefined) => {
  if (!value) return '—';
  const match = String(value).match(/^(\\d{4})-(\\d{2})-(\\d{2})/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : new Date(value).toLocaleDateString('es-AR');
};

export default function CurrentAccountsFinancial() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [statements, setStatements] = useState<Statement[]>([]);
  const [finance, setFinance] = useState<any>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [accountResponse, financeResponse] = await Promise.all([
        api.get('/current-accounts'),
        api.get('/current-accounts/statements/calendar'),
      ]);
      setAccounts(accountResponse.data.accounts || []);
      setStatements(financeResponse.data.accounts || []);
      setFinance(financeResponse.data || null);
    } catch (err: any) {
      setError(err.response?.data?.error || 'No se pudo cargar el dashboard financiero.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const latestByAccount = useMemo(() => {
    const map = new Map<string, Statement>();
    for (const row of statements) map.set(row.accountId, row);
    return map;
  }, [statements]);

  const filteredAccounts = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('es-AR');
    return accounts
      .filter(account => !normalized || [account.razonSocial, account.client.name, account.client.dni, account.cuit || '', account.painter?.name || ''].some(value => value.toLocaleLowerCase('es-AR').includes(normalized)))
      .sort((a, b) => {
        const balanceA = Number(latestByAccount.get(a.id)?.snapshot?.closingBalance || 0);
        const balanceB = Number(latestByAccount.get(b.id)?.snapshot?.closingBalance || 0);
        return balanceB - balanceA || a.client.name.localeCompare(b.client.name, 'es-AR');
      });
  }, [accounts, latestByAccount, query]);

  const openDetail = async (statementId: string) => {
    setBusy(statementId);
    setError('');
    try {
      const response = await api.get('/current-accounts/statements/' + statementId);
      setDetail(response.data);
    } catch (err: any) {
      setError(err.response?.data?.error || 'No se pudo abrir el detalle financiero.');
    } finally {
      setBusy('');
    }
  };

  const summary = finance?.summary || {};
  const dueItems = finance?.dueItems || [];

  return <div className="space-y-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <Link to="/current-accounts" className="inline-flex items-center gap-2 text-sm text-primary-700 hover:underline"><ArrowLeft className="h-4 w-4" /> Volver a Cuentas Corrientes</Link>
        <h1 className="mt-2 text-2xl font-bold text-gray-900">Dashboard financiero</h1>
        <p className="text-sm text-gray-500">Saldos y movimientos obtenidos de los últimos estados de cuenta confirmados.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link to="/current-accounts/statements" className="btn-secondary inline-flex items-center gap-2"><FileText className="h-4 w-4" /> Estados de cuenta</Link>
        <button onClick={() => void load()} disabled={loading} className="btn-secondary inline-flex items-center gap-2"><RefreshCw className={loading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} /> Actualizar</button>
      </div>
    </div>

    {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      <div className="flex items-start gap-2"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" /><div><strong>Alcance de la información financiera</strong><p className="mt-1">Los saldos reflejan exclusivamente estados de cuenta PDF confirmados. Los vencimientos son fechas informadas por el documento; no prueban que una factura siga impaga. La deuda vencida real requiere imputar recibos y cheques desde Tiempo Gestión Integral. Los puntos del programa no representan deuda ni saldo financiero.</p></div></div>
    </div>

    {loading && !finance ? <div className="rounded-xl border bg-white p-12 text-center text-gray-500"><Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin" /> Cargando información financiera…</div> : <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
        <div className="rounded-xl border bg-white p-4"><p className="text-xs text-gray-500">Cuentas corrientes</p><p className="mt-1 text-2xl font-bold">{accounts.length}</p><p className="text-xs text-gray-500">{accounts.filter(a => a.active).length} activas</p></div>
        <div className="rounded-xl border bg-white p-4"><p className="text-xs text-gray-500">Con estado confirmado</p><p className="mt-1 text-2xl font-bold">{summary.accountsWithConfirmedStatement ?? latestByAccount.size}</p></div>
        <div className="rounded-xl border bg-white p-4"><p className="text-xs text-gray-500">Saldo consolidado importado</p><p className="mt-1 text-xl font-bold">{money(summary.consolidatedImportedBalance)}</p><p className="text-xs text-gray-500">Última versión por cuenta</p></div>
        <div className="rounded-xl border bg-white p-4"><p className="text-xs text-gray-500">Cuentas con saldo positivo</p><p className="mt-1 text-2xl font-bold">{summary.accountsWithPositiveBalance ?? 0}</p></div>
        <div className="rounded-xl border bg-white p-4"><p className="text-xs text-gray-500">Importaciones observadas</p><p className="mt-1 text-2xl font-bold">{summary.observedImports ?? 0}</p><p className="text-xs text-gray-500">Requieren revisión</p></div>
        <div className="rounded-xl border bg-white p-4"><p className="text-xs text-gray-500">Deuda vencida real</p><p className="mt-1 text-lg font-bold">No determinable</p><p className="text-xs text-gray-500">Sin imputaciones TGI disponibles</p></div>
      </div>

      <section className="overflow-hidden rounded-xl border bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
          <div><h2 className="font-semibold">Ficha financiera por cuenta</h2><p className="text-xs text-gray-500">Seleccioná una cuenta para consultar el último estado confirmado y sus movimientos.</p></div>
          <label className="relative w-full sm:max-w-xs"><Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" /><input className="input pl-9" value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar razón social, cliente, DNI…" /></label>
        </div>
        {filteredAccounts.length === 0 ? <p className="p-8 text-center text-sm text-gray-500">No hay cuentas que coincidan con la búsqueda.</p> : <div className="overflow-x-auto"><table className="min-w-full text-sm"><thead className="bg-gray-50 text-left text-xs text-gray-500"><tr><th className="p-3">Cuenta / cliente</th><th className="p-3">Pintor designado</th><th className="p-3">Beneficios</th><th className="p-3">Estado PDF</th><th className="p-3 text-right">Saldo informado</th><th className="p-3">Fecha informe</th><th className="p-3">Acción</th></tr></thead><tbody className="divide-y">{filteredAccounts.map(account => {
          const statement = latestByAccount.get(account.id);
          const enabledBenefits = [
            account.discountsEnabled ? 'Descuentos' : null,
            account.termsEnabled ? 'Plazos de pago' : null,
            account.otherBenefitsEnabled ? 'Otros beneficios' : null,
            account.canRedeemProducts ? 'Canje de productos' : null,
          ].filter(Boolean) as string[];
          return <tr key={account.id} className="hover:bg-gray-50">
            <td className="p-3"><p className="font-medium">{account.razonSocial || account.client.name}</p><p className="text-xs text-gray-500">{account.client.name} · DNI {account.client.dni}</p><p className="text-xs text-gray-400">{account.client.branch?.name || 'Sucursal no informada'}</p></td>
            <td className="p-3">{account.painter?.name || 'Sin pintor'}{account.painter && <p className="text-xs text-gray-500">DNI {account.painter.dni}</p>}</td>
            <td className="p-3"><div className="flex max-w-xs flex-wrap gap-1">{enabledBenefits.length ? enabledBenefits.map(benefit => <span key={benefit} className="rounded bg-blue-50 px-2 py-1 text-xs text-blue-700">{benefit}</span>) : <span className="text-xs text-gray-400">Sin beneficios</span>}</div></td>
            <td className="p-3"><span className={statement ? 'rounded-full bg-green-50 px-2 py-1 text-xs text-green-700' : 'rounded-full bg-gray-100 px-2 py-1 text-xs text-gray-600'}>{statement ? 'Confirmado' : 'Sin estado'}</span><p className="mt-1 text-xs text-gray-500">{statement ? (Number(statement.snapshot.closingBalance) > 0 ? 'Con saldo pendiente' : 'Sin saldo deudor') : 'Estado financiero no importado'}</p><p className="text-xs text-gray-500">Cuenta {account.active ? 'activa' : 'inactiva'}</p></td>
            <td className="p-3 text-right font-semibold tabular-nums">{statement ? money(statement.snapshot?.closingBalance) : '—'}</td>
            <td className="p-3">{date(statement?.reportDate)}</td>
            <td className="p-3">{statement ? <button onClick={() => void openDetail(statement.importId)} disabled={!!busy} className="text-primary-700 hover:underline disabled:opacity-50">{busy === statement.importId ? 'Abriendo…' : 'Ver ficha'}</button> : <Link to="/current-accounts/statements" className="text-primary-700 hover:underline">Importar PDF</Link>}</td>
          </tr>;
        })}</tbody></table></div>}
      </section>

      <section className="overflow-hidden rounded-xl border bg-white">
        <div className="border-b p-4"><h2 className="font-semibold">Calendario de vencimientos informados</h2><p className="mt-1 text-xs text-gray-500">{finance?.dueItemsDisclaimer || 'Fechas tomadas del último PDF confirmado por cuenta; no equivalen a deuda impaga.'}</p></div>
        {dueItems.length === 0 ? <p className="p-6 text-sm text-gray-500">No hay vencimientos con fecha informada en los últimos estados confirmados.</p> : <div className="overflow-x-auto"><table className="min-w-full text-sm"><thead className="bg-gray-50 text-left text-xs text-gray-500"><tr><th className="p-3">Vencimiento</th><th className="p-3">Cliente / cuenta</th><th className="p-3">Comprobante</th><th className="p-3">Fecha movimiento</th><th className="p-3 text-right">Débito informado</th><th className="p-3">Condición</th></tr></thead><tbody className="divide-y">{dueItems.map((item: any) => <tr key={item.id}><td className="p-3 font-medium">{date(item.dueDate)}</td><td className="p-3">{item.accountName}<p className="text-xs text-gray-500">DNI {item.clientDni}</p></td><td className="p-3">{item.documentType} {item.documentNumber || ''}</td><td className="p-3">{date(item.movementDate)}</td><td className="p-3 text-right tabular-nums">{money(item.debit)}</td><td className="p-3 text-xs text-gray-500">Vencimiento informado; imputación no disponible</td></tr>)}</tbody></table></div>}
      </section>
    </>}

    {detail && <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Ficha financiera">
      <section className="my-6 w-full max-w-5xl rounded-xl bg-white p-4 shadow-xl sm:p-6">
        <div className="flex items-start justify-between gap-3"><div><h2 className="text-xl font-bold">Ficha financiera</h2><p className="text-sm text-gray-500">{detail.account?.razonSocial || 'Cuenta corriente'} · {detail.account?.client?.firstName} {detail.account?.client?.lastName} · DNI {detail.account?.client?.dni}</p><p className="text-xs text-gray-500">Archivo: {detail.originalName} · Informe: {date(detail.reportDate)}</p></div><button onClick={() => setDetail(null)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100" aria-label="Cerrar"><X className="h-5 w-5" /></button></div>
        {detail.snapshot && <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{[['Saldo inicial',detail.snapshot.openingBalance],['Débitos',detail.snapshot.totalDebits],['Créditos',detail.snapshot.totalCredits],['Saldo final',detail.snapshot.closingBalance],['Diferencia',detail.snapshot.difference]].map(([label,value]) => <div key={String(label)} className="rounded-lg bg-gray-50 p-3"><p className="text-xs text-gray-500">{label}</p><p className="mt-1 font-semibold">{money(value)}</p></div>)}</div>}
        <div className="mt-5"><h3 className="mb-2 font-semibold">Movimientos del estado confirmado</h3><div className="max-h-[55vh] overflow-auto rounded-lg border"><table className="min-w-full text-xs"><thead className="sticky top-0 bg-gray-50 text-left"><tr>{['Fecha','Comprobante','Vencimiento','Débito','Crédito','Saldo'].map(label => <th key={label} className="p-2">{label}</th>)}</tr></thead><tbody className="divide-y">{(detail.movements || []).map(movement => <tr key={movement.id}><td className="p-2">{date(movement.movementDate)}</td><td className="p-2">{movement.documentType} {movement.documentNumber || ''}{movement.installment ? ' · ' + movement.installment : ''}</td><td className="p-2">{date(movement.dueDate)}</td><td className="p-2">{money(movement.debit)}</td><td className="p-2">{money(movement.credit)}</td><td className="p-2">{money(movement.balance)}</td></tr>)}</tbody></table></div></div>
        <div className="mt-4 flex justify-end"><Link to="/current-accounts/statements" className="btn-secondary inline-flex items-center gap-2"><ExternalLink className="h-4 w-4" /> Abrir estados de cuenta</Link></div>
      </section>
    </div>}
  </div>;
}
