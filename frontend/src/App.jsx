import { Routes, Route, Navigate, Outlet, useOutletContext } from "react-router-dom";
import { useEffect } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";

import MainLayout from "./layouts/MalnLayout";

import Account, { Login, Register } from "./pages/Account";
import Home from "./pages/Home";
import Beliefs from "./pages/Beliefs";
import ChurchNews from "./pages/ChurchNews";
import Events from "./pages/Events";
import ServicePerfecting from "./pages/ServicePerfecting";
import Offering from "./pages/Offering";
import Contact from "./pages/Contact";

const supportedLanguages = ["en", "zh", "bm"];

function LanguageLayout() {
  const { lang } = useParams();
  const { i18n } = useTranslation();

  useEffect(() => {
    if (supportedLanguages.includes(lang)) {
      i18n.changeLanguage(lang);
      document.documentElement.lang =
        lang === "zh" ? "zh-Hant" : lang === "bm" ? "ms" : "en";
    }
  }, [lang, i18n]);

  if (!supportedLanguages.includes(lang)) {
    return <Navigate to="/en" replace />;
  }

  return <MainLayout />;
}

function RequireAccount() {
  const { lang } = useParams();
  const session = useOutletContext();

  if (session.sessionReady && !session.sessionError && !session.account) {
    return <Navigate to={`/${lang}/login`} replace />;
  }
  if (!session.sessionReady || session.sessionError) {
    const copy = {
      en: ["Checking sign-in…", "Could not check your sign-in. Please refresh and try again."],
      zh: ["正在確認登入狀態…", "無法確認登入狀態，請重新載入頁面。"],
      bm: ["Sedang menyemak log masuk…", "Log masuk tidak dapat disemak. Sila muat semula halaman."],
    }[lang];
    return <p className="mx-auto max-w-7xl px-4 py-12 text-center" role={session.sessionError ? "alert" : "status"}>
      {copy[session.sessionError ? 1 : 0]}
    </p>;
  }

  return <Outlet context={session} />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/en" replace />} />
      <Route path="/login" element={<Navigate to="/en/login" replace />} />
      <Route path="/register" element={<Navigate to="/en/register" replace />} />

      <Route path="/:lang" element={<LanguageLayout />}>
        <Route index element={<Home />} />
        <Route path="beliefs" element={<Beliefs />} />
        <Route element={<RequireAccount />}>
          <Route path="church-news" element={<ChurchNews />} />
          <Route path="events" element={<Events />} />
          <Route path="events/:id" element={<Events />} />
          <Route path="service-perfecting" element={<ServicePerfecting />} />
          <Route path="service-perfecting/:id" element={<ServicePerfecting />} />
          <Route path="service-perfecting/:id/:messageId" element={<ServicePerfecting />} />
          <Route path="offering" element={<Offering />} />
        </Route>
        <Route path="contact" element={<Contact />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="account" element={<Account />} />
      </Route>

      <Route path="*" element={<Navigate to="/en" replace />} />
    </Routes>
  );
}
