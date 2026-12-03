import { useEffect, useRef, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

export default function MainLayout() {
  const { pathname } = useLocation();
  const [session, setSession] = useState({ account: null, checkedPath: null, error: false });
  const pendingCheck = useRef(null);

  function clearAccount() {
    pendingCheck.current?.abort();
    setSession({ account: null, checkedPath: pathname, error: false });
  }

  useEffect(() => {
    async function refreshAccount() {
      pendingCheck.current?.abort();
      const controller = new AbortController();
      pendingCheck.current = controller;

      try {
        const response = await fetch("/api/account/me", { signal: controller.signal });
        if (!response.ok && response.status !== 401) throw new Error("Could not check session");
        const account = response.ok ? await response.json() : null;
        if (!controller.signal.aborted) setSession({ account, checkedPath: pathname, error: false });
      } catch {
        if (!controller.signal.aborted) setSession({ account: null, checkedPath: pathname, error: true });
      }
    }

    refreshAccount();
    window.addEventListener("focus", refreshAccount);
    return () => {
      window.removeEventListener("focus", refreshAccount);
      pendingCheck.current?.abort();
    };
  }, [pathname]);

  const accountContext = {
    account: session.account,
    sessionReady: session.checkedPath === pathname,
    sessionError: session.error,
    clearAccount,
  };

  return (
    <div className="flex min-h-screen flex-col bg-white text-gray-800">
      <Navbar account={session.account} onSignOut={clearAccount} />

      <main className="flex-1">
        <Outlet context={accountContext} />
      </main>

      <Footer />
    </div>
  );
}
