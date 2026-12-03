import { useEffect, useRef, useState } from "react";
import { Landmark, QrCode, Upload, ArrowRight } from "lucide-react";
import { Link, useOutletContext, useParams } from "react-router-dom";
import offeringQr from "../assets/offering.jpeg";

const categories = [
  "General Expenses",
  "Hall 1 Maintenance & Renovation",
  "FTTMY Trainees",
  "Gospel Work in Malaysia",
  "BM Translation & Literature Work",
  "Full-Timers (Local)",
  "Hall 3 Meeting Hall",
  "Keningau Building & Construction Work",
  "Children Work",
  "Youth Work",
  "Campus Work",
  "Lord's Move to Europe (LME)",
  "Lord's Move to Asia (LMA)",
];

const categoryTranslations = {
  en: categories,
  zh: [
    "經常開消",
    "一會所維修及裝修",
    "兩年全時間訓練學員",
    "馬來西亞福音工作",
    "國語翻譯及文字工作",
    "全時間的供給(本地)",
    "三會所",
    "根地咬建築工程",
    "兒童工作",
    "青少年工作",
    "大專工作",
    "主在歐洲的行動 (LME)",
    "主在亞洲的行動 (LMA)",
  ],
  bm: [
    "Perbelanjaan Am",
    "Penyelenggaraan & Pengubahsuaian Dewan 1",
    "Pelatih Latihan Sepenuh Masa Malaysia (FTTMY)",
    "Kerja Injil di Malaysia",
    "Kerja Penterjemahan & Literatur Bahasa Melayu",
    "Pelayan Sepenuh Masa (Tempatan)",
    "Dewan Perhimpunan 3",
    "Kerja Pembinaan di Keningau",
    "Kerja Kanak-kanak",
    "Kerja Remaja",
    "Kerja Kampus",
    "Pergerakan Tuan ke Eropah (LME)",
    "Pergerakan Tuan ke Asia (LMA)",
  ],
};

const translations = {
  en: {
    title: "Offering",
    greeting: "Dear saints,",
    intro: "You may give your offering by bank transfer or by scanning the QR code below",
    transfer: "Electronic fund transfer to the bank account provided below",
    qr: "Scan the QR code with your e-Wallet or mobile banking app",
    instruction: "Please select the offering category below together with your meeting district and upload the transaction slip/photo. Thank you.",
    item: "Offering Item",
    amount: "Amount (RM)",
    district: "Hall/District",
    receipt: "Transaction Slip / Photo",
    submit: "Submit Offering",
    total: "Total Offering",
    custom: "Other category",
  },
  zh: {
    title: "奉獻",
    greeting: "親愛的聖徒們，",
    intro: "您可以通過銀行轉賬，或掃描下方二維碼奉獻",
    transfer: "銀行電子轉賬至以下賬戶",
    qr: "使用電子錢包或手機銀行掃描二維碼",
    instruction: "請選擇奉獻項目及會所區域，並上傳轉賬收據。謝謝",
    item: "奉獻項目",
    amount: "金額 (RM)",
    district: "會所/區",
    receipt: "轉賬收據",
    submit: "提交奉獻記錄",
    total: "奉獻總額",
    custom: "其他奉獻項目",
  },
  bm: {
    title: "Persembahan",
    greeting: "Para perkudus yang dikasihi,",
    intro: "Anda boleh membuat persembahan menerusi pindahan bank atau dengan mengimbas kod QR di bawah",
    transfer: "Pindahan dana elektronik ke akaun bank di bawah",
    qr: "Imbas kod QR menggunakan e-Dompet atau aplikasi perbankan",
    instruction: "Sila pilih kategori persembahan, daerah perhimpunan dan muat naik resit transaksi. Terima kasih.",
    item: "Kategori Persembahan",
    amount: "Jumlah (RM)",
    district: "Dewan/Daerah",
    receipt: "Resit Transaksi",
    submit: "Hantar Rekod",
    total: "Jumlah Persembahan",
    custom: "Kategori lain",
  },
};

const categoryKeys = ["genExpense", "hall1_maintenance", "trainees", "gospelWork", "bmTranslate",
  "fullTimers", "building", "keningau", "children", "youth", "campus", "lme", "lma"];
