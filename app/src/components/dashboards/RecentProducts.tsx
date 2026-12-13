import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Package, Trash2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getStoreByUserId, updateItem, deleteItem } from '@/lib/supabase/stores';
import { supabase } from '@/lib/supabase/client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/use-toast';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

interface RecentProductsProps { language: 'ar' | 'fr'; refreshKey?: number }
type ProductRow = {
  id: string; title_ar: string | null; title_fr: string | null; price: number | null;
  price_text: string | null; currency: string | null; status: string | null;
  view_count: number | null; expires_at: string | null; renewal_count: number | null;
  stock_quantity: number | null; low_stock_threshold: number; sku: string | null; images?: { image_url: string }[] | null;
};

export function RecentProducts({ language, refreshKey = 0 }: RecentProductsProps) {
  const { user } = useAuth();
  const ar = language === 'ar';
  const [items, setItems] = useState<ProductRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasStore, setHasStore] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [inventoryEnabled, setInventoryEnabled] = useState(false);\n  const [analyticsEnabled, setAnalyticsEnabled] = useState(false);
  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({});
  const [savingStockId, setSavingStockId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user?.id) { setItems([]); setLoading(false); return; }
    setLoading(true);
    try {
      const store = await getStoreByUserId(user.id);
      if (!store) { setHasStore(false); setItems([]); return; }
      setHasStore(true);
      const db = supabase as any;
      const now = new Date().toISOString();
      const { data: activeSubscription } = await db.from('subscriptions').select('plan_id').eq('user_id', user.id).eq('status', 'active').or(`end_date.is.null,end_date.gt.${now}`).order('start_date', { ascending: false }).limit(1).maybeSingle();
      const legacyPlan = user.profile?.subscription_type;
      const planId = activeSubscription?.plan_id || (['free','starter','pro','business'].includes(legacyPlan) ? legacyPlan : 'free');
      const { data: plan } = await db.from('subscription_plans').select('inventory_enabled,analytics_enabled').eq('id', planId).maybeSingle();
      setInventoryEnabled(plan?.inventory_enabled === true);\n      setAnalyticsEnabled(plan?.analytics_enabled === true);
      const { data, error } = await db.from('items')
        .select('id,title_ar,title_fr,price,price_text,currency,status,view_count,expires_at,renewal_count,stock_quantity,low_stock_threshold,sku,images:item_images(image_url)')
        .eq('store_id', store.id)
        .order('created_at', { ascending: false })
        .limit(20);
      if (error) throw error;
      setItems((data || []) as ProductRow[]);
    } catch (error) {
      console.error('Unable to load seller products:', error);
      setItems([]);
    } finally { setLoading(false); }
  }, [user?.id]);

  useEffect(() => { void load(); }, [load, refreshKey]);

  const toggleVisibility = async (item: ProductRow) => {
    const nextStatus = item.status === 'hidden' || item.status === 'expired' ? 'pending' : 'hidden';
    setUpdatingId(item.id);
    const updated = await updateItem(item.id, { status: nextStatus });
    setUpdatingId(null);
    if (!updated) {
      toast({ title: ar ? 'تعذر تحديث حالة المنتج' : 'Impossible de modifier le statut du produit', variant: 'destructive' });
      return;
    }
    toast({ title: nextStatus === 'hidden' ? (ar ? 'تم إخفاء المنتج' : 'Produit masqué') : (ar ? 'تم إرسال المنتج لإعادة النشر بعد المراجعة' : 'Produit soumis pour une nouvelle validation') });
    await load();
  };

  const removeProduct = async (item: ProductRow) => {
    const title = (ar ? item.title_ar : item.title_fr) || item.title_ar || item.title_fr || (ar ? 'هذا المنتج' : 'ce produit');
    const confirmed = window.confirm(ar
      ? `هل تريد حذف «${title}» نهائياً؟ لا يمكن التراجع عن هذا الإجراء.`
      : `Supprimer définitivement «${title} » ? Cette action est irréversible.`);
    if (!confirmed) return;

    setDeletingId(item.id);
    const deleted = await deleteItem(item.id);
    setDeletingId(null);
    if (!deleted) {
      toast({ title: ar ? 'تعذر حذف المنتج. تحقق من صلاحيات الحساب ثم أعد المحاولة.' : 'Suppression impossible. Vérifiez les autorisations du compte.', variant: 'destructive' });
      return;
    }
    setItems(current => current.filter(product => product.id !== item.id));
    toast({ title: ar ? 'تم حذف المنتج' : 'Produit supprimé' });
  };

  const saveStock = async (item: ProductRow) => {
    const raw = stockDrafts[item.id] ?? String(item.stock_quantity ?? 0);
    const quantity = Number(raw);
    if (!Number.isInteger(quantity) || quantity < 0) {
      toast({ title: ar ? 'أدخل كمية صحيحة غير سالبة.' : 'Saisissez une quantité entière positive ou nulle.', variant: 'destructive' });
      return;
    }
    setSavingStockId(item.id);
    const { error } = await (supabase as any).from('items').update({ stock_quantity: quantity }).eq('id', item.id);
    setSavingStockId(null);
    if (error) {
      toast({ title: ar ? 'تعذر تحديث المخزون. تحقق من باقتك وصلاحياتك.' : 'Stock non modifié. Vérifiez votre formule et vos droits.', variant: 'destructive' });
      return;
    }
    setItems(current => current.map(row => row.id === item.id ? { ...row, stock_quantity: quantity } : row));
    toast({ title: ar ? 'تم تحديث المخزون.' : 'Stock mis à jour.' });
  };

  const statusLabel = (status: string | null) => {
    if (status === 'approved') return ar ? 'مقبول' : 'Approuvé';
    if (status === 'rejected') return ar ? 'مرفوض' : 'Refusé';
    if (status === 'hidden') return ar ? 'مخفي' : 'Masqué';
    if (status === 'expired') return ar ? 'منتهي الصلاحية' : 'Expiré';
    return ar ? 'قيد المراجعة' : 'En attente';
  };

  return (
    <section className="glass-card rounded-xl p-5 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className={`text-lg font-semibold ${ar ? 'font-tajawal' : ''}`}>{ar ? 'منتجات متجري' : 'Produits de mon magasin'}</h2>
          <p className="text-sm text-muted-foreground">{ar ? 'المنتجات المسجلة فعلياً في حسابك.' : 'Articles réellement enregistrés dans votre compte.'}</p>
        </div>
        <Button variant="outline" size="icon" onClick={() => void load()} disabled={loading} aria-label={ar ? 'تحديث' : 'Actualiser'}><RefreshCw className="h-4 w-4" /></Button>
      </div>
      {loading ? <p className="py-8 text-center text-muted-foreground">{ar ? 'جارٍ تحميل المنتجات...' : 'Chargement des produits...'}</p>
      : !hasStore ? <div className="py-8 text-center text-muted-foreground"><Package className="h-9 w-9 mx-auto mb-2" /><p>{ar ? 'أنشئ ملف متجرك أولاً من قسم ملف المتجر.' : 'Créez d’abord votre profil magasin dans la section correspondante.'}</p></div>
      : items.length === 0 ? <div className="py-8 text-center text-muted-foreground"><Package className="h-9 w-9 mx-auto mb-2" /><p>{ar ? 'لا توجد منتجات مسجلة في متجرك حالياً.' : 'Aucun produit enregistré dans votre magasin pour le moment.'}</p></div>
      : <div className="overflow-x-auto"><Table>
          <TableHeader><TableRow>
            <TableHead>{ar ? 'المنتج' : 'Produit'}</TableHead><TableHead>{ar ? 'السعر' : 'Prix'}</TableHead>
            <TableHead>{ar ? 'الحالة' : 'Statut'}</TableHead>{analyticsEnabled && <TableHead>{ar ? 'المشاهدات' : 'Vues'}</TableHead>}{inventoryEnabled && <TableHead>{ar ? 'المخزون' : 'Stock'}</TableHead>}<TableHead>{ar ? 'الإجراء' : 'Action'}</TableHead>
          </TableRow></TableHeader>
          <TableBody>{items.map(item => (
            <TableRow key={item.id}>
              <TableCell><div className="flex items-center gap-3 min-w-[190px]">
                {item.images?.[0]?.image_url ? <img src={item.images[0].image_url} alt="" className="w-11 h-11 rounded-md object-cover" /> : <div className="w-11 h-11 rounded-md bg-muted flex items-center justify-center"><Package className="h-5 w-5 text-muted-foreground" /></div>}
                <span className={ar ? 'font-tajawal' : ''}>{(ar ? item.title_ar : item.title_fr) || item.title_ar || item.title_fr || (ar ? 'منتج بدون اسم' : 'Article sans titre')}</span>
              </div></TableCell>
              <TableCell className="whitespace-nowrap">{item.price_text || (item.price != null ? `${item.price.toLocaleString()} ${item.currency || 'MAD'}` : '—')}</TableCell>
              <TableCell><div className="space-y-1"><Badge variant={item.status === 'approved' ? 'default' : item.status === 'expired' ? 'destructive' : 'secondary'}>{statusLabel(item.status)}</Badge>{item.status === 'approved' && item.expires_at && <p className="text-xs text-muted-foreground">{ar ? 'ينتهي: ' : 'Expire : '}{new Date(item.expires_at).toLocaleDateString(ar ? 'ar-MA' : 'fr-FR')}</p>}</div></TableCell>
              {analyticsEnabled && <TableCell>{(item.view_count || 0).toLocaleString()}</TableCell>}
              {inventoryEnabled && <TableCell><div className="flex items-center gap-2 min-w-[150px]"><input type="number" min="0" step="1" aria-label={ar ? 'كمية المخزون' : 'Quantité en stock'} className="w-20 rounded-md border bg-background px-2 py-1 text-sm" value={stockDrafts[item.id] ?? String(item.stock_quantity ?? 0)} onChange={event => setStockDrafts(current => ({ ...current, [item.id]: event.target.value }))} /><Button size="sm" variant="outline" disabled={savingStockId === item.id} onClick={() => void saveStock(item)}>{savingStockId === item.id ? (ar ? 'حفظ...' : 'Enregistrement...') : (ar ? 'حفظ' : 'Enregistrer')}</Button>{item.stock_quantity != null && item.stock_quantity <= item.low_stock_threshold && <Badge variant="destructive">{ar ? 'مخزون منخفض' : 'Stock bas'}</Badge>}</div></TableCell>}
              <TableCell><div className="flex items-center gap-2 min-w-max"><Button size="sm" variant="outline" disabled={updatingId === item.id || deletingId === item.id} onClick={() => void toggleVisibility(item)}>{updatingId === item.id ? (ar ? 'جارٍ التحديث...' : 'Mise à jour...') : item.status === 'expired' ? (ar ? 'إعادة النشر' : 'Renouveler') : item.status === 'hidden' ? (ar ? 'إعادة للمراجعة' : 'Remettre en ligne') : (ar ? 'إخفاء' : 'Masquer')}</Button><Button size="sm" variant="destructive" disabled={updatingId === item.id || deletingId === item.id} onClick={() => void removeProduct(item)} aria-label={ar ? 'حذف المنتج' : 'Supprimer le produit'}>{deletingId === item.id ? (ar ? 'جارٍ الحذف...' : 'Suppression...') : <><Trash2 className="h-4 w-4 me-1" />{ar ? 'حذف' : 'Supprimer'}</>}</Button></div></TableCell>
            </TableRow>
          ))}</TableBody>
        </Table></div>}
    </section>
  );
}
