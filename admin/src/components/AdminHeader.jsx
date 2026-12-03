import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { UserCircle, ExternalLink } from "lucide-react";

const publicSiteOrigin =
  import.meta.env.VITE_PUBLIC_SITE_URL || (import.meta.env.DEV
    ? `${window.location.protocol}//${window.location.hostname}:5173`
    : "");
const publicSiteBase = publicSiteOrigin.replace(/\/+$/, "");

export default function AdminHeader({ lang }) {
  const [name, setName] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    async function loadName() {
      try {
        const response = await fetch("/api/account/me", { signal: controller.signal });
        const account = response.ok ? await response.json() : null;
        if (!controller.signal.aborted) setName(account?.isAdmin ? account.name : "");
      } catch {
        if (!controller.signal.aborted) setName("");
      }
    }
    loadName();
    return () => controller.abort();
  }, []);

  return (
    <header className="sticky top-0 z-50 flex h-12 items-center justify-between bg-[#1e2b50] text-white shadow-sm">
      <Link
        to={`/${lang}/admin`}
        className="flex h-full shrink-0 items-center px-3 text-base font-semibold tracking-wide lg:w-56 lg:px-5 lg:text-lg"
      >
        Church in KK
      </Link>

      <div className="flex h-full items-center gap-3 px-3 text-sm sm:gap-6 sm:px-6">
        <a
          href={`${publicSiteBase}/${lang}`}
          className="flex items-center gap-2 transition-colors hover:text-gray-300"
        >
          <ExternalLink size={15} aria-hidden="true" />
          <span>User Page</span>
        </a>

        <div className="flex items-center gap-2 border-l border-white/20 pl-3 sm:pl-5">
          <UserCircle size={19} aria-hidden="true" />
          <span className="sr-only font-medium sm:not-sr-only">{name || "Administrator"}</span>
        </div>
      </div>
    </header>
  );
}
