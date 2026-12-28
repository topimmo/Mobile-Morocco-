import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, ShieldCheck, ShieldOff, UserRound, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/use-toast';

type UserRow = {
  id: string;
  email: string | null;
  full_name: string | null;
  role: string;
  user_type: string | null;
  is_active: boolean;
  is_verified: boolean;
  is_admin: boolean;
  created_at: string;
};

interface Props { language?: 'ar' | 'fr' }

export function AdminUsersManagement({ language = 'fr' }: Props) {
  const ar = language === 'ar';
  const [users, setUsers] = useState<UserRow[]>([]);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(0);
  const [totalUsers, setTotalUsers] = useState(0);
  const [loading, setLoading] = useState(true);
  const pageSize = 50;
  const [savingId, setSavingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const loadRequestRef = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++loadRequestRef.current;
    setLoading(true);
    try {
      const term = debouncedSearch.trim().replace(/[,%_()\\\\]/g, ' ').replace(/\\s+/g, ' ');
      let query = supabase.from('profiles')
        .select('id,email,full_name,role,user_type,is_active,is_verified,is_admin,created_at', { count: 'exact' });
      if (term) {
        const pattern = `%${term}%`;
        query = query.or(`email.ilike.${pattern},full_name.ilike.${pattern},user_type.ilike.${pattern},role.ilike.${pattern}`);
      }
      const { data, error, count } = await query
        .order('created_at', { ascending: false })
        .range(page * pageSize, page * pageSize + pageSize - 1);
      if (requestId !== loadRequestRef.current) return;
      if (error) {
        console.error('Admin users load failed:', error);
        toast({ title: ar ? 'تعذر تحميل الحسابات' : 'Impossible de charger les comptes', variant: 'destructive' });
        setUsers([]);
        setTotalUsers(0);
      } else {
        setUsers((data || []) as UserRow[]);
        setTotalUsers(count ?? 0);
      }
    } catch (error) {
      if (requestId !== loadRequestRef.current) return;
      console.error('Admin users load failed:', error);
      toast({ title: ar ? 'تعذر تحميل الحسابات' : 'Impossible de charger les comptes', variant: 'destructive' });
      setUsers([]);
      setTotalUsers(0);
    } finally {
      if (requestId === loadRequestRef.current) setLoading(false);
    }
  }, [ar, page, pageSize, debouncedSearch]);

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearch(search), 300);
    return () => window.clearTimeout(timeout);
  }, [search]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => () => { loadRequestRef.current += 1; }, []);

  const updateUser = async (id: string, patch: Partial<Pick<UserRow, 'is_active' | 'is_verified'>>) => {
    setSavingId(id);
    const { data, error } = await supabase.from('profiles').update(patch).eq('id', id).select('id').maybeSingle();
    setSavingId(null);
    if (error || !data) {
      console.error('Admin user update failed:', error || 'No row updated');
      toast({ title: ar ? 'تعذر تحديث الحساب' : 'Impossible de mettre à jour le compte', variant: 'destructive' });
      return;
    }
    setUsers(current => current.map(user => user.id === id ? { ...user, ...patch } : user));
    toast({ title: ar ? 'تم تحديث الحساب' : 'Compte mis à jour' });
  };

  const deleteUser = async (user: UserRow) => {
    if (user.role === 'admin' || user.is_admin || user.email?.toLowerCase() === 'boukharsmohamed.3d@gmail.com') return;
    const label = user.email || user.full_name || user.id;
    const confirmed = window.confirm(ar
      ? 'هل أنت متأكد من حذف حساب ' + label + ' نهائياً؟ سيتم حذف بياناته وملفاته المرتبطة. لا يمكن التراجع عن هذا الإجراء.'
      : 'Supprimer définitivement le compte ' + label + ' et ses données/fichiers associés ? Cette action est irréversible.');
    if (!confirmed) return;
    setDeletingId(user.id);
    const { data, error } = await supabase.functions.invoke('admin-delete-user', { body: { userId: user.id } });
    setDeletingId(null);
    if (error || !data?.success) {
      console.error('Admin user deletion failed:', error || data);
      toast({ title: ar ? 'تعذر حذف الحساب' : 'Impossible de supprimer le compte', description: data?.error || error?.message, variant: 'destructive' });
      return;
    }
    setUsers(current => current.filter(item => item.id !== user.id));
    setTotalUsers(current => Math.max(0, current - 1));
    if (users.length === 1 && page > 0) setPage(current => Math.max(0, current - 1));
    toast({ title: ar ? 'تم حذف الحساب نهائياً' : 'Compte supprimé définitivement' });
  };

  const typeLabel = (type: string | null) => {
    const labels: Record<string, { ar: string; fr: string }> = {
      visitor: { ar: 'زائر', fr: 'Visiteur' },
      seller: { ar: 'بائع', fr: 'Vendeur' },
      repair_shop: { ar: 'ورشة إصلاح', fr: 'Atelier' },
      technician: { ar: 'تقني', fr: 'Technicien' },
      advertiser: { ar: 'معلن', fr: 'Annonceur' },
    };
    return type && labels[type] ? labels[type][ar ? 'ar' : 'fr'] : type || (ar ? 'غير محدد' : 'Non défini');
  };

  const filtered = users;

  return (
    <section className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div><h2 className="text-lg font-semibold">{ar ? 'إدارة الحسابات' : 'Gestion des comptes'}</h2><p className="text-sm text-muted-foreground">{ar ? 'راجع الحسابات وحالة التفعيل والتوثيق. لا يمكن تغيير صلاحيات الإدارة من هذه الشاشة.' : 'Consultez les comptes et gérez leur activation et vérification. Les privilèges administrateur ne sont pas modifiables ici.'}</p></div>
        <div className="flex gap-2"><Input className="w-full sm:w-64" value={search} onChange={event => { setSearch(event.target.value); setPage(0); }} placeholder={ar ? 'بحث بالاسم أو البريد...' : 'Rechercher un nom ou email...'} /><Button variant="outline" size="icon" onClick={() => void load()} disabled={loading} aria-label={ar ? 'تحديث' : 'Actualiser'}><RefreshCw className="h-4 w-4" /></Button></div>
      </div>
      {loading ? <p className="py-10 text-center text-muted-foreground">{ar ? 'جارٍ تحميل الحسابات...' : 'Chargement des comptes...'}</p>
      : filtered.length === 0 ? <div className="glass-card rounded-xl p-8 text-center"><UserRound className="h-8 w-8 mx-auto mb-2 text-muted-foreground" /><p className="text-sm text-muted-foreground">{ar ? 'لا توجد حسابات مطابقة.' : 'Aucun compte correspondant.'}</p></div>
      : <div className="space-y-3">{filtered.map(user => <article key={user.id} className="glass-card rounded-xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="min-w-0 flex-1"><p className="font-semibold break-words">{user.full_name || (ar ? 'بدون اسم' : 'Sans nom')}</p><p className="text-sm text-muted-foreground break-all">{user.email || '—'}</p><p className="mt-1 text-xs text-muted-foreground">{user.is_admin || user.role === 'admin' ? (ar ? 'مدير النظام' : 'Administrateur') : typeLabel(user.user_type)} · {new Date(user.created_at).toLocaleDateString(ar ? 'ar-MA' : 'fr-MA')}</p></div>
          <div className="flex flex-wrap gap-2"><Badge variant={user.is_active ? 'default' : 'destructive'}>{user.is_active ? (ar ? 'نشط' : 'Actif') : (ar ? 'موقوف' : 'Suspendu')}</Badge><Badge variant={user.is_verified ? 'secondary' : 'outline'}>{user.is_verified ? (ar ? 'موثق' : 'Vérifié') : (ar ? 'غير موثق' : 'Non vérifié')}</Badge></div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant={user.is_active ? 'destructive' : 'default'} disabled={savingId === user.id || user.role === 'admin' || user.is_admin} onClick={() => void updateUser(user.id, { is_active: !user.is_active })}>{user.is_active ? (ar ? 'إيقاف الحساب' : 'Suspendre') : (ar ? 'إعادة التفعيل' : 'Réactiver')}</Button>
          <Button type="button" size="sm" variant="outline" disabled={savingId === user.id} onClick={() => void updateUser(user.id, { is_verified: !user.is_verified })}>{user.is_verified ? <ShieldOff className="h-4 w-4 mr-1" /> : <ShieldCheck className="h-4 w-4 mr-1" />}{user.is_verified ? (ar ? 'إلغاء التوثيق' : 'Retirer la vérification') : (ar ? 'توثيق الحساب' : 'Vérifier le compte')}</Button>
          <Button type="button" size="sm" variant="destructive" disabled={deletingId === user.id || user.role === 'admin' || user.is_admin || user.email?.toLowerCase() === 'boukharsmohamed.3d@gmail.com'} onClick={() => void deleteUser(user)}><Trash2 className="h-4 w-4 mr-1" />{deletingId === user.id ? (ar ? 'جارٍ الحذف...' : 'Suppression...') : (ar ? 'حذف الحساب' : 'Supprimer le compte')}</Button>
        </div>
      </article>)}</div>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <p className="text-xs text-muted-foreground">
          {ar
            ? `عرض ${totalUsers === 0 ? 0 : page * pageSize + 1}–${Math.min((page + 1) * pageSize, totalUsers)} من أصل ${totalUsers} حساب. البحث يشمل جميع الحسابات.`
            : `Affichage de ${totalUsers === 0 ? 0 : page * pageSize + 1}–${Math.min((page + 1) * pageSize, totalUsers)} sur ${totalUsers} comptes. La recherche couvre tous les comptes.`}
        </p>
        <div className="flex items-center gap-2">
          <Button type="button" size="sm" variant="outline" disabled={loading || page === 0} onClick={() => setPage(current => Math.max(0, current - 1))}>
            {ar ? 'السابق' : 'Précédent'}
          </Button>
          <span className="min-w-16 text-center text-xs text-muted-foreground">{page + 1} / {Math.max(1, Math.ceil(totalUsers / pageSize))}</span>
          <Button type="button" size="sm" variant="outline" disabled={loading || (page + 1) * pageSize >= totalUsers} onClick={() => setPage(current => current + 1)}>
            {ar ? 'التالي' : 'Suivant'}
          </Button>
        </div>
      </div>
    </section>
  );
}
