import { useState } from "react";
import { NavLink, useParams, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Home, LogOut, Menu, UserRound, X } from "lucide-react";

const adminSiteOrigin = import.meta.env.VITE_ADMIN_SITE_URL || (import.meta.env.DEV
  ? `${window.location.protocol}//${window.location.hostname}:5174`
  : "");
const adminSiteBase = adminSiteOrigin.replace(/\/+$/, "");

const languages = [
  { code: "en", label: "English" },
  { code: "zh", label: "中文" },
  { code: "bm", label: "BM" },
];

export default function Navbar({ account, onSignOut }) {
  const { lang = "en" } = useParams();
  const { t } = useTranslation(undefined, { lng: lang });
  const location = useLocation();
  const [openPath, setOpenPath] = useState(null);
  const menuOpen = openPath === location.pathname;

  const navigate = useNavigate();
  const [accountMenuPath, setAccountMenuPath] = useState(null);
  const accountMenuOpen = accountMenuPath === location.pathname;
  const showAccountMenu = () => setAccountMenuPath(location.pathname);
  const hideAccountMenu = () => setAccountMenuPath(null);
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState(false);

  async function logout() {
    setSigningOut(true);
    setLogoutError(false);
    try {
      const response = await fetch("/api/account/logout", { method: "POST" });
      if (!response.ok) throw new Error("Could not sign out");
      onSignOut();
      hideAccountMenu();
      navigate(`/${lang}/login`, { replace: true });
    } catch {
      setLogoutError(true);
    } finally {
      setSigningOut(false);
    }
  }

  const navItems = [
    { label: t("home", { defaultValue: "Home" }), path: "", icon: true },
    { label: t("beliefs"), path: "beliefs" },
    { label: t("churchNews"), path: "church-news" },
    { label: t("events"), path: "events" },
    { label: t("servicePerfecting"), path: "service-perfecting" },
    { label: t("offering"), path: "offering" },
    { label: t("contact"), path: "contact" },
  ];

  const switchLanguage = (newLang) => {
    const segments = location.pathname.split("/");
    segments[1] = newLang;
    return `${segments.join("/")}${location.search}${location.hash}`;
  };

  return (
    <header className="relative z-20 w-full bg-white shadow-[0_4px_24px_-12px_rgba(30,43,80,0.2)]">
      <div className="bg-[#1e2b50] text-white">
        <div className="mx-auto flex min-h-11 max-w-7xl items-center justify-end gap-2 px-4 text-sm leading-5 font-medium sm:gap-3 sm:px-6 lg:px-8">
          <nav aria-label="Language" className="flex shrink-0 items-center gap-1">
            {languages.map(({ code, label }) => (
              <NavLink
                key={code}
                to={switchLanguage(code)}
                aria-current={lang === code ? "true" : undefined}
                onClick={() => setOpenPath(null)}
                className={`inline-flex h-8 items-center rounded-md px-1.5 transition-colors sm:px-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                  lang === code
                    ? "bg-white/15 text-white"
                    : "text-slate-100 hover:bg-white/10 hover:text-white"
                }`}
              >
                {label}
              </NavLink>
            ))}
          </nav>
          <span aria-hidden="true" className="h-3 w-px shrink-0 bg-white/35" />
          <div className="flex min-w-0 self-stretch">
            {account ? (
              <div
                className="relative flex min-w-0 items-center"
                onPointerEnter={(event) => { if (event.pointerType === "mouse") showAccountMenu(); }}
                onPointerLeave={(event) => {
                  const focusedOption = event.currentTarget.querySelector("#account-navigation")?.contains(document.activeElement);
                  if (event.pointerType === "mouse" && !focusedOption) hideAccountMenu();
                }}
                onBlur={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget)) hideAccountMenu();
                }}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    hideAccountMenu();
                    event.currentTarget.querySelector("button")?.focus();
                  }
                }}
              >
                <button
                  type="button"
                  aria-expanded={accountMenuOpen}
                  aria-controls="account-navigation"
                  onClick={(event) => {
                    if (accountMenuOpen && event.nativeEvent.pointerType !== "mouse") hideAccountMenu();
                    else showAccountMenu();
                  }}
                  className="flex h-8 max-w-full cursor-pointer items-center hover:text-violet-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <span className="truncate">{account.name}</span>
                </button>
                <div id="account-navigation" hidden={!accountMenuOpen}
                  className="absolute top-full right-0 min-w-36 rounded-b border border-slate-200 bg-white py-1 text-slate-700 shadow-md">
                  {account.isAdmin && (
                    <a
                      href={`${adminSiteBase}/${lang}/admin`}
                      className="block whitespace-nowrap px-3 py-2 hover:bg-slate-100"
                    >
                      {t("accountMenu.admin")}
                    </a>
                  )}
                  <NavLink
                    to={`/${lang}/account`}
                    onClick={hideAccountMenu}
                    className="flex items-center gap-2 whitespace-nowrap px-3 py-2 hover:bg-slate-100"
                  >
                    <UserRound size={14} aria-hidden="true" />
                    {t("accountMenu.account")}
                  </NavLink>
                  <button type="button" onClick={logout} disabled={signingOut}
                    className="flex w-full items-center gap-2 whitespace-nowrap px-3 py-2 text-left hover:bg-slate-100 disabled:opacity-60">
                    <LogOut size={14} aria-hidden="true" />
                    {t("accountMenu.logout")}
                  </button>
                  {logoutError && <p role="alert" className="px-3 py-1 text-xs text-red-700">{t("accountMenu.logoutFailed")}</p>}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 sm:gap-4">
                <NavLink to={`/${lang}/login`} className="inline-flex h-8 items-center whitespace-nowrap rounded text-slate-300 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                  {t("login")}
                </NavLink>
                <NavLink to={`/${lang}/register`} className="inline-flex h-8 items-center whitespace-nowrap rounded text-white transition-colors hover:text-violet-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                  {t("register")}
                </NavLink>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="mx-auto flex min-h-20 max-w-7xl items-center justify-between gap-5 px-4 py-3 sm:px-6 lg:px-8">
        <NavLink
          to={`/${lang}`}
          onClick={() => setOpenPath(null)}
          className="group rounded-sm text-[#1e2b50] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2915a5]"
        >
          <span className="block whitespace-nowrap font-serif text-[clamp(0.7rem,3vw,1.875rem)] font-semibold leading-tight tracking-wide transition-colors group-hover:text-[#2915a5]">
            {t("churchName")}
          </span>
        </NavLink>
        <button
          type="button"
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={menuOpen}
          aria-controls="main-navigation"
          onClick={() => setOpenPath(menuOpen ? null : location.pathname)}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-[#1e2b50] transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2915a5] md:hidden"
        >
          {menuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
      </div>

      <nav
        id="main-navigation"
        aria-label="Main navigation"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setOpenPath(null);
            document.querySelector('[aria-controls="main-navigation"]')?.focus();
          }
        }}
        className={`${menuOpen ? "block" : "hidden"} border-t border-slate-100 bg-[#fafafe] md:block`}
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-3 sm:px-6 md:flex-row md:flex-wrap md:items-center md:gap-2 md:py-2 lg:px-8">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={`/${lang}${item.path ? `/${item.path}` : ""}`}
              end
              onClick={() => setOpenPath(null)}
              className={({ isActive }) =>
                `inline-flex min-h-11 items-center gap-2 rounded-lg px-4 py-2.5 text-[15px] leading-5 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2915a5] ${
                  isActive
                    ? "bg-[#eeebfa] text-[#2915a5]"
                    : "text-slate-600 hover:bg-slate-100 hover:text-[#2915a5]"
                }`
              }
            >
              {item.icon && <Home size={17} strokeWidth={1.8} aria-hidden="true" />}
              {item.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </header>
  );
}
