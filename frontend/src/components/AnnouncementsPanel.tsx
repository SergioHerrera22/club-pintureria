import { useCallback, useEffect, useState } from 'react';
import api from '../lib/api';
import { useToast } from './Toast';
import { Megaphone, Plus, RefreshCw, Trash2, Eye, EyeOff, Image as ImageIcon } from 'lucide-react';

type Audience = 'TODOS' | 'CUENTAS_CORRIENTES' | 'CLIENTES_Y_PINTORES';
interface Announcement {
  id: string;
  title: string;
  message: string;
  imageUrl: string | null;
  audience: Audience;
  isActive: boolean;
  publishedAt: string;
}
const audienceLabels: Record<Audience, string> = {
  TODOS: 'Todos los usuarios',
  CUENTAS_CORRIENTES: 'Titulares de cuentas corrientes',
  CLIENTES_Y_PINTORES: 'Clientes y pintores',
};

export default function AnnouncementsPanel({ manage = false }: { manage?: boolean }) {
  const { toast } = useToast();
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [audience, setAudience] = useState<Audience>('TODOS');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get('/announcements', { params: manage ? { manage: true } : undefined });
      setItems(response.data.announcements || []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [manage]);

  useEffect(() => { load(); }, [load]);

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    if (title.trim().length < 3 || message.trim().length < 3) {
      toast('error', 'Completá un título y un mensaje');
      return;
    }
    setSaving(true);
    try {
      await api.post('/announcements', { title: title.trim(), message: message.trim(), imageUrl: imageUrl.trim() || undefined, audience });
      setTitle('');
      setMessage('');
      setImageUrl('');
      setAudience('TODOS');
      setShowForm(false);
      toast('success', 'Anuncio publicado');
      await load();
    } catch (error: any) {
      toast('error', error.response?.data?.error || 'No se pudo publicar el anuncio');
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (item: Announcement) => {
    try {
      await api.patch('/announcements/' + item.id, { isActive: !item.isActive });
      toast('success', item.isActive ? 'Anuncio ocultado' : 'Anuncio publicado');
      await load();
    } catch {
      toast('error', 'No se pudo actualizar el anuncio');
    }
  };

  const remove = async (item: Announcement) => {
    if (!window.confirm('¿Eliminar este anuncio definitivamente?')) return;
    try {
      await api.delete('/announcements/' + item.id);
      toast('success', 'Anuncio eliminado');
      await load();
    } catch {
      toast('error', 'No se pudo eliminar el anuncio');
    }
  };

  if (!manage && !loading && items.length === 0) return null;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Megaphone className="h-5 w-5 text-primary-600" />
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Anuncios y novedades</h2>
            <p className="text-xs text-gray-500">Novedades y comunicaciones de Robles Club</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="btn-secondary flex items-center gap-2 text-sm" title="Actualizar">
            <RefreshCw className="h-4 w-4" />
          </button>
          {manage && (
            <button onClick={() => setShowForm(v => !v)} className="btn-primary flex items-center gap-2 text-sm">
              <Plus className="h-4 w-4" /> Crear anuncio
            </button>
          )}
        </div>
      </div>

      {manage && showForm && (
        <form onSubmit={create} className="rounded-xl border border-primary-100 bg-white p-4 shadow-sm space-y-3">
          <div>
            <label className="label">Título del anuncio *</label>
            <input value={title} onChange={e => setTitle(e.target.value)} className="input" maxLength={120} placeholder="Ej. Nuevos beneficios para cuentas corrientes" required />
          </div>
          <div>
            <label className="label">Texto del anuncio *</label>
            <textarea value={message} onChange={e => setMessage(e.target.value)} className="input" rows={3} maxLength={2000} placeholder="Contá la novedad de forma clara…" required />
          </div>
          <div>
            <label className="label">Imagen del flyer (URL)</label>
            <input value={imageUrl} onChange={e => setImageUrl(e.target.value)} className="input" type="url" placeholder="https://…/flyer.jpg" />
            <p className="mt-1 text-xs text-gray-500">Pegá el enlace público de la imagen del flyer.</p>
          </div>
          <div>
            <label className="label">¿A quién se muestra?</label>
            <select value={audience} onChange={e => setAudience(e.target.value as Audience)} className="input">
              <option value="TODOS">Todos los usuarios</option>
              <option value="CUENTAS_CORRIENTES">Titulares de cuentas corrientes</option>
              <option value="CLIENTES_Y_PINTORES">Clientes y pintores</option>
            </select>
          </div>
          {imageUrl.trim() && (
            <div className="overflow-hidden rounded-lg border border-gray-200">
              <img src={imageUrl} alt="Vista previa del flyer" className="max-h-64 w-full object-contain bg-gray-50" />
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">Cancelar</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Publicando…' : 'Publicar anuncio'}</button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-gray-200 bg-white py-8 text-gray-400"><RefreshCw className="h-5 w-5 animate-spin" /></div>
      ) : items.length === 0 ? (
        manage ? <div className="rounded-xl border border-dashed border-gray-300 bg-white p-8 text-center text-sm text-gray-500"><ImageIcon className="mx-auto mb-2 h-8 w-8 text-gray-300" />Todavía no hay anuncios publicados.</div> : null
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map(item => (
            <article key={item.id} className={`overflow-hidden rounded-xl border bg-white shadow-sm ${item.isActive ? 'border-gray-200' : 'border-gray-200 opacity-60'}`}>
              {item.imageUrl ? <img src={item.imageUrl} alt={item.title} className="max-h-80 w-full object-contain bg-gray-50" /> : (
                <div className="flex h-24 items-center justify-center bg-gradient-to-r from-primary-700 to-primary-500 text-white"><Megaphone className="h-10 w-10 opacity-80" /></div>
              )}
              <div className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-gray-900">{item.title}</h3>
                  {manage && <span className={`rounded-full px-2 py-1 text-xs ${item.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'}`}>{item.isActive ? 'Publicado' : 'Oculto'}</span>}
                </div>
                <p className="whitespace-pre-wrap text-sm text-gray-700">{item.message}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-2">
                  <span className="text-xs text-gray-500">{audienceLabels[item.audience]} · {new Date(item.publishedAt).toLocaleDateString('es-AR')}</span>
                  {manage && (
                    <div className="flex gap-2">
                      <button onClick={() => toggle(item)} className="text-xs font-medium text-primary-700 hover:underline">{item.isActive ? <><EyeOff className="mr-1 inline h-3.5 w-3.5" />Ocultar</> : <><Eye className="mr-1 inline h-3.5 w-3.5" />Publicar</>}</button>
                      <button onClick={() => remove(item)} className="text-xs font-medium text-red-600 hover:underline"><Trash2 className="mr-1 inline h-3.5 w-3.5" />Eliminar</button>
                    </div>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
