import { useCallback, useEffect, useState } from 'react';
import { Plus, Store, MapPin, Phone, RefreshCw, Upload, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase/client';
import { getUserRepairShops, updateRepairShop, type RepairShopWithRelations } from '@/lib/supabase/repairShops';
import { CreateRepairShopForm } from '@/components/CreateRepairShopForm';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { normalizePublicWebsiteUrl } from '@/lib/publicWebsite';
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
  const [editingShopId, setEditingShopId] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({ nameAr: '', nameFr: '', descriptionAr: '', descriptionFr: '', addressAr: '', addressFr: '', phone: '', whatsapp: '', website: '' });
  const [imageFiles, setImageFiles] = useState<File[]>([]);

  const loadShops = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    const { data, error } = await getUserRepairShops(user.id);
    if (!error) setShops(data || []);
    setLoading(false);
  }, [user?.id]);

  const handleImageSelection = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files || []);
    const accepted = selected.filter(file => ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) && file.size <= 5 * 1024 * 1024);
    if (accepted.length !== selected.length) {
      toast({ title: isArabic ? 'يسمح فقط بصور JPG وPNG وWebP حتى 5 ميغابايت' : 'Images JPG, PNG ou WebP jusqu’à 5 Mo uniquement', variant: 'destructive' });
    }
    if (imageFiles.length + accepted.length > 6) {
      toast({ title: isArabic ? 'الحد الأقصى 6 صور' : 'Maximum 6 images', variant: 'destructive' });
    }
    setImageFiles(current => [...current, ...accepted].slice(0, 6));
    event.target.value = '';
  };

  const startEdit = (shop: RepairShopWithRelations) => {
    setEditForm({
      nameAr: shop.name_ar || '',
      nameFr: shop.name_fr || '',
      descriptionAr: shop.description_ar || '',
      descriptionFr: shop.description_fr || '',
      addressAr: shop.address_ar || '',
      addressFr: shop.address_fr || '',
      phone: shop.phone || '',
      whatsapp: shop.whatsapp || '',
      website: shop.website || '',
    });
    setImageFiles([]);
    setEditingShopId(shop.id);
  };

  const saveEdit = async (event: React.FormEvent<HTMLFormElement>, shop: RepairShopWithRelations) => {
    event.preventDefault();
    if (!editForm.nameAr.trim() || !editForm.nameFr.trim() || !editForm.phone.trim()) {
      toast({ title: isArabic ? 'يرجى إدخال الاسم ورقم الهاتف' : 'Le nom et le téléphone sont obligatoires', variant: 'destructive' });
      return;
    }
    setSavingEdit(true);
    const result = await updateRepairShop(shop.id, {
      name_ar: editForm.nameAr.trim(),
      name_fr: editForm.nameFr.trim(),
      description_ar: editForm.descriptionAr.trim() || null,
      description_fr: editForm.descriptionFr.trim() || null,
      address_ar: editForm.addressAr.trim() || null,
      address_fr: editForm.addressFr.trim() || null,
      phone: editForm.phone.trim(),
      whatsapp: editForm.whatsapp.trim() || null,
      website: normalizePublicWebsiteUrl(editForm.website),
      status: 'pending',
    });
    if (result.error || !result.data) {
      setSavingEdit(false);
      console.error('Repair shop profile update failed:', result.error);
      toast({ title: isArabic ? 'تعذر حفظ بيانات المحل' : 'Impossible d’enregistrer l’atelier', variant: 'destructive' });
      return;
    }
    for (const file of imageFiles) {
      const formData = new FormData();
      formData.append('action', 'submit');
      formData.append('mediaType', 'repair_shop');
      formData.append('entityId', shop.id);
      formData.append('file', file, file.name);
      const { data: submission, error: submissionError } = await supabase.functions.invoke('media-review', { body: formData });
      if (submissionError || !submission?.success) {
        setSavingEdit(false);
        toast({ title: isArabic ? 'تم حفظ البيانات لكن تعذر إرسال بعض الصور للمراجعة' : 'Profil enregistré, mais certaines photos n’ont pas été envoyées', description: submission?.error || submissionError?.message, variant: 'destructive' });
        return;
      }
    }
    setSavingEdit(false);
    setImageFiles([]);
    setEditingShopId(null);
    toast({ title: isArabic ? 'تم حفظ التعديلات وإرسال المحل والصور للمراجعة' : 'Profil et photos envoyés pour validation' });
    await loadShops();
  };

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
              {editingShopId === shop.id && (
                <form onSubmit={event => void saveEdit(event, shop)} className="space-y-3 rounded-lg border bg-muted/20 p-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1"><Label>{isArabic ? 'الاسم بالعربية *' : 'Nom en arabe *'}</Label><Input required value={editForm.nameAr} onChange={event => setEditForm(value => ({ ...value, nameAr: event.target.value }))} dir="rtl" /></div>
                    <div className="space-y-1"><Label>{isArabic ? 'الاسم بالفرنسية *' : 'Nom en français *'}</Label><Input required value={editForm.nameFr} onChange={event => setEditForm(value => ({ ...value, nameFr: event.target.value }))} /></div>
                    <div className="space-y-1"><Label>{isArabic ? 'الهاتف *' : 'Téléphone *'}</Label><Input required value={editForm.phone} onChange={event => setEditForm(value => ({ ...value, phone: event.target.value }))} /></div>
                    <div className="space-y-1"><Label>WhatsApp</Label><Input value={editForm.whatsapp} onChange={event => setEditForm(value => ({ ...value, whatsapp: event.target.value }))} /></div>
                    <div className="space-y-1"><Label>{isArabic ? 'العنوان بالعربية' : 'Adresse en arabe'}</Label><Input value={editForm.addressAr} onChange={event => setEditForm(value => ({ ...value, addressAr: event.target.value }))} dir="rtl" /></div>
                    <div className="space-y-1"><Label>{isArabic ? 'العنوان بالفرنسية' : 'Adresse en français'}</Label><Input value={editForm.addressFr} onChange={event => setEditForm(value => ({ ...value, addressFr: event.target.value }))} /></div>
                    <div className="space-y-1 sm:col-span-2"><Label>{isArabic ? 'الموقع الإلكتروني' : 'Site web'}</Label><Input type="url" value={editForm.website} onChange={event => setEditForm(value => ({ ...value, website: event.target.value }))} placeholder="https://" /></div>
                    <div className="space-y-1"><Label>{isArabic ? 'الوصف بالعربية' : 'Description en arabe'}</Label><Textarea value={editForm.descriptionAr} onChange={event => setEditForm(value => ({ ...value, descriptionAr: event.target.value }))} dir="rtl" rows={3} /></div>
                    <div className="space-y-1"><Label>{isArabic ? 'الوصف بالفرنسية' : 'Description en français'}</Label><Textarea value={editForm.descriptionFr} onChange={event => setEditForm(value => ({ ...value, descriptionFr: event.target.value }))} rows={3} /></div>
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label>{isArabic ? 'صور المحل (اختياري، حتى 6 صور)' : 'Photos de l’atelier (facultatif, 6 maximum)'}</Label>
                    <label className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed p-3 text-sm text-muted-foreground">
                      <Upload className="h-4 w-4" />
                      <span>{isArabic ? 'إضافة صور حقيقية للمحل' : 'Ajouter des photos réelles de l’atelier'}</span>
                      <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={handleImageSelection} />
                    </label>
                    {imageFiles.map((file, index) => <div key={file.name + index} className="flex items-center justify-between gap-2 text-xs"><span className="truncate">{file.name}</span><Button type="button" size="icon" variant="ghost" onClick={() => setImageFiles(current => current.filter((_, i) => i !== index))}><X className="h-3 w-3" /></Button></div>)}
                    <p className="text-[11px] text-muted-foreground">{isArabic ? 'تُرسل الصور إلى المراجعة الخاصة ولا تظهر للزوار قبل الموافقة.' : 'Les photos sont envoyées en modération privée et restent invisibles avant approbation.'}</p>
                  </div>
                  <div className="flex flex-wrap gap-2"><Button type="submit" disabled={savingEdit}>{savingEdit ? (isArabic ? 'جارٍ الحفظ...' : 'Enregistrement...') : (isArabic ? 'حفظ وإرسال للمراجعة' : 'Enregistrer et envoyer pour validation')}</Button><Button type="button" variant="outline" onClick={() => setEditingShopId(null)}>{isArabic ? 'إلغاء' : 'Annuler'}</Button></div>
                  <p className="text-xs text-muted-foreground">{isArabic ? 'سيعود المحل إلى حالة قيد المراجعة بعد تعديل البيانات.' : 'Après modification, l’atelier repasse en attente de validation.'}</p>
                </form>
              )}
              {(shop.address_ar || shop.address_fr) && <p className="text-sm text-muted-foreground flex items-center gap-2"><MapPin className="h-4 w-4" />{isArabic ? shop.address_ar : shop.address_fr}</p>}
              {shop.phone && <p className="text-sm text-muted-foreground flex items-center gap-2"><Phone className="h-4 w-4" />{shop.phone}</p>}
              {shop.specialties?.length ? <p className="text-xs text-muted-foreground">{shop.specialties.join(' · ')}</p> : null}
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => editingShopId === shop.id ? setEditingShopId(null) : startEdit(shop)}>{editingShopId === shop.id ? (isArabic ? 'إغلاق التعديل' : 'Fermer') : (isArabic ? 'تعديل البيانات' : 'Modifier les informations')}</Button>
                <Button size="sm" variant="outline" disabled={updatingId === shop.id} onClick={() => void toggleVisibility(shop)}>{updatingId === shop.id ? (isArabic ? 'جارٍ التحديث...' : 'Mise à jour...') : shop.status === 'hidden' ? (isArabic ? 'إعادة للمراجعة' : 'Remettre en ligne') : (isArabic ? 'إخفاء المحل' : 'Masquer l’atelier')}</Button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
