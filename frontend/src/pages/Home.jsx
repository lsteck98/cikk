import { useEffect, useState } from "react";
import { Link, useOutletContext, useParams } from "react-router-dom";
import { ArrowRight, BookOpen, CalendarDays, FileText, Newspaper } from "lucide-react";
import { useTranslation } from "react-i18next";
import ReadingTextSize from "../components/ReadingTextSize";

const copy = {
  en: { locale: "en-MY", login: "Sign in to view these sections", latest: "Latest Posts", read: "Continue reading", issue: "Issue", unavailable: "PDF unavailable", empty: "Nothing published yet.", loading: "Loading…", error: "Could not load this section." },
  zh: { locale: "zh-Hant-MY", login: "登入後查看這些內容", latest: "最新文章", read: "繼續閱讀", issue: "期刊", unavailable: "PDF 無法下載", empty: "目前沒有已發布的內容。", loading: "載入中…", error: "無法載入此區塊。" },
  bm: { locale: "ms-MY", login: "Log masuk untuk melihat bahagian ini", latest: "Siaran Terkini", read: "Teruskan membaca", issue: "Isu", unavailable: "PDF tidak tersedia", empty: "Tiada siaran diterbitkan.", loading: "Sedang memuatkan…", error: "Bahagian ini tidak dapat dimuatkan." },
};

function usePublicData(url) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error("Request failed");
        const data = await response.json();
        if (!controller.signal.aborted) setResult({ url, data });
      } catch {
        if (!controller.signal.aborted) setResult({ url, error: true });
      }
    }
    load();
    return () => controller.abort();
  }, [url]);
  return result?.url === url ? result : {};
}

function previewText(value) {
  if (!value) return "";
  const template = document.createElement("template");
  template.innerHTML = value;
  return template.content.textContent;
}

function SideSection({ icon: Icon, title, to, children }) {
  return (
    <section>
      <h2 className="border-b border-[#304780] pb-2 text-lg font-semibold text-[#1e2b50]">
        <Link to={to} className="inline-flex items-center gap-2 hover:underline"><Icon size={17} aria-hidden="true" />{title}</Link>
      </h2>
      <div className="pt-3 text-base">{children}</div>
    </section>
  );
}

export default function Home() {
  const { lang } = useParams();
  return <HomeContent key={lang} lang={lang} />;
}

function HomeContent({ lang }) {
  const { t } = useTranslation(undefined, { lng: lang });
  const labels = copy[lang];
  const { account, sessionReady } = useOutletContext();
  const canRead = sessionReady && Boolean(account);
  const base = `/${lang}`;
  const postsLang = lang === "bm" ? "en" : lang;
  const newsApi = `/api/church-news/${lang}`;
  const result = usePublicData(`/api/home/${lang}`);
  const messages = result.data?.posts ?? [];
  const featured = messages[0];
  const preview = previewText(featured?.preview);
  const issue = result.data?.news;
  const openEvents = result.data?.events;
  const format = new Intl.DateTimeFormat(labels.locale, { dateStyle: "medium", timeZone: "UTC" });
  const date = (value) => value && value !== "0000-00-00" ? format.format(new Date(value)) : "";

  function notice(result) {
    return result.error ? <p role="alert">{labels.error}</p>
      : result.data ? <p>{labels.empty}</p> : <p role="status">{labels.loading}</p>;
  }

  return (
    <div className="bg-[#f7f8fc] px-4 py-10 text-slate-700 sm:px-6 sm:py-12 lg:px-8">
      <div className="mx-auto grid max-w-7xl items-start gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          {featured ? (
            <article className="space-y-4">
              <p lang={postsLang} className="font-medium text-[#304780]">{featured.meeting}</p>
              <h1 lang={postsLang} className="text-center text-2xl font-semibold text-[#1e2b50]">{featured.title}</h1>
              {preview && (
                <ReadingTextSize lang={lang} toolbarClassName="mb-3 justify-end">
                  {(textSize) => (
                    <div className="text-base sm:text-lg">
                      <p lang={postsLang} className="leading-relaxed" style={{ fontSize: `${textSize}%` }}>{preview}</p>
                    </div>
                  )}
                </ReadingTextSize>
              )}
              <Link to={`/${postsLang}${featured.path}`} className="inline-flex items-center gap-2 font-semibold text-blue-800 hover:underline">
                {labels.read}<ArrowRight size={17} aria-hidden="true" />
              </Link>
            </article>
          ) : notice(result)}
        </section>

        <aside className="space-y-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <SideSection title={t("churchNews")} to={base + "/church-news"} icon={Newspaper}>
            {issue ? (
              <div className="space-y-2">
                <p><Link to={base + "/church-news"} className="font-semibold hover:underline">{labels.issue} {issue.issue}</Link>{" "}
                  <time dateTime={issue.date}>({date(issue.date)})</time></p>
                {issue.available && canRead ? (
                  <a href={`${newsApi}/${issue.id}/pdf?view=1`} target="_blank" rel="noopener" className="inline-flex items-center gap-1 font-semibold text-blue-800 hover:underline">
                    <FileText size={15} aria-hidden="true" />{lang.toUpperCase()}.pdf
                  </a>
                ) : issue.available ? (
                  <Link to={base + "/church-news"} className="inline-flex items-center gap-1 font-semibold text-blue-800 hover:underline">
                    <FileText size={15} aria-hidden="true" />{lang.toUpperCase()}.pdf
                  </Link>
                ) : <p className="text-slate-500">{labels.unavailable}</p>}
              </div>
            ) : notice(result)}
          </SideSection>

          <SideSection title={t("events")} to={base + "/events"} icon={CalendarDays}>
            {openEvents?.length ? (
              <ul className="space-y-3">
                {openEvents.map((event) => (
                  <li key={event.id}><Link to={`${base}/events/${event.id}`} className="font-medium text-emerald-900 hover:underline">{event.title}</Link></li>
                ))}
              </ul>
            ) : notice(result)}
          </SideSection>

          <SideSection title={labels.latest} to={`/${postsLang}/service-perfecting`} icon={BookOpen}>
            {messages.length ? (
              <ul className="divide-y divide-slate-200">
                {messages.slice(0, 3).map((message) => (
                  <li key={message.id} className="space-y-1 py-3 first:pt-0 last:pb-0">
                    {date(message.date) && <time dateTime={message.date} className="text-sm text-slate-500">{date(message.date)}</time>}
                    <p lang={postsLang}>{message.meeting}</p>
                    <Link to={`/${postsLang}${message.path}`} lang={postsLang} className="font-semibold text-blue-800 hover:underline">{message.title}</Link>
                  </li>
                ))}
              </ul>
            ) : notice(result)}
          </SideSection>
        </aside>
      </div>
    </div>
  );
}