const feedback = {
  en: { login: "Sign in to submit an offering", saved: "Offering record submitted.", sending: "Submitting…",
    amount: "Enter a valid amount and name for each custom item, and a total above zero.",
    receipt: "Upload a PDF, JPEG, or PNG receipt up to 10 MB.", details: "Check the offering date and meeting district.", failed: "Could not submit the offering. Please try again." },
  zh: { login: "登入後提交奉獻", saved: "奉獻記錄已提交。", sending: "提交中…",
    amount: "請輸入有效的奉獻金額及自訂項目名稱，總額須大於零。",
    receipt: "請上傳 10 MB 以下的 PDF、JPEG 或 PNG 收據。", details: "請檢查奉獻日期及會所區域。", failed: "無法提交奉獻記錄，請稍後再試。" },
  bm: { login: "Log masuk untuk menghantar persembahan", saved: "Rekod persembahan telah dihantar.", sending: "Sedang menghantar…",
    amount: "Masukkan amaun dan nama yang sah bagi item lain, dengan jumlah melebihi sifar.",
    receipt: "Muat naik resit PDF, JPEG atau PNG sehingga 10 MB.", details: "Semak tarikh persembahan dan daerah perhimpunan.", failed: "Rekod persembahan tidak dapat dihantar. Sila cuba lagi." },
};

const emptyCustomOfferings = () => Array.from({ length: 3 }, () => ({ category: "", amount: "" }));

