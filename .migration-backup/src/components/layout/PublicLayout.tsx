import { Header } from './Header';
import { Footer } from './Footer';

interface PublicLayoutProps {
  children: React.ReactNode;
  hideFooter?: boolean;
}

export function PublicLayout({ children, hideFooter = false }: PublicLayoutProps) {
  return (
    <div className="public-site flex min-h-screen flex-col bg-background">
      <Header />
      <main id="main-content" className="min-w-0 flex-1" tabIndex={-1}>{children}</main>
      {!hideFooter && <Footer />}
    </div>
  );
}
