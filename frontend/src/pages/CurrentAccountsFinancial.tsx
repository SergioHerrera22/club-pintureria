import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft, RefreshCw, Loader2, Search, FileText, X, Wallet,
  Award, ShoppingBag, Gift, AlertCircle,
} from 'lucide-react';
import api from '../lib/api';
import { formatNumber } from '../lib/utils';

type Account = {
  id: string;
  overdueReview?: { thresholdDays: number; thresholdExceeded: boolean; thresholdDocuments: Array<{ id: string; daysOverdue: number }> };
  active: boolean;
  alDia: boolean;
  discountsEnabled: boolean;
  termsEnabled: boolean;
  otherBenefitsEnabled: boolean;
  canRedeemProducts: boolean;
  razonSocial: string;
  cuit: string | null;
  client: {
    id: string; name: string; dni: string; currentPoints: number;
    totalPointsEarned: number; totalPointsRedeemed: number;
    branch?: { name: string } | null;
  };
  painter: {
    id: string; name: string; dni: string; currentPoints: number;
    totalPointsEarned: number; totalPointsRedeemed: number;
  } | null;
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
type Dashboard = {
  overdueReview?: { thresholdDays: number; thresholdExceeded: boolean; thresholdDocuments: Array<{ id: string; documentType: string; documentNumber: string | null; dueDate: string; daysOverdue: number }> };
  account: {
    id: string; active: boolean; alDia: boolean; razonSocial: string; cuit: string | null;
    discountsEnabled: boolean; termsEnabled: boolean; otherBenefitsEnabled: boolean; canRedeemProducts: boolean;
    client: { id: string; name: string; dni: string; email: string | null; phone: string | null; currentPoints: number; totalPointsEarned: number; totalPointsRedeemed: number };
    painter: { id: string; name: string; dni: string; currentPoints: number; totalPointsEarned: number; totalPointsRedeemed: number } | null;
  };
  purchases: Array<{
    id: string; receiptNumber: string; total: number; pointsEarned: number; clientPoints: number;
    painterPoints: number; status: string; createdAt: string; branch: string | null; cashier: string;
    items: Array<{ name: string; code: string; quantity: number; lineTotal: number }>;
  }>;
  redemptions: Array<{ id: string; userId: string; userName: string; prizeName: string; category: string; pointsSpent: number; status: string; createdAt: string; processedAt: string | null }>;
  statement: null | {
    originalName: string; reportDate: string | null; confirmedAt: string | null;
    snapshot: { openingBalance: string; totalDebits: string; totalCredits: string; closingBalance: string; difference: string; movementCount: number } | null;
    movements: Array<{ id: string; movementDate: string | null; documentType: string; documentNumber: string | null; dueDate: string | null; debit: string; credit: string; balance: string }>;
  };
};

const money = (value: unknown) => value == null ? '—' : new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 2 }).format(Number(value));
const date = (value: string | null | undefined) => {
  if (!value) return '—';
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : new Date(value).toLocaleDateString('es-AR');
};
const balanceLabel = (value: number) => value < 0 ? 'Saldo a favor' : value > 0 ? 'Saldo pendiente' : 'Sin saldo informado';

