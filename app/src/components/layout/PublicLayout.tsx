import { useState } from 'react';
import { X, Construction, Sparkles } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { Header } from './Header';
import { Footer } from './Footer';

interface PublicLayoutProps {
  children: React.ReactNode;
  hideFooter?: boolean;
}

function DevelopmentNotice() {
  const [visible, setVisible] = useState(true);
  const { language, isRTL } = useLanguage();

  if (!visible) return null;

  const copy = language === 'ar'
    ? {
        title: 'موقع Mobile Morocco قيد التطوير',
        message: 'نعمل على تحسين تجربتك وإضافة خدمات جديدة. قد تلاحظ بعض التغييرات أو الوظائف غير المكتملة. شكرًا لصبرك!',
        status: 'نسخة تجريبية',
      }
    : language === 'en'
      ? {
          title: 'Mobile Morocco is under development',
          message: 'We are improving your experience and adding new features. You may notice changes or unfinished functionality. Thank you for your patience!',
          status: 'Beta version',
        }
      : {
          title: 'Mobile Morocco est en cours de développement',
          message: 'Nous améliorons votre expérience et ajoutons de nouvelles fonctionnalités. Certaines fonctions peuvent encore évoluer. Merci pour votre patience !',
          status: 'Version bêta',
        };

  return (
    <aside
      dir={isRTL ? 'rtl' : 'ltr'}
      role="status"
      aria-label={copy.title}
      className="relative z-[60] border-b border-[#E9C98D] bg-[#FFF7E8] text-[#49371E]"
    >
      <div className="mx-auto flex max-w-7xl items-start gap-3 px-4 py-3 sm:items-center">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F3DDAF] text-[#98621D] sm:mt-0">
          <Construction className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-bold leading-5">{copy.title}</p>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#E9C98D] bg-white/70 px-2 py-0.5 text-[10px] font-semibold text-[#98621D]">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              {copy.status}
            </span>
          </div>
          <p className="mt-0.5 text-xs leading-5 text-[#705A3A] sm:text-sm">{copy.message}</p>
        </div>
        <button
          type="button"
          onClick={() => setVisible(false)}
          aria-label={language === 'ar' ? 'إغلاق التنبيه' : language === 'en' ? 'Dismiss notice' : 'Fermer l’avis'}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#80643A] transition hover:bg-[#F3DDAF] hover:text-[#49371E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#98621D]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}

export function PublicLayout({ children, hideFooter = false }: PublicLayoutProps) {
  return (
    <div className="public-site flex min-h-screen flex-col bg-background">
      <DevelopmentNotice />
      <Header />
      <main className="flex-1">{children}</main>
      {!hideFooter && <Footer />}
    </div>
  );
}
