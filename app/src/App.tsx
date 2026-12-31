import { lazy, Suspense } from "react";
import { Routes, Route } from "react-router-dom";
import { AdsProvider } from "./lib/ads-context";
import { AuthProvider } from "./contexts/AuthContext";
import { LanguageProvider } from "./contexts/LanguageContext";
import { Toaster } from "./components/ui/toaster";
import { ComparisonProvider } from "./contexts/ComparisonContext";
import { FavoritesProvider } from "./contexts/FavoritesContext";
import ComparisonFloatingButton from "./components/ComparisonFloatingButton";
import { Analytics } from '@vercel/analytics/react';

// Load route-level screens only when the visitor opens them.
const VendorDashboard = lazy(() => import("./components/dashboards/VendorDashboard"));
const HomePage = lazy(() => import("./components/pages/HomePage").then((m) => ({ default: m.HomePage })));
const ProductPage = lazy(() => import("./components/pages/ProductPage").then((m) => ({ default: m.ProductPage })));
const VendorProfilePage = lazy(() => import("./components/pages/VendorProfilePage").then((m) => ({ default: m.VendorProfilePage })));
const CategoryPage = lazy(() => import("./components/pages/CategoryPage").then((m) => ({ default: m.CategoryPage })));
const SearchResultsPage = lazy(() => import("./components/pages/SearchResultsPage").then((m) => ({ default: m.SearchResultsPage })));
const RegisterPage = lazy(() => import("./components/pages/RegisterPage").then((m) => ({ default: m.RegisterPage })));
const SiteMapPage = lazy(() => import("./components/pages/SiteMapPage").then((m) => ({ default: m.SiteMapPage })));
const AboutPage = lazy(() => import("./components/pages/InfoPages").then((m) => ({ default: m.AboutPage })));
const ContactPage = lazy(() => import("./components/pages/InfoPages").then((m) => ({ default: m.ContactPage })));
const FAQPage = lazy(() => import("./components/pages/InfoPages").then((m) => ({ default: m.FAQPage })));
const TermsPage = lazy(() => import("./components/pages/InfoPages").then((m) => ({ default: m.TermsPage })));
const PrivacyPage = lazy(() => import("./components/pages/InfoPages").then((m) => ({ default: m.PrivacyPage })));
const StoresPage = lazy(() => import("./components/pages/StoresPage").then((m) => ({ default: m.StoresPage })));
const ServicesPage = lazy(() => import("./components/pages/ServicesPage").then((m) => ({ default: m.ServicesPage })));
const RepairShopsPage = lazy(() => import("./components/pages/RepairShopsPage").then((m) => ({ default: m.RepairShopsPage })));
const NotFoundPage = lazy(() => import("./components/pages/NotFoundPage").then((m) => ({ default: m.NotFoundPage })));
const LoginPage = lazy(() => import("./components/pages/LoginPage").then((m) => ({ default: m.LoginPage })));
const ProfilePage = lazy(() => import("./components/pages/ProfilePage").then((m) => ({ default: m.ProfilePage })));
const ForgotPasswordPage = lazy(() => import("./components/pages/ForgotPasswordPage").then((m) => ({ default: m.ForgotPasswordPage })));
const AdminDashboardPage = lazy(() => import("./components/pages/AdminDashboardPage").then((m) => ({ default: m.AdminDashboardPage })));
const ComparisonPage = lazy(() => import("./components/pages/ComparisonPage").then((m) => ({ default: m.ComparisonPage })));
const ResetPasswordPage = lazy(() => import("./components/pages/ResetPasswordPage").then((m) => ({ default: m.ResetPasswordPage })));
const DonorPhonesPage = lazy(() => import("./components/pages/DonorPhonesPage").then((m) => ({ default: m.DonorPhonesPage })));
const MerchantPreviewPage = lazy(() => import("./components/pages/MerchantPreviewPage").then((m) => ({ default: m.MerchantPreviewPage })));
const AuthCallbackPage = lazy(() => import("./components/pages/AuthCallbackPage").then((m) => ({ default: m.AuthCallbackPage })));
const FavoritesPage = lazy(() => import("./components/pages/FavoritesPage").then((m) => ({ default: m.FavoritesPage })));

