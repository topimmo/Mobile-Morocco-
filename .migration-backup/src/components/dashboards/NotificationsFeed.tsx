import { useCallback, useEffect, useState } from 'react';
import { Bell, RefreshCw } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase/client';

interface NotificationsFeedProps { language: 'ar' | 'fr' }
type NotificationRow = { id: string; title: string; message: string; type: string; is_read: boolean; created_at: string };

export function NotificationsFeed({ language }: NotificationsFeedProps) {
  const { user } = useAuth();
  const ar = language === 'ar';
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    if (!user?.id) { setItems([]); setLoading(false); return; }
    setLoading(true); setError(false);
    const { data, error: queryError } = await supabase.from('notifications')
      .select('id,title,message,type,is_read,created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(30);
    if (queryError) { console.error('Notifications load failed:', queryError); setError(true); setItems([]); }
    else setItems((data || []) as NotificationRow[]);
    setLoading(false);
  }, [user?.id]);

  useEffect(() => {
    void load();
    if (!user?.id) return;
    const channel = supabase.channel(`notifications-${user.id}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${user.id}`,
      }, (payload) => {
        const incoming = payload.new as NotificationRow;
        setItems(current => [incoming, ...current.filter(item => item.id !== incoming.id)].slice(0, 30));
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [load, user?.id]);

  const markRead = async (id: string) => {
    const { error: updateError } = await supabase.from('notifications').update({ is_read: true }).eq('id', id).eq('user_id', user?.id || '');
    if (!updateError) setItems(current => current.map(item => item.id === id ? { ...item, is_read: true } : item));
  };

  return (
    <section className="glass-card rounded-xl p-6 space-y-4" dir={ar ? 'rtl' : 'ltr'}>
      <div className="flex items-center justify-between gap-3">
        <div><h3 className={`text-lg font-semibold ${ar ? 'font-tajawal' : ''}`}>{ar ? 'الإشعارات' : 'Notifications'}</h3><p className="text-sm text-muted-foreground">{ar ? 'آخر التحديثات المرتبطة بحسابك.' : 'Les dernières mises à jour liées à votre compte.'}</p></div>
        <Button variant="outline" size="icon" onClick={() => void load()} disabled={loading} aria-label={ar ? 'تحديث' : 'Actualiser'}><RefreshCw className="h-4 w-4" /></Button>
      </div>
      {loading ? <p className="py-8 text-center text-muted-foreground">{ar ? 'جارٍ تحميل الإشعارات...' : 'Chargement des notifications...'}</p>
      : error ? <p className="py-8 text-center text-destructive">{ar ? 'تعذر تحميل الإشعارات. حاول مجدداً.' : 'Impossible de charger les notifications. Réessayez.'}</p>
      : items.length === 0 ? <div className="py-8 text-center text-muted-foreground"><Bell className="h-8 w-8 mx-auto mb-2" /><p>{ar ? 'لا توجد إشعارات حالياً.' : 'Aucune notification pour le moment.'}</p></div>
      : <ScrollArea className="max-h-[360px]"><div className="space-y-2">{items.map(item => (
        <button type="button" key={item.id} onClick={() => !item.is_read && void markRead(item.id)} className={`w-full text-start rounded-lg border p-3 transition-colors ${item.is_read ? 'border-white/5 bg-white/5' : 'border-primary/30 bg-primary/5'}`}>
          <div className="flex items-start justify-between gap-3"><p className={`text-sm font-medium ${ar ? 'font-tajawal' : ''}`}>{item.title}</p>{!item.is_read && <span className="mt-1 h-2 w-2 rounded-full bg-primary shrink-0" />}</div>
          <p className={`mt-1 text-sm text-muted-foreground ${ar ? 'font-tajawal' : ''}`}>{item.message}</p>
          <time className="mt-2 block text-xs text-muted-foreground">{new Date(item.created_at).toLocaleString(ar ? 'ar-MA' : 'fr-FR')}</time>
        </button>
      ))}</div></ScrollArea>}
    </section>
  );
}
