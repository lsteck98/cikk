import { useEffect, useState } from "react";
import { Link, useNavigate, useOutletContext, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";

const text = {
  en: {
    table: { date: "Date", event: "Events", registration: "Registration Status", payment: "Payment Status", open: "Open", closed: "Closed", pending: "Processing", registered: "Registered", rejected: "Rejected", unpaid: "Unpaid", processing: "Processing", paid: "Paid" },
    open: "Registration open", closed: "Registration closed", loading: "Loading events…",
    empty: "There are no upcoming events.", failed: "Could not load this page. Please try again.", missing: "This event is unavailable.",
    back: "Back to Upcoming Events", fee: "Registration fee", login: "Sign in to register", register: "Register", sending: "Submitting…",
    language: "Language", training: "Training option", full: "Full-time", part: "Part-time", package: "Registration option",
    choose: "Choose an option", ic: "IC or Passport Number",
    pending: "Registration submitted. It is waiting for acceptance.", registered: "You are registered for this event.",
    rejected: "Your registration for this event was rejected.", existing: "You have already submitted a registration.",
    eligibility: "You are not eligible to register for this event.", invalid: "Check your registration details and try again.",
  },
  zh: {
    table: { date: "日期", event: "活動", registration: "報名狀態", payment: "付款狀態", open: "開放", closed: "已截止", pending: "處理中", registered: "已報名", rejected: "未獲接受", unpaid: "未付款", processing: "處理中", paid: "已付款" },
    open: "開放報名", closed: "報名已截止", loading: "載入活動中…",
    empty: "目前沒有即將舉行的活動。", failed: "無法載入頁面，請稍後再試。", missing: "此活動目前無法查看。",
    back: "返回即將舉行的活動", fee: "報名費", login: "登入後報名", register: "報名", sending: "送出中…",
    language: "語言", training: "訓練選項", full: "全時間", part: "部分時間", package: "報名選項",
    choose: "請選擇", ic: "身分證或護照號碼",
    pending: "報名已送出，正在等待確認。", registered: "您已報名參加此活動。",
    rejected: "您的報名未獲接受。", existing: "您已送出此活動的報名。",
    eligibility: "您不符合此活動的報名資格。", invalid: "請檢查報名資料後再試。",
  },
  bm: {
    table: { date: "Tarikh", event: "Acara", registration: "Status Pendaftaran", payment: "Status Bayaran", open: "Dibuka", closed: "Ditutup", pending: "Dalam proses", registered: "Berdaftar", rejected: "Ditolak", unpaid: "Belum dibayar", processing: "Dalam proses", paid: "Dibayar" },
    open: "Pendaftaran dibuka", closed: "Pendaftaran ditutup", loading: "Sedang memuatkan acara…",
    empty: "Tiada acara akan datang.", failed: "Halaman ini tidak dapat dimuatkan. Sila cuba lagi.", missing: "Acara ini tidak tersedia.",
    back: "Kembali ke acara akan datang", fee: "Yuran pendaftaran", login: "Log masuk untuk mendaftar", register: "Daftar", sending: "Sedang menghantar…",
    language: "Bahasa", training: "Pilihan latihan", full: "Sepenuh masa", part: "Separuh masa", package: "Pilihan pendaftaran",
    choose: "Pilih satu pilihan", ic: "Nombor kad pengenalan atau pasport",
    pending: "Pendaftaran dihantar dan sedang menunggu penerimaan.", registered: "Anda telah berdaftar untuk acara ini.",
    rejected: "Pendaftaran anda untuk acara ini telah ditolak.", existing: "Anda telah menghantar pendaftaran.",
    eligibility: "Anda tidak layak mendaftar untuk acara ini.", invalid: "Semak maklumat pendaftaran dan cuba lagi.",
  },
};
const locales = { en: "en-MY", zh: "zh-Hant-MY", bm: "ms-MY" };
const languages = [["en", "English"], ["zh", "中文"], ["bm", "Bahasa Melayu"]];
const cardClass = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7";
const inputClass = "mt-2 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base font-normal text-slate-800";
const buttonClass = "inline-flex items-center justify-center gap-2 rounded-xl bg-[#1e2b50] px-4 py-2.5 font-semibold text-white transition hover:bg-[#2d3e6b] disabled:opacity-60";

function dateRange(event, lang) {
  const format = new Intl.DateTimeFormat(locales[lang], { dateStyle: "long", timeZone: "UTC" });
  const start = format.format(new Date(event.from));
  return event.to === event.from ? start : `${start} – ${format.format(new Date(event.to))}`;
}

function currency(amount, lang) {
  return new Intl.NumberFormat(locales[lang], { style: "currency", currency: "MYR" }).format(amount);
}

function Status({ open, copy }) {
  return <span className={`inline-block rounded-full px-3 py-1 text-sm font-medium ${open ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-700"}`}>
    {open ? copy.open : copy.closed}
  </span>;
}

export default function Events() {
  const { lang, id } = useParams();
  const { account } = useOutletContext();
  return <EventPage key={`${lang}/${id ?? ""}`} lang={lang} id={id} signedInId={account?.id} />;
}

function EventPage({ lang, id, signedInId }) {
  const { t } = useTranslation(undefined, { lng: lang });
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const copy = text[lang];
  const base = `/${lang}/events`;

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const endpoint = `/api/account/events${id ? `/${encodeURIComponent(id)}` : ""}?${new URLSearchParams({ lang })}`;
        const response = await fetch(endpoint, { signal: controller.signal });
        if (!response.ok) throw new Error(response.status === 404 ? copy.missing : copy.failed);
        const payload = await response.json();
        if (!controller.signal.aborted) {
          setData(payload);
          setError("");
        }
      } catch (error) {
        if (!controller.signal.aborted) setError(error.message);
      }
    }
    load();
    return () => controller.abort();
  }, [id, lang, copy, signedInId]);

  return (
    <section className="bg-[#f7f8fc] text-slate-700" aria-labelledby="event-title">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <header className="relative mb-8 border-b border-slate-200 pb-8 text-center">
          {id && <Link to={base} aria-label={copy.back} title={copy.back}
            className="absolute top-0 left-0 inline-flex size-10 items-center justify-center rounded-full border border-slate-200 bg-white text-[#1e2b50] shadow-sm hover:bg-slate-100">
            <ArrowLeft size={20} aria-hidden="true" />
          </Link>}
          <h1 id="event-title" className={`page-title ${id ? "px-12" : ""}`}>
            {id && data ? data.title : t("events")}
          </h1>
          {id && data && <p className="page-description">{dateRange(data, lang)}</p>}
        </header>
        {error && <p role="alert" className="text-center">{error}</p>}
        {!error && !data && <p role="status" className="text-center">{copy.loading}</p>}
        {!error && !id && data && (
          data.length ? (
            <EventsTable events={data} base={base} copy={copy.table} signedIn={Boolean(signedInId)} />
          ) : <p className="text-center">{copy.empty}</p>
        )}
        {!error && id && data && <EventDetail key={signedInId ?? "guest"} event={data} lang={lang} copy={copy} />}
      </div>
    </section>
  );
}