function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <AdsProvider>
          <FavoritesProvider>
            <ComparisonProvider>
              <Suspense fallback={<main className="flex min-h-screen items-center justify-center bg-background" aria-busy="true"><p className="text-muted-foreground" role="status">Chargement...</p></main>}>
                <div className="dark">
                  <Routes>
                    <Route path="/sitemap" element={<SiteMapPage />} />
                    <Route path="/about" element={<AboutPage />} />
                    <Route path="/contact" element={<ContactPage />} />
                    <Route path="/faq" element={<FAQPage />} />
                    <Route path="/terms" element={<TermsPage />} />
                    <Route path="/privacy" element={<PrivacyPage />} />
                    <Route path="/dashboard" element={<VendorDashboard />} />
                    {/* Legacy publish URLs now lead to the authenticated account workspace. */}
                    <Route path="/publish-phone" element={<VendorDashboard />} />
                    <Route path="/publish-computer" element={<VendorDashboard />} />
                    <Route path="/publish-computer-part" element={<VendorDashboard />} />
                    <Route path="/post-ad" element={<VendorDashboard />} />
                    <Route path="/admin" element={<AdminDashboardPage />} />
                    <Route path="/merchant-preview" element={<MerchantPreviewPage />} />
                    <Route path="/profile" element={<ProfilePage />} />
                    <Route path="/login" element={<LoginPage />} />
                    {/* Backward-compatible auth URLs used by navigation and email links */}
                    <Route path="/auth/login" element={<LoginPage />} />
                    <Route path="/auth/callback" element={<AuthCallbackPage />} />
                    <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                    <Route path="/auth/reset-password" element={<ResetPasswordPage />} />
                    <Route path="/compare" element={<ComparisonPage />} />
                    <Route path="/favorites" element={<FavoritesPage />} />
                    <Route path="/" element={<HomePage />} />
                    <Route path="/home" element={<HomePage />} />
                    <Route path="/category" element={<CategoryPage />} />
                    <Route path="/listings" element={<CategoryPage />} />
                    <Route path="/category/:slug" element={<CategoryPage />} />
                    <Route path="/phones" element={<CategoryPage />} />
                    <Route path="/phone-parts" element={<CategoryPage />} />
                    <Route path="/spare-parts" element={<CategoryPage />} />
                    <Route path="/spare-parts/banque" element={<DonorPhonesPage />} />
                    <Route path="/computers" element={<CategoryPage />} />
                    <Route path="/computer-parts" element={<CategoryPage />} />
                    <Route path="/equipment" element={<CategoryPage />} />
                    <Route path="/listing/:id" element={<ProductPage />} />
                    <Route path="/product" element={<ProductPage />} />
                    <Route path="/search" element={<SearchResultsPage />} />
                    <Route path="/gaming" element={<CategoryPage />} />
                    <Route path="/stores" element={<StoresPage />} />
                    <Route path="/repair/phones" element={<ServicesPage />} />
                    <Route path="/services" element={<ServicesPage />} />
                    <Route path="/repair-shops" element={<RepairShopsPage />} />
                    <Route path="/computer-repair" element={<ServicesPage />} />
                    <Route path="/repair/computers" element={<ServicesPage />} />
                    <Route path="/seller/:id" element={<VendorProfilePage />} />
                    <Route path="/vendor/:id" element={<VendorProfilePage />} />
                    <Route path="/register" element={<RegisterPage />} />
                    <Route path="/auth/register" element={<RegisterPage />} />
                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                </div>
              </Suspense>
              <ComparisonFloatingButton />
              <Toaster />
              <Analytics />
            </ComparisonProvider>
          </FavoritesProvider>
        </AdsProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;
