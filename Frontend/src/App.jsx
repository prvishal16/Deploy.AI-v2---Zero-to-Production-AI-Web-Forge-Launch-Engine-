import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Fetchdata from "../hooks/Fetchdata.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";

const Home = lazy(() => import("./pages/Home.jsx"));
const Login = lazy(() => import("./pages/Login.jsx"));
const Dashbord = lazy(() => import("./pages/Dashbord.jsx"));
const Generate = lazy(() => import("./pages/Generate.jsx"));
const WebEditor = lazy(() => import("./pages/WebEditor.jsx"));
const LiveSite = lazy(() => import("./pages/LiveSite.jsx"));
const Pricing = lazy(() => import("./pages/Pricing.jsx"));
const Features = lazy(() => import("./pages/Features.jsx"));
const Templates = lazy(() => import("./pages/Templates.jsx"));
const HowItWorks = lazy(() => import("./pages/HowItWorks.jsx"));
const Docs = lazy(() => import("./pages/Docs.jsx"));
const PlaygroundPage = lazy(() => import("./pages/Playground.jsx"));
const SharedPage = lazy(() => import("./pages/SharedPage.jsx"));
const PreviewPage = lazy(() => import("./pages/Preview.jsx"));
const Upgrade = lazy(() => import("./pages/Upgrade.jsx"));
const Checkout = lazy(() => import("./pages/Checkout.jsx"));
const ProfilePage = lazy(() => import("./pages/ProfilePage.jsx"));
const Terms = lazy(() => import("./pages/Terms.jsx"));
const Privacy = lazy(() => import("./pages/Privacy.jsx"));
const NotFound = lazy(() => import("./pages/NotFound.jsx"));

function RouteFallback() {
  return (
    <div role="status" className="grid min-h-dvh place-items-center bg-mist px-4 text-navy">
      <div className="flex items-center gap-3 border-2 border-navy bg-paper px-4 py-3 shadow-block">
        <span className="h-4 w-4 animate-spin border-2 border-navy border-t-transparent" aria-hidden="true" />
        <span className="text-sm font-semibold">Loading…</span>
      </div>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Fetchdata />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/features" element={<Features />} />
          <Route path="/how-it-works" element={<HowItWorks />} />
          <Route path="/templates" element={<Templates />} />
          <Route path="/docs" element={<Docs />} />
          <Route path="/playground" element={<PlaygroundPage />} />
          <Route path="/p" element={<SharedPage />} />
          <Route path="/preview" element={<PreviewPage />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/site/:slug" element={<LiveSite />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/dashbord" element={<Dashbord />} />
            <Route path="/dashboard" element={<Navigate to="/dashbord" replace />} />
            <Route path="/generate" element={<Generate />} />
            <Route path="/editor/:id" element={<WebEditor />} />
            <Route path="/upgrade" element={<Upgrade />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