const statusColor = {
  open: "text-blue-700",
  closed: "text-slate-600",
  pending: "text-amber-800",
  registered: "text-green-800",
  rejected: "text-red-700",
  unpaid: "text-red-700",
  processing: "text-amber-800",
  paid: "text-green-800",
};

function EventsTable({ events, base, copy, signedIn }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="w-full min-w-160 border-collapse text-left text-sm sm:text-base">
        <thead className="bg-slate-50 text-slate-800">
          <tr>
            {[copy.date, copy.event, copy.registration, copy.payment].map((heading) => (
              <th key={heading} scope="col" className="whitespace-nowrap border-b border-slate-200 px-4 py-3 font-semibold">{heading}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {events.map((event) => {
            const registration = (signedIn && event.registration) || (event.open ? "open" : "closed");
            const payment = signedIn ? event.payment : null;
            return (
              <tr key={event.id} className="hover:bg-slate-50">
                <td className="whitespace-nowrap px-4 py-3 tabular-nums">
                  <time dateTime={event.from}>{event.from.replaceAll("-", ".")}</time>
                  {event.from !== event.to && <> – <time dateTime={event.to}>{event.to.replaceAll("-", ".")}</time></>}
                </td>
                <th scope="row" className="w-full px-4 py-3 font-semibold">
                  <Link to={`${base}/${event.id}`} className="text-blue-800 hover:underline">{event.title}</Link>
                </th>
                <td className={`px-4 py-3 font-medium ${statusColor[registration]}`}>{copy[registration]}</td>
                <td className={`px-4 py-3 font-medium ${payment ? statusColor[payment] : "text-slate-400"}`}>{payment ? copy[payment] : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function EventDetail({ event, lang, copy }) {
  const navigate = useNavigate();
  const [status, setStatus] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const registration = status || event.viewer?.registration;

  async function register(submission) {
    submission.preventDefault();
    const fields = Object.fromEntries(new FormData(submission.currentTarget));
    setError("");
    setSaving(true);
    try {
      const response = await fetch(`/api/account/events/${event.id}/registrations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fields),
      });
      if (response.status === 401) {
        navigate(`/${lang}/login`);
        return;
      }
      if (!response.ok) {
        const details = response.headers.get("content-type")?.includes("application/json")
          ? await response.json() : null;
        setError(details ? copy[details.error] || copy.invalid : copy.failed);
        return;
      }
      const result = await response.json();
      setStatus(result.status);
    } catch {
      setError(copy.failed);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={`${cardClass} space-y-5`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Status open={event.open} copy={copy} />
        {!event.packages.length && event.fee > 0 && <p className="text-sm font-semibold">{copy.fee} · {currency(event.fee, lang)}</p>}
      </div>
      {event.description && (
        <div
          className="event-description overflow-x-auto wrap-break-word [&_a]:text-sky-800 [&_a]:underline [&_img]:max-w-full [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:ps-6 [&_p]:my-3 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:ps-6"
          dangerouslySetInnerHTML={{ __html: event.description }}
        />
      )}
      {event.packages.length > 0 && (!event.open || !event.viewer?.eligible || registration) && (
        <div>
          <h2 className="mb-2 font-semibold text-[#1e2b50]">{copy.package}</h2>
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {event.packages.map((option) => (
              <li key={option.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                <span>{option.name}</span>
                {option.fee !== null && <span className="text-sm font-semibold">{currency(option.fee, lang)}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {registration ? (
        <div className="space-y-1 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p role="status">{copy[registration]}</p>
          {(event.viewer?.payment || status) && (
            <p className="text-sm">
              {copy.table.payment}: <span className={`font-semibold ${statusColor[event.viewer?.payment || "unpaid"]}`}>
                {copy.table[event.viewer?.payment || "unpaid"]}
              </span>
            </p>
          )}
        </div>
      )
        : event.open && (
          <div className="border-t border-slate-200 pt-5">
            {!event.viewer ? <Link to={`/${lang}/login`} className={buttonClass}>{copy.login}</Link>
              : !event.viewer.eligible ? <p>{copy.eligibility}</p>
              : (
                <form onSubmit={register}>
                  <fieldset disabled={saving} className="space-y-4">
                    <label className="block text-base font-semibold">
                      {copy.language}
                      <select name="language" defaultValue={lang} required className={inputClass}>
                        {languages.map(([code, label]) => <option key={code} value={code}>{label}</option>)}
                      </select>
                    </label>
                    {event.videoTraining && (
                      <label className="block text-base font-semibold">
                        {copy.training}
                        <select name="training" defaultValue="" required className={inputClass}>
                          <option value="">{copy.choose}</option><option value="full_time">{copy.full}</option><option value="part_time">{copy.part}</option>
                        </select>
                      </label>
                    )}
                    {event.packages.length > 0 && (
                      <label className="block text-base font-semibold">
                        {copy.package}
                        <select name="packageId" defaultValue="" required className={inputClass}>
                          <option value="">{copy.choose}</option>
                          {event.packages.map((option) => (
                            <option key={option.id} value={option.id}>
                              {option.name}{option.fee !== null ? ` · ${currency(option.fee, lang)}` : ""}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {event.requireIC && (
                      <label className="block text-base font-semibold">
                        {copy.ic}
                        <input name="icNumber" required minLength={4} maxLength={40} className={inputClass} />
                      </label>
                    )}
                    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
                    <button type="submit" className={buttonClass}>{saving ? copy.sending : copy.register}</button>
                  </fieldset>
                </form>
              )}
          </div>
        )}
    </div>
  );
}
