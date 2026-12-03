import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, BookText } from "lucide-react";
import { useTranslation } from "react-i18next";
import ReadingTextSize from "../components/ReadingTextSize";

const pageText = {
  en: {
    loading: "Loading…", unavailable: "Could not load Service Perfecting posts.",
    empty: "No posts are available.", missing: "This post is unavailable.", back: "Back to Service Perfecting", read: "Read",
  },
  zh: {
    loading: "載入中…", unavailable: "無法載入事奉成全聚會。",
    empty: "目前沒有已發布的內容。", missing: "此內容目前無法查看。", back: "返回事奉成全", read: "閱讀",
  },
  bm: {
    loading: "Sedang memuatkan…", unavailable: "Siaran Penyempurnaan Pelayanan tidak dapat dimuatkan.",
    empty: "Tiada siaran tersedia.", missing: "Siaran ini tidak tersedia.", back: "Kembali ke Penyempurnaan Pelayanan", read: "Baca",
  },
};
const locales = { en: "en-GB", zh: "zh-Hant", bm: "ms-MY" };

export default function ServicePerfecting() {
  const { lang, id, messageId } = useParams();
  return <Posts key={`${lang}/${id ?? ""}/${messageId ?? ""}`} lang={lang} id={id} messageId={messageId} />;
}

function Posts({ lang, id, messageId }) {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const copy = pageText[lang] ?? pageText.en;
  const path = [id, messageId].filter(Boolean).map(encodeURIComponent).join("/");
  const endpoint = `/api/service-perfecting${path ? `/${path}` : ""}?${new URLSearchParams({ lang })}`;

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(endpoint, { signal: controller.signal });
        if (!response.ok) {
          setError(response.status === 404 ? copy.missing : copy.unavailable);
          return;
        }
        setData(await response.json());
      } catch {
        if (!controller.signal.aborted) setError(copy.unavailable);
      }
    }
    load();
    return () => controller.abort();
  }, [endpoint, copy]);

  function displayDate(date) {
    if (!date || date === "0000-00-00") return null;
    return <time dateTime={date} className="text-sm text-slate-600">
      {new Date(`${date}T00:00:00`).toLocaleDateString(locales[lang], { dateStyle: "long" })}
    </time>;
  }

  return (
    <section aria-labelledby="service-perfecting-title" className="bg-[#f7f8fc] text-slate-700">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <header className="relative mb-8 border-b border-slate-200 pb-8 text-center sm:mb-10 sm:pb-10">
          {id && (
            <Link
              to={`/${lang}/service-perfecting`}
              aria-label={copy.back}
              title={copy.back}
              className="absolute top-0 left-0 inline-flex size-10 items-center justify-center rounded-full border border-slate-200 bg-white text-[#1e2b50] shadow-sm transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500"
            >
              <ArrowLeft size={20} aria-hidden="true" />
            </Link>
          )}
          <h1 id="service-perfecting-title" className={`page-title ${id ? "px-12" : ""}`}>
            {id && data ? data.name : t("servicePerfecting")}
          </h1>
        </header>
        {error && <p role="alert">{error}</p>}
        {!error && data === null && <p role="status">{copy.loading}</p>}
        {!id && data?.length === 0 && <p>{copy.empty}</p>}
        {!id && data?.length > 0 && (
          <ul className="overflow-hidden rounded-sm border border-slate-200">
            {data.map((post) => (
              <li key={post.id}>
                <h2 className="bg-[#e9eee5] px-3 py-3 font-semibold text-[#365b21] sm:px-4">
                  {post.name}
                </h2>
                <ul className="divide-y divide-slate-200">
                  {post.messages.map((message) => (
                    <li key={message.id} className="flex items-center justify-between gap-4 bg-white px-3 py-3 sm:px-4">
                      <span className="min-w-0 wrap-break-word">{message.title}</span>
                      <Link
                        to={`/${lang}/service-perfecting/${post.id}/${message.id}`}
                        aria-label={`${copy.read} — ${message.title}`}
                        className="inline-flex shrink-0 items-center gap-1.5 text-[#a31c24] hover:underline"
                      >
                        <BookText size={16} aria-hidden="true" />
                        {copy.read}
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
        {id && data && (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-8">
            {displayDate(data.date)}
            <ReadingTextSize lang={lang} toolbarClassName="mt-4">
              {(textSize) => data.messages.map((message) => (
              <article key={message.id} className="mt-6 border-t border-slate-200 pt-5">
                <h2 className="mb-3 text-xl font-semibold text-slate-900">{message.title}</h2>
                <div
                  className="service-perfecting-message overflow-x-auto leading-relaxed wrap-break-word [&_a]:text-sky-800 [&_a]:underline [&_img]:max-w-full [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:ps-6 [&_p]:my-3 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:ps-6"
                  style={{ fontSize: `${textSize}%` }}
                  dangerouslySetInnerHTML={{ __html: message.content }}
                />
              </article>
              ))}
            </ReadingTextSize>
          </div>
        )}
      </div>
    </section>
  );
}
