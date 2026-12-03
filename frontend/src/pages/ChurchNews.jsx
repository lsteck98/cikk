import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { FileText } from "lucide-react";

const labels = {
  en: {
    locale: "en-MY", title: "Title", download: "Download", issue: (number) => `Issue ${number}`,
    loading: "Loading Church News…", empty: "No issues are available in English.", error: "Could not load Church News.",
    unavailable: "PDF unavailable",
  },
  zh: {
    locale: "zh-Hant-MY", title: "標題", download: "下載", issue: (number) => `第 ${number} 期`,
    loading: "載入召會通訊中…", empty: "目前沒有中文版通訊。", error: "無法載入召會通訊。",
    unavailable: "PDF 無法下載",
  },
  bm: {
    locale: "ms-MY", title: "Tajuk", download: "Muat Turun", issue: (number) => `Isu ${number}`,
    loading: "Sedang memuatkan buletin gereja…", empty: "Tiada isu dalam Bahasa Melayu.", error: "Buletin gereja tidak dapat dimuatkan.",
    unavailable: "PDF tidak tersedia",
  },
};

export default function ChurchNews() {
  const { lang } = useParams();
  return <NewsList key={lang} lang={lang} />;
}

function NewsList({ lang }) {
  const { t } = useTranslation(undefined, { lng: lang });
  const copy = labels[lang];
  const [issues, setIssues] = useState(null);
  const [failed, setFailed] = useState(false);
  const api = `/api/church-news/${lang}`;

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(api, { signal: controller.signal });
        if (!response.ok) throw new Error("Could not load news");
        const data = await response.json();
        if (!controller.signal.aborted) setIssues(data);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    load();
    return () => controller.abort();
  }, [api]);

  const months = new Map();
  for (const issue of issues ?? []) {
    const month = issue.date.slice(0, 7);
    if (!months.has(month)) months.set(month, []);
    months.get(month).push(issue);
  }
  const monthFormat = new Intl.DateTimeFormat(copy.locale, { month: "long", year: "numeric", timeZone: "UTC" });
  const issueFormat = new Intl.DateTimeFormat(copy.locale, { day: "2-digit", month: "short", timeZone: "UTC" });
  const fileLabel = `${lang.toUpperCase()}.pdf`;

  return (
    <section aria-labelledby="church-news-title" className="bg-[#f7f8fc] px-4 py-12 text-slate-700 sm:px-6 sm:py-16">
      <div className="mx-auto max-w-3xl">
        <header className="mb-8 border-b border-slate-200 pb-8 text-center sm:mb-10 sm:pb-10">
          <h1 id="church-news-title" className="page-title">{t("churchNews")}</h1>
        </header>

        {failed && <p role="alert">{copy.error}</p>}
        {!issues && !failed && <p role="status">{copy.loading}</p>}
        {issues?.length === 0 && <p>{copy.empty}</p>}
        {months.size > 0 && (
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr>
                  <th scope="col" className="border-b border-slate-200 px-4 py-3 font-semibold">{copy.title}</th>
                  <th scope="col" className="border-b border-slate-200 px-4 py-3 text-right font-semibold">{copy.download}</th>
                </tr>
              </thead>
              {[...months].map(([month, entries]) => (
                <tbody key={month}>
                  <tr>
                    <th scope="rowgroup" colSpan={2} className="border-b border-slate-200 bg-[#eef3ee] px-4 py-3 font-semibold text-[#216b34]">
                      {monthFormat.format(new Date(`${month}-01`))}
                    </th>
                  </tr>
                  {entries.map(({ id, issue, date, available }) => (
                    <tr key={id} className="border-b border-slate-200">
                      <th scope="row" className="px-4 py-3 text-sm font-semibold sm:text-base">
                        {copy.issue(issue)}{" "}
                        <time dateTime={date} className="font-normal text-slate-700">({issueFormat.format(new Date(date))})</time>
                      </th>
                      <td className="px-4 py-3 text-right text-sm sm:text-base">
                        {available ? (
                          <a href={`${api}/${id}/pdf?view=1`} target="_blank" rel="noopener"
                            className="inline-flex items-center gap-1 whitespace-nowrap font-semibold text-blue-800 hover:underline">
                            <FileText size={16} aria-hidden="true" />{fileLabel}
                          </a>
                        ) : <span className="text-slate-500">{copy.unavailable}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
