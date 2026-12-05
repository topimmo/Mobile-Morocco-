import { Suspense } from "react";
import { Routes, Route } from "react-router-dom";
import VendorDashboard from "./components/dashboards/VendorDashboard";
import { 
  HomePage, 
  ProductPage, 
  VendorProfilePage, 
  CategoryPage, 
  SearchResultsPage, 
  RegisterPage, 
  SiteMapPage, 
  StoresPage, 
  ServicesPage,
  RepairShopsPage,
  NotFoundPage,
  LoginPage,
  ProfilePage,
  ForgotPasswordPage,
  AdminDashboardPage,
  ComparisonPage,
  ResetPasswordPage,
  DonorPhonesPage,
  FavoritesPage
} from "./components/pages";
import { AdsProvider } from "./lib/ads-context";
import { AuthProvider } from "./contexts/AuthContext";
import { LanguageProvider } from "./contexts/LanguageContext";
import { Toaster } from "./components/ui/toaster";
import { ComparisonProvider } from "./contexts/ComparisonContext";
import { FavoritesProvider } from "./contexts/FavoritesContext";
import ComparisonFloatingButton from "./components/ComparisonFloatingButton";

function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <AdsProvider>
          <FavoritesProvider>
          <ComparisonProvider>
          <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-background"><p className="text-muted-foreground">Chargement...</p></div>}>
            <div className="dark">
              <Routes>
                <Route path="/sitemap" element={<SiteMapPage />} />
                <Route path="/dashboard" element={<VendorDashboard />} />
                {/* Legacy publish URLs now lead to the authenticated account workspace. */}
                <Route path="/publish-phone" element={<VendorDashboard />} />
                <Route path="/publish-computer" element={<VendorDashboard />} />
                <Route path="/publish-computer-part" element={<VendorDashboard />} />
                <Route path="/post-ad" element={<VendorDashboard />} />
                <Route path="/admin" element={<AdminDashboardPage />} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/login" element={<LoginPage />} />
                {/* Backward-compatible auth URLs used by navigation and email links */}
                <Route path="/auth/login" element={<LoginPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/auth/reset-password" element={<ResetPasswordPage />} />
                <Route path="/compare" element={<ComparisonPage />} />
                <Route path="/favorites" element={<FavoritesPage />} />
                <Route path="/" element={<HomePage />} />
                <Route path="/home" element={<HomePage />} />
                <Route path="/category" element={<CategoryPage />} />
                {/* Backward-compatible marketplace directory URLs used by footer and old bookmarks. */}
                <Route path="/categories" element={<CategoryPage />} />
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
                <Route path="/listing/:id/:slug" element={<ProductPage />} />
                <Route path="/product" element={<ProductPage />} />
                <Route path="/search" element={<SearchResultsPage />} />
                <Route path="/stores" element={<StoresPage />} />
                <Route path="/repair/phones" element={<ServicesPage />} />
                <Route path="/services" element={<ServicesPage />} />
                <Route path="/repair-shops" element={<RepairShopsPage />} />
                <Route path="/repair-shop/:id/:slug" element={<VendorProfilePage />} />
                <Route path="/technicians" element={<RepairShopsPage />} />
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
          </ComparisonProvider>
          </FavoritesProvider>
        </AdsProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;
