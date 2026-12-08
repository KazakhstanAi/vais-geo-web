import { lazy, Suspense, useEffect, type ReactNode } from "react";
import { createBrowserRouter, Navigate, useSearchParams } from "react-router";
import { Loading } from "./components/data";
import { AppShell, PublicLayout } from "./components/Shell";
import { usePrefs, type LocalePref } from "./state/prefs";

const Landing = lazy(() => import("./pages/Landing"));
const Research = lazy(() => import("./pages/Research"));
const Overview = lazy(() => import("./pages/Overview"));
const Explorer = lazy(() => import("./pages/Explorer"));
const SiteDetail = lazy(() => import("./pages/SiteDetail"));
const Deformation = lazy(() => import("./pages/Deformation"));
const Optical = lazy(() => import("./pages/Optical"));
const Review = lazy(() => import("./pages/Review"));
const Acquisitions = lazy(() => import("./pages/Acquisitions"));
const Processing = lazy(() => import("./pages/Processing"));
const Reports = lazy(() => import("./pages/Reports"));
const Settings = lazy(() => import("./pages/Settings"));
const NotFound = lazy(() => import("./pages/NotFound"));

function S({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="page">
          <Loading />
        </div>
      }
    >
      {children}
    </Suspense>
  );
}

/** Optional ?lang= override (en, ru; kk is preview-only) and /ru alias for the landing page. */
function LocaleFromUrl({ force, children }: { force?: LocalePref; children: ReactNode }) {
  const [params] = useSearchParams();
  const setLocale = usePrefs((s) => s.setLocale);
  const lang = force ?? params.get("lang");
  useEffect(() => {
    if (lang === "en" || lang === "ru" || lang === "kk") setLocale(lang);
  }, [lang, setLocale]);
  return <>{children}</>;
}

export const routes = [
  {
    element: (
      <LocaleFromUrl>
        <PublicLayout />
      </LocaleFromUrl>
    ),
    children: [
      {
        path: "/",
        element: (
          <S>
            <Landing />
          </S>
        ),
      },
      {
        path: "/ru",
        element: (
          <LocaleFromUrl force="ru">
            <S>
              <Landing />
            </S>
          </LocaleFromUrl>
        ),
      },
      {
        path: "/research",
        element: (
          <S>
            <Research />
          </S>
        ),
      },
    ],
  },
  {
    path: "/app",
    element: (
      <LocaleFromUrl>
        <AppShell />
      </LocaleFromUrl>
    ),
    children: [
      { index: true, element: <Navigate to="/app/overview" replace /> },
      {
        path: "overview",
        element: (
          <S>
            <Overview />
          </S>
        ),
      },
      {
        path: "explorer",
        element: (
          <S>
            <Explorer />
          </S>
        ),
      },
      {
        path: "sites/:siteId/:tab?",
        element: (
          <S>
            <SiteDetail />
          </S>
        ),
      },
      {
        path: "deformation",
        element: (
          <S>
            <Deformation />
          </S>
        ),
      },
      {
        path: "optical",
        element: (
          <S>
            <Optical />
          </S>
        ),
      },
      {
        path: "review",
        element: (
          <S>
            <Review />
          </S>
        ),
      },
      {
        path: "research",
        element: (
          <S>
            <Research inApp />
          </S>
        ),
      },
      {
        path: "acquisitions",
        element: (
          <S>
            <Acquisitions />
          </S>
        ),
      },
      {
        path: "processing",
        element: (
          <S>
            <Processing />
          </S>
        ),
      },
      {
        path: "reports",
        element: (
          <S>
            <Reports />
          </S>
        ),
      },
      {
        path: "settings",
        element: (
          <S>
            <Settings />
          </S>
        ),
      },
      {
        path: "*",
        element: (
          <S>
            <NotFound />
          </S>
        ),
      },
    ],
  },
  {
    path: "*",
    element: (
      <S>
        <NotFound />
      </S>
    ),
  },
];

export const createRouter = () => createBrowserRouter(routes);
