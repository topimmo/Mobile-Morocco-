import { useCallback, useEffect, useState } from 'react';
import { Plus, Store, MapPin, Phone, RefreshCw } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getUserRepairShops, updateRepairShop, type RepairShopWithRelations } from '@/lib/supabase/repairShops';
import { CreateRepairShopForm } from '@/components/CreateRepairShopForm';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/components/ui/use-toast';

interface Props {
  language: 'ar' | 'fr';
}

export function RepairShopManagement({ language }: Props) {
  const { user } = useAuth();
  const isArabic = language === 'ar';
  const [shops, setShops] = useState<RepairShopWithRelations[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadShops = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    const { data, error } = await getUserRepairShops(user.id);
    if (!error) setShops(data || []);
    setLoading(false);
  }, [user?.id]);

  useEffect(() => {
    void loadShops();
  }, [loadShops]);

  const toggleVisibility = async (shop: RepairShopWithRelations) => {
    const nextStatus = shop.status === 'hidden' ? 'pending' : 'hidden';
    setUpdatingId(shop.id);
    const result = await updateRepairShop(shop.id, { status: nextStatus });
    setUpdatingId(null);
    if (result.error || !result.data) {
      console.error('Repair shop status update failed:', result.error);
      toast({ title: isArabic ? 'تعذر تحديث حالة المحل' : 'Impossible de modifier le statut de l’atelier', variant: 'destructive' });
      return;
    }
    toast({ title: nextStatus === 'hidden' ? (isArabic ? 'تم إخفاء المحل' : 'Atelier masqué') : (isArabic ? 'أُرسل المحل للمراجعة' : 'Atelier renvoyé pour validation') });
    await loadShops();
  };

  const statusLabel = (status: string) => {
    if (isArabic) {
      return status === 'approved' ? 'منشور' : status === 'rejected' ? 'مرفوض' : status === 'hidden' ? 'مخفي' : 'قيد المراجعة';
    }
    return status === 'approved' ? 'Publié' : status === 'rejected' ? 'Refusé' : status === 'hidden' ? 'Masqué' : 'En attente';
  };

  if (showForm) {
    return (
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className={`text-xl font-semibold ${isArabic ? 'font-tajawal' : ''}`}>{isArabic ? 'إضافة محل إصلاح' : 'Ajouter un atelier'}</h2>
          <Button variant="outline" onClick={() => setShowForm(false)}>{isArabic ? 'رجوع' : 'Retour'}</Button>
        </div>
        <CreateRepairShopForm onCancel={() => setShowForm(false)} onSuccess={() => { setShowForm(false); void loadShops(); }} />
      </section>
    );
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className={`text-xl font-semibold ${isArabic ? 'font-tajawal' : ''}`}>{isArabic ? 'محلات الإصلاح الخاصة بي' : 'Mes ateliers de réparation'}</h2>
          <p className={`text-sm text-muted-foreground mt-1 ${isArabic ? 'font-tajawal' : ''}`}>{isArabic ? 'أدر بيانات محلات الإصلاح وحالة مراجعتها.' : 'Gérez vos ateliers et suivez leur statut de validation.'}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => void loadShops()} disabled={loading} aria-label={isArabic ? 'تحديث' : 'Actualiser'}><RefreshCw className="h-4 w-4" /></Button>
          <Button onClick={() => setShowForm(true)}><Plus className="h-4 w-4 mr-2" />{isArabic ? 'إضافة محل' : 'Ajouter un atelier'}</Button>
        </div>
      </div>

      {loading ? (
        <div className="glass-card rounded-xl p-8 text-center text-muted-foreground">{isArabic ? 'جارٍ تحميل محلاتك...' : 'Chargement de vos ateliers...'}</div>
      ) : shops.length === 0 ? (
        <div className="glass-card rounded-xl p-10 text-center">
          <Store className="h-10 w-10 mx-auto mb-3 text-muted-foreground" />
          <h3 className={`font-semibold mb-2 ${isArabic ? 'font-tajawal' : ''}`}>{isArabic ? 'لم تضف أي محل إصلاح بعد' : 'Aucun atelier pour le moment'}</h3>
          <p className="text-sm text-muted-foreground mb-4">{isArabic ? 'أضف محلك ليظهر للعملاء بعد المراجعة.' : 'Ajoutez votre atelier. Il sera visible après validation.'}</p>
          <Button onClick={() => setShowForm(true)}><Plus className="h-4 w-4 mr-2" />{isArabic ? 'إضافة أول محل' : 'Ajouter mon premier atelier'}</Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {shops.map((shop) => (
            <article key={shop.id} className="glass-card rounded-xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <h3 className={`font-semibold ${isArabic ? 'font-tajawal' : ''}`}>{isArabic ? shop.name_ar : shop.name_fr}</h3>
                <Badge variant={shop.status === 'approved' ? 'default' : 'secondary'}>{statusLabel(shop.status)}</Badge>
              </div>
              {(shop.address_ar || shop.address_fr) && <p className="text-sm text-muted-foreground flex items-center gap-2"><MapPin className="h-4 w-4" />{isArabic ? shop.address_ar : shop.address_fr}</p>}
              {shop.phone && <p className="text-sm text-muted-foreground flex items-center gap-2"><Phone className="h-4 w-4" />{shop.phone}</p>}
              {shop.specialties?.length ? <p className="text-xs text-muted-foreground">{shop.specialties.join(' · ')}</p> : null}
              <Button size="sm" variant="outline" disabled={updatingId === shop.id} onClick={() => void toggleVisibility(shop)}>{updatingId === shop.id ? (isArabic ? 'جارٍ التحديث...' : 'Mise à jour...') : shop.status === 'hidden' ? (isArabic ? 'إعادة للمراجعة' : 'Remettre en ligne') : (isArabic ? 'إخفاء المحل' : 'Masquer l’atelier')}</Button>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