export default function CurrentAccountsFinancial() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [statements, setStatements] = useState<Statement[]>([]);
  const [selected, setSelected] = useState<Dashboard | null>(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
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
    } catch (err: any) {
      setError(err.response?.data?.error || 'No se pudo cargar la información de las cuentas.');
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
    return accounts.filter(account => !normalized || [
      account.razonSocial, account.client.name, account.client.dni, account.cuit || '', account.painter?.name || '',
    ].some(value => value.toLocaleLowerCase('es-AR').includes(normalized)));
  }, [accounts, query]);

  const openDashboard = async (accountId: string) => {
    setDetailLoading(true);
    setError('');
    try {
      const response = await api.get<Dashboard>(`/current-accounts/${accountId}/dashboard`);
      setSelected(response.data);
    } catch (err: any) {
      setError(err.response?.data?.error || 'No se pudo abrir la información de esta cuenta.');
    } finally {
      setDetailLoading(false);
    }
  };

  const totalBalance = statements.reduce((sum, row) => sum + Number(row.snapshot?.closingBalance || 0), 0);
  const activeAccounts = accounts.filter(account => account.active).length;
  const accountsOnTime = accounts.filter(account => account.alDia).length;
  const overdueAccounts = accounts.filter(account => account.overdueReview?.thresholdExceeded).length;
  const totalPoints = accounts.reduce((sum, account) => sum + account.client.totalPointsEarned, 0);
  const totalPainterPoints = accounts.reduce((sum, account) => sum + (account.painter?.totalPointsEarned ?? 0), 0);
  const totalRedeemed = accounts.reduce((sum, account) => sum + account.client.totalPointsRedeemed, 0);
  const totalPainterRedeemed = accounts.reduce((sum, account) => sum + (account.painter?.totalPointsRedeemed ?? 0), 0);

  return <div className="space-y-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <Link to="/current-accounts" className="inline-flex items-center gap-2 text-sm text-primary-700 hover:underline"><ArrowLeft className="h-4 w-4" /> Volver a Cuentas Corrientes</Link>
        <h1 className="mt-2 text-2xl font-bold text-gray-900">Resumen de cuentas corrientes</h1>
        <p className="text-sm text-gray-500">Compras registradas, puntos ganados, canjes y estado de cada cuenta.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link to="/current-accounts/statements" className="btn-secondary inline-flex items-center gap-2"><FileText className="h-4 w-4" /> Estados de cuenta</Link>
        <button onClick={() => void load()} disabled={loading} className="btn-secondary inline-flex items-center gap-2"><RefreshCw className={loading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} /> Actualizar</button>
      </div>
    </div>

    {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <div className="rounded-xl border bg-white p-4"><p className="text-xs text-gray-500">Cuentas activas</p><p className="mt-1 text-2xl font-bold">{activeAccounts}</p><p className="text-xs text-gray-500">De {accounts.length} cuentas registradas</p></div>
      <div className="rounded-xl border bg-white p-4"><p className="text-xs text-gray-500">Cuentas al día</p><p className="mt-1 text-2xl font-bold">{accountsOnTime}</p><p className="text-xs text-gray-500">{accounts.length - accountsOnTime} con pagos pendientes</p></div>
      <div className="rounded-xl border border-red-200 bg-red-50 p-4"><p className="text-xs font-medium text-red-700">Facturas vencidas</p><p className="mt-1 text-2xl font-bold text-red-900">{overdueAccounts}</p><p className="text-xs text-red-700">Cuentas con canjes suspendidos por el plazo configurado</p></div>
      <div className="rounded-xl border bg-white p-4"><p className="text-xs text-gray-500">Saldo de cuenta total</p><p className="mt-1 text-xl font-bold">{money(totalBalance)}</p><p className="text-xs text-gray-500">{statements.length} cuentas con estado cargado</p></div>
      <div className="rounded-xl border bg-white p-4"><p className="text-xs text-gray-500">Puntos otorgados a titulares</p><p className="mt-1 text-2xl font-bold">{formatNumber(totalPoints)}</p><p className="text-xs text-gray-500">Puntos acumulados por las compras</p></div>
      <div className="rounded-xl border bg-white p-4"><p className="text-xs text-gray-500">Puntos otorgados a pintores</p><p className="mt-1 text-2xl font-bold">{formatNumber(totalPainterPoints)}</p><p className="text-xs text-gray-500">Puntos acumulados por las compras</p></div>
      <div className="rounded-xl border bg-white p-4"><p className="text-xs text-gray-500">Puntos canjeados por titulares</p><p className="mt-1 text-2xl font-bold">{formatNumber(totalRedeemed)}</p><p className="text-xs text-gray-500">Puntos utilizados en canjes</p></div>
      <div className="rounded-xl border bg-white p-4 sm:col-span-2 xl:col-span-1"><p className="text-xs text-gray-500">Puntos canjeados por pintores</p><p className="mt-1 text-2xl font-bold">{formatNumber(totalPainterRedeemed)}</p><p className="text-xs text-gray-500">Puntos usados en premios generales</p></div>
    </div>

    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      <div className="flex items-start gap-2"><AlertCircle className="mt-0.5 h-5 w-5 shrink-0" /><div>
        <strong>Sobre los saldos</strong>
        <p className="mt-1">El importe positivo indica saldo pendiente y el negativo indica saldo a favor. El estado “Al día” se administra por separado. El bloqueo automático por vencimientos requiere saldo final deudor y documentos vencidos por el plazo configurado; el PDF no permite imputar recibos a cada factura.</p>
      </div></div>
    </div>

    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="font-semibold text-gray-900">Cuentas</h2><p className="text-xs text-gray-500">Abrí una cuenta para ver compras, puntos, canjes y movimientos.</p></div>
        <label className="relative w-full sm:max-w-xs"><Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" /><input className="input pl-9" value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar cliente, DNI o razón social…" /></label>
      </div>
      {loading ? <div className="rounded-xl border bg-white p-12 text-center text-gray-500"><Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin" /> Cargando cuentas…</div> : filteredAccounts.length === 0 ? <div className="rounded-xl border bg-white p-8 text-center text-sm text-gray-500">No hay cuentas que coincidan con la búsqueda.</div> : (
        <div className="grid gap-4 lg:grid-cols-2">
          {filteredAccounts.map(account => {
            const statement = latestByAccount.get(account.id);
            const balance = statement ? Number(statement.snapshot.closingBalance) : null;
            return <article key={account.id} className="rounded-xl border bg-white p-4 shadow-sm space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div><h3 className="font-semibold text-gray-900">{account.razonSocial || account.client.name}</h3><p className="text-sm text-gray-600">{account.client.name} · DNI {account.client.dni}</p><p className="text-xs text-gray-400">{account.client.branch?.name || 'Sucursal no informada'}{account.cuit ? ` · CUIT ${account.cuit}` : ''}</p></div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${account.active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'}`}>{account.active ? 'Activa' : 'Inactiva'}</span>
              </div>
              {account.overdueReview?.thresholdExceeded && <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800"><AlertCircle className="h-4 w-4 shrink-0" />Facturas vencidas · Canjes suspendidos ({account.overdueReview.thresholdDocuments.length} con {account.overdueReview.thresholdDays} días o más)</div>}
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-primary-50 p-3"><p className="text-xs text-primary-700">Puntos disponibles</p><p className="text-xl font-bold text-primary-900">{formatNumber(account.client.currentPoints)}</p><p className="text-xs text-primary-700">{formatNumber(account.client.totalPointsEarned)} ganados · {formatNumber(account.client.totalPointsRedeemed)} canjeados</p></div>
                <div className="rounded-lg bg-gray-50 p-3"><p className="text-xs text-gray-500">Saldo pendiente</p><p className="text-lg font-bold text-gray-900">{balance === null ? 'Sin estado' : money(balance)}</p><p className="text-xs text-gray-500">{balance === null ? 'Falta importar un estado' : balanceLabel(balance)}</p></div>
              </div>
              {account.painter && <div className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm"><div><p className="font-medium text-gray-800">Pintor designado: {account.painter.name}</p><p className="text-xs text-gray-500">DNI {account.painter.dni}</p></div><div className="text-right"><p className="font-semibold">{formatNumber(account.painter.currentPoints)} pts</p><p className="text-xs text-gray-500">Puntos disponibles del pintor</p></div></div>}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
                <span>Estado de pago: {account.alDia ? 'Al día' : 'No está al día'}</span>
                <span>{statement ? `Última actualización ${date(statement.reportDate)}` : 'Sin estado de cuenta confirmado'}</span>
              </div>
              <button onClick={() => void openDashboard(account.id)} disabled={detailLoading} className="btn-primary inline-flex w-full items-center justify-center gap-2">{detailLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wallet className="h-4 w-4" />} Ver resumen completo</button>
            </article>;
          })}
        </div>
      )}
    </section>

    {selected && (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 p-3 sm:p-6" role="dialog" aria-modal="true" aria-label="Dashboard de cuenta corriente">
        <section className="mx-auto my-4 w-full max-w-6xl rounded-2xl bg-gray-50 shadow-xl">
          <header className="sticky top-0 z-10 flex items-start justify-between gap-3 rounded-t-2xl border-b bg-white p-4 sm:p-6">
            <div><p className="text-xs font-semibold uppercase tracking-wide text-primary-700">Dashboard de cuenta corriente</p><h2 className="mt-1 text-xl font-bold text-gray-900">{selected.account.razonSocial || selected.account.client.name}</h2><p className="text-sm text-gray-500">{selected.account.client.name} · DNI {selected.account.client.dni}{selected.account.cuit ? ` · CUIT ${selected.account.cuit}` : ''}</p></div>
            <button onClick={() => setSelected(null)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100" aria-label="Cerrar"><X className="h-5 w-5" /></button>
          </header>
          <div className="space-y-5 p-4 sm:p-6">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Metric icon={<Wallet className="h-4 w-4" />} label="Saldo pendiente" value={selected.statement?.snapshot ? money(selected.statement.snapshot.closingBalance) : 'Sin estado'} helper={selected.statement?.snapshot ? balanceLabel(Number(selected.statement.snapshot.closingBalance)) : 'No hay estado confirmado'} />
              <Metric icon={<Award className="h-4 w-4" />} label="Puntos disponibles" value={formatNumber(selected.account.client.currentPoints)} helper={`${formatNumber(selected.account.client.totalPointsEarned)} ganados`} />
              <Metric icon={<Gift className="h-4 w-4" />} label="Puntos canjeados" value={formatNumber(selected.account.client.totalPointsRedeemed)} helper={`${selected.redemptions.length} canjes registrados en el historial`} />
              <Metric icon={<ShoppingBag className="h-4 w-4" />} label="Compras registradas" value={String(selected.purchases.length)} helper="Ventas cargadas por caja (hasta 100 recientes)" />
            </div>

            {selected.overdueReview?.thresholdExceeded && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
                <div className="flex items-center gap-2 font-semibold"><AlertCircle className="h-5 w-5" /> Facturas vencidas · Canjes suspendidos</div>
                <p className="mt-1">Se detectaron {selected.overdueReview.thresholdDocuments.length} documento(s) con {selected.overdueReview.thresholdDays} días de vencimiento o más y saldo final deudor.</p>
                <div className="mt-2 space-y-1 text-xs">
                  {selected.overdueReview.thresholdDocuments.slice(0, 5).map(document => <p key={document.id}>{document.documentType} {document.documentNumber || ''} · {document.daysOverdue} días de atraso</p>)}
                </div>
              </div>
            )}
            <div className="grid gap-4 lg:grid-cols-2">
              <section className="rounded-xl border bg-white p-4">
                <h3 className="font-semibold text-gray-900">Titular de la cuenta</h3>
                <p className="mt-1 text-sm text-gray-600">{selected.account.client.name} · DNI {selected.account.client.dni}</p>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-primary-50 p-2"><p className="text-lg font-bold text-primary-900">{formatNumber(selected.account.client.currentPoints)}</p><p className="text-[11px] text-primary-700">Disponibles</p></div>
                  <div className="rounded-lg bg-gray-50 p-2"><p className="text-lg font-bold">{formatNumber(selected.account.client.totalPointsEarned)}</p><p className="text-[11px] text-gray-500">Ganados</p></div>
                  <div className="rounded-lg bg-gray-50 p-2"><p className="text-lg font-bold">{formatNumber(selected.account.client.totalPointsRedeemed)}</p><p className="text-[11px] text-gray-500">Canjeados</p></div>
                </div>
              </section>
              <section className="rounded-xl border bg-white p-4">
                <h3 className="font-semibold text-gray-900">Pintor designado</h3>
                {selected.account.painter ? <>
                  <p className="mt-1 text-sm text-gray-600">{selected.account.painter.name} · DNI {selected.account.painter.dni}</p>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-purple-50 p-2"><p className="text-lg font-bold text-purple-900">{formatNumber(selected.account.painter.currentPoints)}</p><p className="text-[11px] text-purple-700">Disponibles</p></div>
                    <div className="rounded-lg bg-gray-50 p-2"><p className="text-lg font-bold">{formatNumber(selected.account.painter.totalPointsEarned)}</p><p className="text-[11px] text-gray-500">Ganados</p></div>
                    <div className="rounded-lg bg-gray-50 p-2"><p className="text-lg font-bold">{formatNumber(selected.account.painter.totalPointsRedeemed)}</p><p className="text-[11px] text-gray-500">Canjeados</p></div>
                  </div>
                  <p className="mt-2 text-xs text-gray-500">El pintor conserva los beneficios generales. Los beneficios exclusivos de la cuenta corresponden al titular.</p>
                </> : <p className="mt-2 text-sm text-gray-500">No hay un pintor designado.</p>}
              </section>
            </div>

            <section className="overflow-hidden rounded-xl border bg-white">
              <div className="border-b p-4"><h3 className="font-semibold">Compras registradas por caja</h3><p className="text-xs text-gray-500">Cada compra muestra los puntos acreditados al titular y al pintor designado.</p></div>
              {selected.purchases.length === 0 ? <p className="p-6 text-sm text-gray-500">Todavía no hay compras registradas para esta cuenta.</p> : <div className="divide-y">{selected.purchases.map(purchase => <details key={purchase.id} className="p-4">
                <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3">
                  <div><p className="font-medium text-gray-900">Comprobante {purchase.receiptNumber}</p><p className="text-xs text-gray-500">{date(purchase.createdAt)} · {purchase.branch || 'Sucursal no informada'} · Caja: {purchase.cashier}</p></div>
                  <div className="text-right"><p className="font-semibold">{money(purchase.total)}</p><p className={`text-xs ${purchase.status === 'COMPLETADA' ? 'text-green-700' : 'text-gray-500'}`}>{purchase.status === 'COMPLETADA' ? 'Completada' : purchase.status}</p></div>
                </summary>
                {purchase.status === 'COMPLETADA' ? (
                  <div className="mt-3 grid gap-2 sm:grid-cols-3">
                    <div className="rounded-lg bg-primary-50 p-2 text-sm"><p className="text-xs text-primary-700">Puntos del titular</p><p className="font-bold text-primary-900">+{formatNumber(purchase.clientPoints)}</p></div>
                    <div className="rounded-lg bg-purple-50 p-2 text-sm"><p className="text-xs text-purple-700">Puntos del pintor</p><p className="font-bold text-purple-900">+{formatNumber(purchase.painterPoints)}</p></div>
                    <div className="rounded-lg bg-gray-50 p-2 text-sm"><p className="text-xs text-gray-500">Puntos de la compra</p><p className="font-bold">+{formatNumber(purchase.pointsEarned)}</p></div>
                  </div>
                ) : <p className="mt-3 rounded-lg bg-gray-50 p-2 text-xs text-gray-500">Esta venta no figura como completada; sus puntos no se muestran como acreditados.</p>}
                {purchase.items.length > 0 && <div className="mt-3 space-y-1">{purchase.items.map((item,index) => <div key={index} className="flex justify-between gap-3 text-xs text-gray-600"><span>{item.quantity} × {item.name} <span className="text-gray-400">({item.code})</span></span><span>{money(item.lineTotal)}</span></div>)}</div>}
              </details>)}</div>}
            </section>

            <section className="overflow-hidden rounded-xl border bg-white">
              <div className="border-b p-4"><h3 className="font-semibold">Canjes del titular y del pintor</h3><p className="text-xs text-gray-500">Cada persona usa sus propios puntos y su catálogo de premios.</p></div>
              {selected.redemptions.length === 0 ? <p className="p-6 text-sm text-gray-500">Todavía no hay canjes registrados.</p> : <div className="divide-y">{selected.redemptions.map(redemption => <div key={redemption.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="font-medium text-gray-900">{redemption.prizeName}</p><p className="text-xs text-gray-500">{redemption.userName} · {redemption.userId === selected.account.client.id ? 'Titular' : 'Pintor'} · {redemption.category} · {date(redemption.createdAt)}</p></div><div className="text-right"><p className="font-semibold text-amber-700">-{formatNumber(redemption.pointsSpent)} pts</p><p className="text-xs text-gray-500">{redemption.status === 'PENDIENTE' ? 'Pendiente de entrega' : redemption.status}</p></div></div>)}</div>}
            </section>

            <section className="overflow-hidden rounded-xl border bg-white">
              <div className="border-b p-4"><h3 className="font-semibold">Movimientos de la cuenta</h3><p className="text-xs text-gray-500">{selected.statement ? `Último estado confirmado: ${date(selected.statement.reportDate)} · ${selected.statement.originalName}` : 'No hay un estado de cuenta confirmado.'}</p></div>
              {!selected.statement ? <p className="p-6 text-sm text-gray-500">Importá y confirmá un estado de cuenta para ver los movimientos financieros.</p> : <>
                {selected.statement.snapshot && <div className="grid gap-2 border-b p-4 sm:grid-cols-4">
                  <SmallMetric label="Saldo inicial" value={money(selected.statement.snapshot.openingBalance)} />
                  <SmallMetric label="Compras / cargos" value={money(selected.statement.snapshot.totalDebits)} />
                  <SmallMetric label="Pagos y notas a favor" value={money(selected.statement.snapshot.totalCredits)} />
                  <SmallMetric label={balanceLabel(Number(selected.statement.snapshot.closingBalance))} value={money(selected.statement.snapshot.closingBalance)} />
                </div>}
                {selected.statement.movements.length === 0 ? <p className="p-4 text-sm text-gray-500">El estado no contiene movimientos detallados.</p> : <div className="max-h-80 overflow-auto"><table className="min-w-full text-xs"><thead className="sticky top-0 bg-gray-50 text-left text-gray-500"><tr>{['Fecha','Documento','Vencimiento','Compra o cargo','Pago o nota a favor','Saldo'].map(label => <th key={label} className="p-3">{label}</th>)}</tr></thead><tbody className="divide-y">{selected.statement.movements.map(movement => <tr key={movement.id}><td className="p-3">{date(movement.movementDate)}</td><td className="p-3">{movement.documentType} {movement.documentNumber || ''}</td><td className="p-3">{date(movement.dueDate)}</td><td className="p-3">{money(movement.debit)}</td><td className="p-3">{money(movement.credit)}</td><td className="p-3 font-medium">{money(movement.balance)}</td></tr>)}</tbody></table></div>}
              </>}
              <p className="border-t bg-amber-50 p-3 text-xs text-amber-800">El estado de pago (al día o pendiente) se actualiza desde la edición de la cuenta. El saldo del resumen corresponde al último estado de cuenta cargado.</p>
            </section>
          </div>
        </section>
      </div>
    )}
  </div>;
}

function Metric({ icon, label, value, helper }: { icon: React.ReactNode; label: string; value: string; helper: string }) {
  return <div className="rounded-xl border bg-white p-4"><div className="flex items-center gap-2 text-xs text-gray-500">{icon}{label}</div><p className="mt-2 text-xl font-bold text-gray-900">{value}</p><p className="mt-1 text-xs text-gray-500">{helper}</p></div>;
}
function SmallMetric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg bg-gray-50 p-3"><p className="text-xs text-gray-500">{label}</p><p className="mt-1 font-semibold text-gray-900">{value}</p></div>;
}
