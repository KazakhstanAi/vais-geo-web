import {
  Activity,
  BookOpen,
  Cog,
  FileText,
  Flag,
  LayoutDashboard,
  Map as MapIcon,
  Menu,
  Moon,
  Satellite,
  ServerCog,
  Sun,
  Waves,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { DATA_MODE } from "../api/client";
import { useAnomalies } from "../api/queries";
import { useT } from "../i18n";
import { resolvedTheme, usePrefs } from "../state/prefs";
import { Mark } from "./Mark";

/** Applies theme and language to <html>. */
export function DocumentSync() {
  const theme = usePrefs((s) => s.theme);
  const locale = usePrefs((s) => s.locale);
  useEffect(() => {
    const apply = () => document.documentElement.setAttribute("data-theme", resolvedTheme(theme));
    apply();
    if (theme !== "system") return;
    const mq = matchMedia("(prefers-color-scheme: light)");
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [theme]);
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  return null;
}

export function LocaleSwitch() {
  const t = useT();
  const locale = usePrefs((s) => s.locale);
  const setLocale = usePrefs((s) => s.setLocale);
  return (
    <div className="seg" role="group" aria-label={t.common.language}>
      {(["en", "ru"] as const).map((l) => (
        <button key={l} aria-pressed={locale === l} onClick={() => setLocale(l)} lang={l}>
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

export function ThemeToggle() {
  const t = useT();
  const theme = usePrefs((s) => s.theme);
  const setTheme = usePrefs((s) => s.setTheme);
  const dark = resolvedTheme(theme) === "dark";
  return (
    <button
      className="icon-btn"
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label={`${t.common.theme}: ${dark ? t.settings.themeDark : t.settings.themeLight}`}
      title={t.common.theme}
    >
      {dark ? <Moon size={16} /> : <Sun size={16} />}
    </button>
  );
}

function DemoBadge({ research }: { research?: boolean }) {
  const t = useT();
  if (research)
    return (
      <span className="chip chip-research shell-chip">
        <span className="hide-sm">{t.researchMode.shellBadge}</span>
        <span className="show-sm">{t.researchMode.chip}</span>
      </span>
    );
  return DATA_MODE === "demo" ? <span className="demo-badge">{t.common.demoBadge}</span> : null;
}

function NavItem({ to, icon, children, count }: { to: string; icon: ReactNode; children: ReactNode; count?: number }) {
  return (
    <NavLink to={to}>
      {icon}
      <span>{children}</span>
      {!!count && (
        <span className="count" aria-label={`${count}`}>
          {count}
        </span>
      )}
    </NavLink>
  );
}

export function AppShell() {
  const t = useT();
  const loc = useLocation();
  const [open, setOpen] = useState(false);
  const flags = useAnomalies();
  const openFlags =
    flags.data?.items.filter((f) => f.review_state === "open" || f.review_state === "in_review").length ?? 0;
  const full = loc.pathname.startsWith("/app/explorer");
  // Experimental research mode shows real research products: the synthetic-data banner must not apply.
  const research = full && new URLSearchParams(loc.search).get("mode") === "research";
  useEffect(() => setOpen(false), [loc.pathname]);
  return (
    <div className="shell">
      <a className="skip" href="#main">
        {t.common.skip}
      </a>
      <header className="topbar">
        <button
          className="icon-btn menu-btn"
          aria-label={t.common.menu}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <Menu size={18} />
        </button>
        <Link to="/" className="brand">
          <Mark size={22} />
          <span>VAIS GeoAI</span>
        </Link>
        <span className="muted small hide-sm">{t.common.tagline}</span>
        <span className="spacer" />
        <DemoBadge research={research} />
        <LocaleSwitch />
        <ThemeToggle />
      </header>
      {research ? (
        <div className="banner banner-research" role="note" data-testid="research-shell-banner">
          <strong>{t.researchMode.shellBadge}:</strong> {t.researchMode.shellBanner}
        </div>
      ) : (
        DATA_MODE === "demo" && (
          <div className="banner" role="note">
            <strong>{t.common.demoBadge}:</strong> {t.common.demoBanner}
          </div>
        )
      )}
      <nav className={`sidebar${open ? " open" : ""}`} aria-label="Workspace">
        <div className="group">{t.nav.groupMonitor}</div>
        <NavItem to="/app/overview" icon={<LayoutDashboard size={16} />}>
          {t.nav.overview}
        </NavItem>
        <NavItem to="/app/explorer" icon={<MapIcon size={16} />}>
          {t.nav.explorer}
        </NavItem>
        <NavItem to="/app/review" icon={<Flag size={16} />} count={openFlags}>
          {t.nav.review}
        </NavItem>
        <div className="group">{t.nav.groupAnalyse}</div>
        <NavItem to="/app/deformation" icon={<Activity size={16} />}>
          {t.nav.deformation}
        </NavItem>
        <NavItem to="/app/optical" icon={<Waves size={16} />}>
          {t.nav.optical}
        </NavItem>
        <NavItem to="/app/research" icon={<BookOpen size={16} />}>
          {t.nav.research}
        </NavItem>
        <div className="group">{t.nav.groupData}</div>
        <NavItem to="/app/acquisitions" icon={<Satellite size={16} />}>
          {t.nav.acquisitions}
        </NavItem>
        <NavItem to="/app/processing" icon={<ServerCog size={16} />}>
          {t.nav.processing}
        </NavItem>
        <NavItem to="/app/reports" icon={<FileText size={16} />}>
          {t.nav.reports}
        </NavItem>
        <NavItem to="/app/settings" icon={<Cog size={16} />}>
          {t.nav.settings}
        </NavItem>
      </nav>
      <main id="main" className={`main${full ? " full" : ""}`} tabIndex={-1}>
        <Outlet />
      </main>
      <nav className="tabbar" aria-label={t.common.mobileNav}>
        <NavLink to="/app/overview">
          <LayoutDashboard size={18} aria-hidden />
          {t.nav.overview}
        </NavLink>
        <NavLink to="/app/explorer">
          <MapIcon size={18} aria-hidden />
          {t.nav.explorerShort}
        </NavLink>
        <NavLink to="/app/review">
          <Flag size={18} aria-hidden />
          {t.nav.reviewShort}
          {openFlags > 0 && <span className="sr-only">({openFlags})</span>}
        </NavLink>
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <Menu size={18} aria-hidden />
          {t.common.menu}
        </button>
      </nav>
    </div>
  );
}

export function PublicLayout() {
  const t = useT();
  return (
    <div className="pub">
      <a className="skip" href="#main">
        {t.common.skip}
      </a>
      <header className="pub-nav">
        <Link to="/" className="brand">
          <Mark size={24} />
          <span>VAIS GeoAI</span>
        </Link>
        <nav aria-label="Primary">
          <a href="/#capabilities">{t.landing.capabilitiesTitle}</a>
          <a href="/#limits">{t.landing.notTitle}</a>
          <Link to="/research">{t.nav.research}</Link>
          <a href="/#pilot">{t.landing.pilotTitle}</a>
        </nav>
        <span className="spacer" />
        <LocaleSwitch />
        <ThemeToggle />
        <Link className="btn btn-primary" to="/app/overview">
          {t.nav.openPlatform}
        </Link>
      </header>
      <main id="main" className="pub-main" tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="pub-foot">
        <span>{t.landing.footer}</span>
        <a href="https://vaislabs.com">vaislabs.com</a>
        <span>{t.landing.dataSources}</span>
      </footer>
    </div>
  );
}
