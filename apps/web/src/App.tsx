import { useAccount } from "@mindfulverse/core/sync/auth";
import { onSyncStatus, syncNow } from "@mindfulverse/core/sync/engine";
import { lazy, Suspense, useEffect } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";

import AppShell from "./components/AppShell";
import Home from "./pages/Home";
import NotFound from "./pages/NotFound";
import Reader from "./pages/Reader";
import Surah from "./pages/Surah";
import { onSessionChange } from "./platform/signedIn";

// Every page but Home and the reader loads on demand, so a cold start runs
// less code. The service worker precaches their chunks, so they still open
// offline.
const CheckIn = lazy(() => import("./pages/CheckIn"));
const Journal = lazy(() => import("./pages/Journal"));
const Sessions = lazy(() => import("./pages/Sessions"));
const SurahTadabbur = lazy(() => import("./pages/SurahTadabbur"));
const Account = lazy(() => import("./pages/Account"));
const CircleInvite = lazy(() => import("./pages/CircleInvite"));
const Circles = lazy(() => import("./pages/Circles"));
const Developers = lazy(() => import("./pages/Developers"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Terms = lazy(() => import("./pages/Terms"));
const Juz = lazy(() => import("./pages/Juz"));
const Search = lazy(() => import("./pages/Search"));
const SessionPlayer = lazy(() => import("./pages/SessionPlayer"));
const SurahJournal = lazy(() => import("./pages/SurahJournal"));
const Topics = lazy(() => import("./pages/Topics"));
const Khatm = lazy(() => import("./pages/Khatm"));
const Share = lazy(() => import("./pages/Share"));
const FrontPage = lazy(() => import("./pages/FrontPage"));

/** The topics page was /themes; old links keep their filter (?q=). */
function ThemesRedirect() {
  const { search } = useLocation();
  return <Navigate to={`/topics${search}`} replace />;
}

export default function App() {
  const { refresh, user } = useAccount();
  const { pathname } = useLocation();
  useEffect(
    () =>
      onSessionChange(() => {
        void refresh();
        void syncNow();
      }),
    [refresh]
  );
  // The server was out of reach when this last asked who is signed in.
  useEffect(
    () =>
      onSyncStatus((status) => {
        if (status === "synced" && !user) {
          void refresh();
        }
      }),
    [refresh, user]
  );

  // The page to share with people who haven't opened the app yet.
  if (pathname === "/welcome") {
    return (
      <Suspense fallback={null}>
        <FrontPage />
      </Suspense>
    );
  }

  if (pathname.replace(/\/$/u, "") === "/share") {
    return (
      <Suspense fallback={null}>
        <Share />
      </Suspense>
    );
  }

  return (
    <AppShell>
      <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/read" element={<Reader />} />
          <Route path="/read/:surah" element={<Surah />} />
          <Route
            path="/read/juz"
            element={<Navigate to="/read?tab=juz" replace />}
          />
          <Route path="/read/juz/:n" element={<Juz />} />
          <Route path="/sessions" element={<Sessions />} />
          <Route path="/sessions/:id" element={<SessionPlayer />} />
          <Route path="/tadabbur/:surah/journal" element={<SurahJournal />} />
          <Route path="/tadabbur/:surah" element={<SurahTadabbur />} />
          <Route path="/circle/:link" element={<CircleInvite />} />
          <Route path="/circles" element={<Circles />} />
          <Route path="/checkin" element={<CheckIn />} />
          <Route path="/journal" element={<Journal />} />
          <Route path="/stats" element={<Navigate to="/" replace />} />
          <Route path="/search" element={<Search />} />
          <Route path="/topics" element={<Topics />} />
          <Route path="/khatm" element={<Khatm />} />
          <Route path="/themes" element={<ThemesRedirect />} />
          <Route path="/dhikr" element={<Navigate to="/" replace />} />
          <Route path="/developers" element={<Developers />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/account" element={<Account />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </AppShell>
  );
}
