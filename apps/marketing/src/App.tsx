import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './components/AppLayout';
import AboutPage from './pages/AboutPage';
import ArchitecturePage from './pages/ArchitecturePage';
import AuthCallbackPage from './pages/AuthCallbackPage';
import BlogDetailPage from './pages/BlogDetailPage';
import BlogPage from './pages/BlogPage';
import CareersPage from './pages/CareersPage';
import ContactPage from './pages/ContactPage';
import ForBarbersPage from './pages/ForBarbersPage';
import ForBuildersPage from './pages/ForBuildersPage';
import ForElectriciansPage from './pages/ForElectriciansPage';
import ForMechanicsPage from './pages/ForMechanicsPage';
import ForPlumbersPage from './pages/ForPlumbersPage';
import ForTailorsPage from './pages/ForTailorsPage';
import HomePage from './pages/HomePage';
import HowItWorksPage from './pages/HowItWorksPage';
import LiveWorkshopPage from './pages/LiveWorkshopPage';
import OnboardingMarketingPage from './pages/OnboardingMarketingPage';
import PricingPage from './pages/PricingPage';
import ProjectDetailPage from './pages/ProjectDetailPage';
import ProjectsPage from './pages/ProjectsPage';
import ProductionReadinessPage from './pages/readiness/ProductionReadinessPage';
import DatasetStoreReadinessPage from './pages/readiness/DatasetStoreReadinessPage';
import B2BDatasetStorePage from './pages/B2BDatasetStorePage';
import BuyersLandingPage from './pages/dataset-store/BuyersLandingPage';
import ContributorsLandingPage from './pages/dataset-store/ContributorsLandingPage';
import PortalPage from './pages/dataset-store/portal/PortalPage';
import PortalOnboardingPage from './pages/dataset-store/portal/PortalOnboardingPage';
import PortalRoomPage from './pages/dataset-store/portal/PortalRoomPage';
import MicaOnboardingPage from './pages/dataset-store/mica/MicaOnboardingPage';
import MicaPassportPage from './pages/dataset-store/mica/MicaPassportPage';
import MicaUprmPage from './pages/dataset-store/mica/MicaUprmPage';
import MicaAdminPage from './pages/dataset-store/mica/MicaAdminPage';
import MicaBOnboardingPage from './pages/dataset-store/mica-b/MicaBOnboardingPage';
import MicaBPassportPage from './pages/dataset-store/mica-b/MicaBPassportPage';
import MicaBUprmPage from './pages/dataset-store/mica-b/MicaBUprmPage';
import MicaBAdminPage from './pages/dataset-store/mica-b/MicaBAdminPage';
import Os04Page from './pages/dataset-store/os04/Os04Page';
import Os05Page from './pages/dataset-store/os05/Os05Page';
import Os06Page from './pages/dataset-store/os06/Os06Page';
import Os07Page from './pages/dataset-store/os07/Os07Page';
import Os08Page from './pages/dataset-store/os08/Os08Page';
import BlueprintPage from './pages/dataset-store/os08/BlueprintPage';
import Os09Page from './pages/dataset-store/os09/Os09Page';
import InvoicePage from './pages/dataset-store/os09/InvoicePage';
import Os10Page from './pages/dataset-store/os10/Os10Page';
import EvidencePage from './pages/dataset-store/os10/EvidencePage';
import CertificatesPage from './pages/dataset-store/os10/CertificatesPage';
import AdminReviewPage from './pages/dataset-store/os10/AdminReviewPage';
import UprmPage from './pages/dataset-store/uprm/UprmPage';
import UprmBannerPage from './pages/dataset-store/uprm/UprmBannerPage';
import OsHubRedirect from './pages/dataset-store/uprm/OsHubRedirect';
import ProductionLayout from './pages/dataset-store/uprm/ProductionLayout';
import AccountHub from './pages/dataset-store/account/AccountHub';
import DatasetAuthPage from './pages/dataset-store/DatasetAuthPage';
import GoLiveExpenditurePage from './pages/GoLiveExpenditurePage';
import RevenueModelPage from './pages/RevenueModelPage';
import SitemapPage from './pages/SitemapPage';
import LegalDocumentPage from './pages/LegalDocumentPage';
import StubPage from './pages/StubPage';
import VerticalsPage from './pages/VerticalsPage';
import VideoToCashPage from './pages/VideoToCashPage';
import WorkOsPage from './pages/WorkOsPage';
import {
  AppIndexRedirect,
  AuthProvider,
  DashboardShell,
  LoginPage,
  OnboardingFlow,
  ProductLayout,
  SignupPage,
} from './product';
import { ArcadeShell } from './product/arcade';
import DemoLabPage from './product/demo/DemoLabPage';
import LiveViewerPage from './product/live/LiveViewerPage';
import StreamingStudioPage from './product/studio/StreamingStudioPage';
import WorkCutStudioPage from './product/studio/WorkCutStudioPage';
import DiscoverPage from './product/discover/DiscoverPage';
import DirectMessagesPage from './product/dm/DirectMessagesPage';
import MakerProfilePage from './product/maker/MakerProfilePage';
import TimelinePage from './product/timeline/TimelinePage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Product OS — signup → onboarding → dashboard */}
          <Route path="signup" element={<SignupPage />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="demo" element={<DemoLabPage />} />
          <Route path="auth" element={<Navigate to="/demo" replace />} />
          <Route path="auth/callback" element={<AuthCallbackPage />} />

          <Route path="app" element={<ProductLayout />}>
            <Route index element={<AppIndexRedirect />} />
            <Route path="onboarding" element={<OnboardingFlow />} />
            <Route path="dashboard" element={<DashboardShell />} />
            <Route path="arcade" element={<ArcadeShell />} />
            <Route path="arcade/:gameId" element={<ArcadeShell />} />
            <Route path="live" element={<LiveViewerPage />} />
            <Route path="feed" element={<TimelinePage />} />
            <Route path="discover" element={<DiscoverPage />} />
            <Route path="maker/:makerId" element={<MakerProfilePage />} />
            <Route path="messages" element={<DirectMessagesPage />} />
            <Route path="messages/:peerId" element={<DirectMessagesPage />} />
            <Route path="studio/stream" element={<StreamingStudioPage />} />
            <Route path="studio/workcut" element={<WorkCutStudioPage />} />
          </Route>

          {/* Physical AI Data Exchange — standalone, own chrome */}
          <Route path="dataset-store/readiness" element={<DatasetStoreReadinessPage />} />
          <Route path="dataset-store" element={<B2BDatasetStorePage />} />
          <Route path="dataset-store/buyers" element={<BuyersLandingPage />} />
          <Route path="dataset-store/contributors" element={<ContributorsLandingPage />} />
          <Route path="dataset-store/portal" element={<PortalPage />} />
          <Route path="dataset-store/portal/signin" element={<Navigate to="/dataset-store/login" replace />} />
          <Route path="dataset-store/portal/signup" element={<Navigate to="/dataset-store/signup" replace />} />
          <Route path="dataset-store/login" element={<DatasetAuthPage mode="login" />} />
          <Route path="dataset-store/signup" element={<DatasetAuthPage mode="signup" />} />
          <Route path="dataset-store/reset" element={<DatasetAuthPage mode="reset" />} />
          <Route path="dataset-store/reset/confirm" element={<DatasetAuthPage mode="confirm" />} />
          <Route path="dataset-store/portal/onboarding" element={<PortalOnboardingPage />} />
          <Route path="dataset-store/portal/demand" element={<PortalRoomPage side="demand" />} />
          <Route path="dataset-store/portal/supply" element={<PortalRoomPage side="supply" />} />
          <Route path="dataset-store/portal/control" element={<PortalRoomPage side="control" />} />
          <Route path="dataset-store/contributors/onboarding" element={<MicaOnboardingPage />} />
          <Route path="dataset-store/contributors/uprm" element={<MicaUprmPage />} />
          <Route path="dataset-store/buyers/onboarding" element={<MicaBOnboardingPage />} />
          <Route path="dataset-store/buyers/uprm" element={<MicaBUprmPage />} />
          <Route path="dataset-store/mica" element={<Navigate to="/dataset-store/contributors/onboarding" replace />} />
          <Route path="dataset-store/mica/admin" element={<MicaAdminPage />} />
          <Route path="dataset-store/mica/passport" element={<Navigate to="/dataset-store/contributors/passport" replace />} />
          <Route path="dataset-store/mica/uprm" element={<Navigate to="/dataset-store/contributors/uprm" replace />} />
          <Route path="dataset-store/mica-b" element={<Navigate to="/dataset-store/buyers/onboarding" replace />} />
          <Route path="dataset-store/mica-b/admin" element={<MicaBAdminPage />} />
          <Route path="dataset-store/mica-b/passport" element={<Navigate to="/dataset-store/buyers/passport" replace />} />
          <Route path="dataset-store/mica-b/uprm" element={<Navigate to="/dataset-store/buyers/uprm" replace />} />
          <Route path="dataset-store/uprm/onboarding-complete" element={<UprmBannerPage />} />
          <Route element={<ProductionLayout />}>
            <Route path="dataset-store/uprm" element={<UprmPage />} />
            <Route path="dataset-store/contributors/passport" element={<MicaPassportPage />} />
            <Route path="dataset-store/buyers/passport" element={<MicaBPassportPage />} />
            <Route path="dataset-store/account" element={<AccountHub />} />
            <Route path="dataset-store/account/profile" element={<AccountHub />} />
            <Route path="dataset-store/account/bank" element={<AccountHub />} />
            <Route path="dataset-store/account/settings" element={<AccountHub />} />
            <Route path="dataset-store/os01" element={<OsHubRedirect n="01" />} />
            <Route path="dataset-store/os02" element={<OsHubRedirect n="02" />} />
            <Route path="dataset-store/os03" element={<OsHubRedirect n="03" />} />
            <Route path="dataset-store/os04" element={<Os04Page />} />
            <Route path="dataset-store/os05" element={<Os05Page />} />
            <Route path="dataset-store/os06" element={<Os06Page />} />
            <Route path="dataset-store/os07" element={<Os07Page />} />
            <Route path="dataset-store/os08" element={<Os08Page />} />
            <Route path="dataset-store/os08/blueprint" element={<BlueprintPage />} />
            <Route path="dataset-store/contributors/blueprint" element={<BlueprintPage />} />
            <Route path="dataset-store/os09" element={<Os09Page />} />
            <Route path="dataset-store/os09/invoice" element={<InvoicePage />} />
            <Route path="dataset-store/os10" element={<Os10Page />} />
            <Route path="dataset-store/os10/evidence" element={<EvidencePage />} />
            <Route path="dataset-store/os10/certificates" element={<CertificatesPage />} />
            <Route path="dataset-store/os10/review" element={<AdminReviewPage />} />
            <Route path="dataset-store/contributors/evidence" element={<EvidencePage />} />
            <Route path="dataset-store/contributors/certificates" element={<CertificatesPage />} />
          </Route>
          <Route path="dataset-store/capture-guide" element={<Navigate to="/video-to-cash" replace />} />
          <Route path="dataset-store/revenue-model" element={<Navigate to="/revenue-model" replace />} />
          <Route path="dataset-store/go-live" element={<Navigate to="/go-live-expenditure" replace />} />
          <Route path="dataset-store/pricing" element={<Navigate to="/pricing" replace />} />
          <Route path="portal" element={<Navigate to="/dataset-store/portal" replace />} />
          <Route path="b2b-dataset-store" element={<Navigate to="/dataset-store" replace />} />

          {/* Marketing site */}
          <Route element={<AppLayout />}>
            <Route index element={<HomePage />} />
            <Route path="how-it-works" element={<HowItWorksPage />} />
            <Route path="work-os" element={<WorkOsPage />} />
            <Route path="live-workshop" element={<LiveWorkshopPage />} />
            <Route path="uprm" element={<Navigate to="/dataset-store/uprm" replace />} />
            <Route path="uprm-command" element={<Navigate to="/dataset-store/uprm" replace />} />
            <Route path="projects" element={<ProjectsPage />} />
            <Route path="projects/:id" element={<ProjectDetailPage />} />
            <Route path="pricing" element={<PricingPage />} />
            <Route path="revenue-model" element={<RevenueModelPage />} />
            <Route path="revenue" element={<Navigate to="/revenue-model" replace />} />
            <Route path="go-live-expenditure" element={<GoLiveExpenditurePage />} />
            <Route path="go-live" element={<Navigate to="/go-live-expenditure" replace />} />
            <Route path="video-to-cash" element={<VideoToCashPage />} />
            <Route path="capture-guide" element={<Navigate to="/video-to-cash" replace />} />
            <Route path="verticals" element={<VerticalsPage />} />
            <Route path="for-tailors" element={<ForTailorsPage />} />
            <Route path="for-mechanics" element={<ForMechanicsPage />} />
            <Route path="for-barbers" element={<ForBarbersPage />} />
            <Route path="for-builders" element={<ForBuildersPage />} />
            <Route path="for-electricians" element={<ForElectriciansPage />} />
            <Route path="for-plumbers" element={<ForPlumbersPage />} />
            <Route path="about" element={<AboutPage />} />
            <Route path="careers" element={<CareersPage />} />
            <Route path="contact" element={<ContactPage />} />
            <Route path="blog" element={<BlogPage />} />
            <Route path="blog/:slug" element={<BlogDetailPage />} />
            <Route path="onboarding" element={<OnboardingMarketingPage />} />
            <Route path="sitemap" element={<SitemapPage />} />
            <Route path="architecture" element={<ArchitecturePage />} />
            <Route path="readiness" element={<ProductionReadinessPage />} />
            <Route path="readiness/dataset-store" element={<Navigate to="/dataset-store/readiness" replace />} />
            <Route path="production" element={<Navigate to="/readiness" replace />} />
            <Route
              path="trust"
              element={
                <StubPage
                  title="Trust & Safety"
                  description="Trust center content is on the way. See the sitemap for live pages."
                />
              }
            />
            <Route
              path="help"
              element={
                <StubPage
                  title="Help Center"
                  description="Help articles are being migrated. Use the sitemap meanwhile."
                />
              }
            />
            <Route
              path="legal/coins"
              element={
                <StubPage
                  title="MyFace Coins"
                  description="Legal information about MyFace Coins will appear here soon."
                />
              }
            />
            <Route path="legal/privacy" element={<LegalDocumentPage kind="privacy" />} />
            <Route path="legal/terms" element={<LegalDocumentPage kind="terms" />} />
          </Route>

          <Route path="*" element={<Navigate to="/sitemap" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
