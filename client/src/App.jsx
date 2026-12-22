import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import Layout from "./components/layout/Layout";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import { Spinner } from "./components/ui/States";
import HomePage from "./pages/HomePage";
import { LoginPage, RegisterPage } from "./pages/AuthPages";

// Code splitting: these pages are downloaded only when visited, which keeps
// the first page load small.
const WatchPage = lazy(() => import("./pages/WatchPage"));
const SearchPage = lazy(() => import("./pages/SearchPage"));
const ChannelPage = lazy(() => import("./pages/ChannelPage"));
const UploadPage = lazy(() => import("./pages/UploadPage"));
const StudioPage = lazy(() => import("./pages/StudioPage"));
const LikedPage = lazy(() => import("./pages/CollectionPages").then((m) => ({ default: m.LikedPage })));
const SubscriptionsPage = lazy(() => import("./pages/CollectionPages").then((m) => ({ default: m.SubscriptionsPage })));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));

export default function App() {
  return (
    <Suspense fallback={<Spinner />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route element={<Layout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/watch/:id" element={<WatchPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/channel/:id" element={<ChannelPage />} />

          {/* Pages below require login */}
          <Route element={<ProtectedRoute />}>
            <Route path="/upload" element={<UploadPage />} />
            <Route path="/studio" element={<StudioPage />} />
            <Route path="/liked" element={<LikedPage />} />
            <Route path="/subscriptions" element={<SubscriptionsPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
