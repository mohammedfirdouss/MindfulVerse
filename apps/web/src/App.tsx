import { useAccount } from "@mindfulverse/core/sync/auth";
import { onSyncStatus, syncNow } from "@mindfulverse/core/sync/engine";
import { lazy, Suspense, useEffect, useState } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";

import AppShell from "./components/AppShell";
import { enterApp, FRONT_PATHS, showsFrontPage } from "./lib/frontPage";
import CheckIn from "./pages/CheckIn";
import Home from "./pages/Home";
import Journal from "./pages/Journal";
import NotFound from "./pages/NotFound";
import Reader from "./pages/Reader";
import Sessions from "./pages/Sessions";
import Surah from "./pages/Surah";
import SurahTadabbur from "./pages/SurahTadabbur";
import { onSessionChange } from "./platform/neon";

// Rarely visited pages load on demand; the service worker precaches their
// chunks, so they still open offline.
const Account = lazy(() => import("./pages/Account"));
const CircleInvite = lazy(() => import("./pages/CircleInvite"));
const Circles = lazy(() => import("./pages/Circles"));
const Developers = lazy(() => import("./pages/Developers"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Juz = lazy(() => import("./pages/Juz"));
const Search = lazy(() => import("./pages/Search"));
const SessionPlayer = lazy(() => import("./pages/SessionPlayer"));
const SurahJournal = lazy(() => import("./pages/SurahJournal"));
const Topics = lazy(() => import("./pages/Topics"));
const Khatm = lazy(() => import("./pages/Khatm"));
const FrontPage = lazy(() => import("./pages/FrontPage"));

// All routes are declared here ONCE so feature agents never touch this file —
// each agent owns its own page component under src/pages.
/** The topics page was /themes; old links keep their filter (?q=). */
function ThemesRedirect() {
  const { search } = useLocation();
  return <Navigate to={`/topics${search}`} replace />;
}

export default function App() {
  const { refresh, user } = useAccount();
  const { pathname } = useLocation();
  const [front, setFront] = useState(showsFrontPage);
  // Any page inside the app, a deep link included, means they have entered.
  useEffect(() => {
    if (!FRONT_PATHS.has(pathname)) {
      enterApp();
      setFront(false);
    }
  }, [pathname]);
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

  if (pathname === "/welcome" || (pathname === "/" && front)) {
    return (
      <Suspense fallback={null}>
        <FrontPage
          onEnter={() => {
            enterApp();
            setFront(false);
          }}
        />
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
          <Route path="/account" element={<Account />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </AppShell>
  );
}