export default function Offering() {
  const { lang = "en" } = useParams();
  const t = translations[lang] || translations.en;
  const categoryLabels = categoryTranslations[lang] || categoryTranslations.en;

  const { account, sessionReady, sessionError } = useOutletContext();
  const copy = feedback[lang] || feedback.en;
  const [districts, setDistricts] = useState(null);
  const [districtError, setDistrictError] = useState(false);
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState(null);
  const submissionKey = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/account/offerings/districts", { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Could not load districts");
        return response.json();
      })
      .then((data) => { if (!controller.signal.aborted) setDistricts(data); })
      .catch(() => { if (!controller.signal.aborted) setDistrictError(true); });
    return () => controller.abort();
  }, []);

  const [date, setDate] = useState(
    new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kuching" })
  );
  const [amounts, setAmounts] = useState(
    categories.map(() => "")
  );
  const [customOfferings, setCustomOfferings] = useState(emptyCustomOfferings);
  const [district, setDistrict] = useState("");
  const [receipt, setReceipt] = useState(null);
  const [qrUnavailable, setQrUnavailable] = useState(false);
  const labels = {
    en: { payment: "Payment details", record: "Offering record", date: "Offering date", account: "Account name", bank: "Bank", number: "Account number", select: "Select meeting district", unavailable: "QR code is currently unavailable. Please use the bank details above.", formats: "Upload an image or PDF of your transaction." },
    zh: { payment: "付款詳情", record: "奉獻記錄", date: "奉獻日期", account: "賬戶名稱", bank: "銀行", number: "賬戶號碼", select: "請選擇聚會區域", unavailable: "二維碼暫不可用，請使用以上銀行資料轉賬。", formats: "請上傳交易收據圖片或 PDF。" },
    bm: { payment: "Maklumat pembayaran", record: "Rekod persembahan", date: "Tarikh persembahan", account: "Nama akaun", bank: "Bank", number: "Nombor akaun", select: "Pilih daerah perhimpunan", unavailable: "Kod QR tidak tersedia. Sila gunakan maklumat bank di atas.", formats: "Muat naik imej atau PDF transaksi anda." },
  }[lang] || null;
  const ui = labels || { payment: "Payment details", record: "Offering record", date: "Offering date", account: "Account name", bank: "Bank", number: "Account number", select: "Select meeting district", unavailable: "QR code is currently unavailable. Please use the bank details above.", formats: "Upload an image or PDF of your transaction." };
  const inputClass = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100";

  const total = [...amounts, ...customOfferings.map((offering) => offering.amount)].reduce(
    (sum, value) => sum + (Number(value) || 0),
    0
  );

  function updateAmount(index, value) {
    const updated = [...amounts];
    updated[index] = value;
    setAmounts(updated);
  }

  function updateCustomOffering(index, field, value) {
    setCustomOfferings((current) => current.map((offering, row) =>
      row === index ? { ...offering, [field]: value } : offering
    ));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!account || sending) return;
    if (total <= 0) { setStatus("amount"); return; }
    if (!district || !date) { setStatus("details"); return; }
    if (!receipt || receipt.size > 10 * 1024 * 1024) { setStatus("receipt"); return; }

    const form = event.currentTarget;
    const body = new FormData();
    submissionKey.current ??= crypto.randomUUID();
    body.set("offering", JSON.stringify({
      date, district, key: submissionKey.current,
      amounts: Object.fromEntries(categoryKeys.map((key, index) => [key, amounts[index]])),
      custom: customOfferings,
    }));
    body.set("receipt", receipt);
    setSending(true);
    setStatus(null);
    try {
      const response = await fetch("/api/account/offerings", { method: "POST", body });
      if (!response.ok) {
        const details = response.headers.get("content-type")?.includes("application/json") ? await response.json() : null;
        setStatus(response.status === 401 ? "login" : details?.error || "failed");
        return;
      }
      form.reset();
      setAmounts(categories.map(() => ""));
      setCustomOfferings(emptyCustomOfferings());
      setDistrict("");
      setReceipt(null);
      submissionKey.current = null;
      setStatus("saved");
    } catch {
      setStatus("failed");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="bg-[#f7f8fc] text-slate-700">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <header className="mb-8 border-b border-slate-200 pb-8 sm:mb-10 sm:pb-10">
          <h1 className="page-title">{t.title}</h1>
          <p className="page-description">
            <span>{t.greeting}</span>{" "}{t.intro}
          </p>
        </header>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.3fr)] lg:gap-8">
          <section aria-labelledby="payment-heading" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-5 py-5 sm:px-6">
              <h2 id="payment-heading" className="text-lg font-semibold text-[#1e2b50]">{ui.payment}</h2>
            </div>
            <div className="space-y-6 p-5 sm:p-6">
              <div>
                <div className="mb-4 flex items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#eeebfa] text-[#74679b]"><Landmark size={20} aria-hidden="true" /></span>
                  <p className="pt-1 text-sm leading-6">{t.transfer}</p>
                </div>
                <dl className="space-y-4 rounded-xl bg-[#f7f8fc] p-4 text-sm">
                  <div><dt className="text-xs text-slate-500">{ui.account}</dt><dd className="mt-1 font-medium text-[#1e2b50]">The Church of God in Kota Kinabalu</dd></div>
                  <div><dt className="text-xs text-slate-500">{ui.bank}</dt><dd className="mt-1 font-medium text-[#1e2b50]">Malayan Banking Berhad</dd></div>
                  <div><dt className="text-xs text-slate-500">{ui.number}</dt><dd className="mt-1 break-all text-xl font-semibold tracking-wider text-[#1e2b50]">510077622224</dd></div>
                </dl>
              </div>
              <div className="border-t border-slate-100 pt-6">
                <div className="mb-4 flex items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#eeebfa] text-[#74679b]"><QrCode size={20} aria-hidden="true" /></span>
                  <p className="pt-1 text-sm leading-6">{t.qr}</p>
                </div>
                {qrUnavailable ? (
                  <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-500">{ui.unavailable}</p>
                ) : (
                  <img src={offeringQr} alt="Church DuitNow payment QR code" onError={() => setQrUnavailable(true)} className="mx-auto w-48 max-w-full rounded-xl border border-slate-100 p-3" />
                )}
              </div>
            </div>
          </section>

          <form onSubmit={handleSubmit} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-5 py-5 sm:px-6">
              <h2 className="text-lg font-semibold text-[#1e2b50]">{ui.record}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">{t.instruction}</p>
            </div>
            <fieldset disabled={sending} className="space-y-6 p-5 sm:p-6">
              <div>
                <label htmlFor="offering-date" className="mb-2 block text-sm font-medium text-[#1e2b50]">{ui.date}</label>
                <input id="offering-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required className={`${inputClass} sm:max-w-56`} />
              </div>
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <div className="grid grid-cols-[minmax(0,1fr)_100px] gap-3 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-500 sm:grid-cols-[minmax(0,1fr)_140px]">
                  <span>{t.item}</span><span className="text-right">{t.amount}</span>
                </div>
                {categories.map((category, index) => (
                  <div key={category} className="grid grid-cols-[minmax(0,1fr)_100px] items-center gap-3 border-t border-slate-100 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_140px]">
                    <label htmlFor={`amount-${index}`} className="text-sm leading-6">{categoryLabels[index]}</label>
                    <input id={`amount-${index}`} type="number" min="0" step="0.01" placeholder="0.00" value={amounts[index]} onChange={(e) => updateAmount(index, e.target.value)} className={`${inputClass} text-right tabular-nums`} />
                  </div>
                ))}
                {customOfferings.map((offering, index) => (
                  <div key={`custom-${index}`} className="grid grid-cols-[minmax(0,1fr)_100px] items-center gap-3 border-t border-slate-100 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_140px]">
                    <div className="min-w-0">
                      <label htmlFor={`custom-category-${index}`} className="sr-only">{t.custom} {index + 1}</label>
                      <input id={`custom-category-${index}`} type="text" maxLength={191} placeholder={`${t.custom} ${index + 1}`} value={offering.category} required={Number(offering.amount) > 0} pattern=".*\\S.*" onChange={(e) => updateCustomOffering(index, "category", e.target.value)} className={inputClass} />
                    </div>
                    <div className="min-w-0">
                      <label htmlFor={`custom-amount-${index}`} className="sr-only">{t.custom} {index + 1}: {t.amount}</label>
                      <input id={`custom-amount-${index}`} type="number" min={offering.category.trim() ? "0.01" : "0"} step="0.01" placeholder="0.00" value={offering.amount} required={Boolean(offering.category.trim())} onChange={(e) => updateCustomOffering(index, "amount", e.target.value)} className={`${inputClass} text-right tabular-nums`} />
                    </div>
                  </div>
                ))}
                <div className="flex flex-wrap items-center justify-between gap-2 bg-[#eeebfa] px-4 py-4 text-[#2915a5]">
                  <span className="text-sm font-semibold">{t.total}</span>
                  <span aria-live="polite" aria-atomic="true" className="text-xl font-semibold tabular-nums">RM {total.toFixed(2)}</span>
                </div>
              </div>
              <div>
                <label htmlFor="offering-district" className="mb-2 block text-sm font-medium text-[#1e2b50]">{t.district}</label>
                <select id="offering-district" value={district} onChange={(e) => setDistrict(e.target.value)} required className={inputClass}>
                  <option value="">{ui.select}</option>
                  {districts?.map((option) => (
                    <option key={option.id} value={option.id}>{option[lang] || option.en}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="offering-receipt" className="mb-2 flex items-center gap-2 text-sm font-medium text-[#1e2b50]"><Upload size={16} aria-hidden="true" />{t.receipt}</label>
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
                  <input id="offering-receipt" type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" required aria-describedby="receipt-formats" onChange={(e) => setReceipt(e.target.files?.[0] || null)} className="block w-full min-w-0 rounded text-sm text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-white file:px-3 file:py-2 file:text-sm file:font-medium file:text-[#2915a5] hover:file:bg-violet-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2915a5]" />
                  <p id="receipt-formats" className="mt-3 text-xs leading-5 text-slate-500">{copy.receipt}</p>
                </div>
              </div>
              {(status === "saved") && <p role="status" className="text-sm text-green-700">{copy.saved}</p>}
              {((status && !["saved", "login"].includes(status)) || districtError || sessionError) && (
                <p role="alert" className="text-sm text-red-700">{copy[status] || copy.failed}</p>
              )}
              {status === "login" || (sessionReady && !sessionError && !account) ? (
                <Link to={`/${lang}/login`} className="inline-flex items-center gap-2 font-semibold text-[#1e2b50] hover:underline">
                  {copy.login}<ArrowRight size={17} aria-hidden="true" />
                </Link>
              ) : (
                <button type="submit" disabled={!sessionReady || !account || !districts || sending}
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1e2b50] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#2915a5] disabled:opacity-50">
                  {sending ? copy.sending : t.submit}<ArrowRight size={17} aria-hidden="true" />
                </button>
              )}
            </fieldset>
          </form>
        </div>
      </div>
    </div>
  );
}
