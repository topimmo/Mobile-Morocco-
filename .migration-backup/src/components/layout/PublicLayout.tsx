import { Header } from './Header';
import { Footer } from './Footer';

interface PublicLayoutProps {
  children: React.ReactNode;
  hideFooter?: boolean;
}

export function PublicLayout({ children, hideFooter = false }: PublicLayoutProps) {
  return (
    <div className="public-site flex min-h-screen flex-col bg-background">
      <a href="#main-content" className="sr-only z-[100] rounded-md bg-white px-4 py-2 text-sm font-semibold text-[#17212B] focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:ring-2 focus:ring-[#D65B2A]">Skip to content</a>
      <Header />
      <main id="main-content" className="min-w-0 flex-1" tabIndex={-1}>{children}</main>
      {!hideFooter && <Footer />}
    </div>
  );
}
