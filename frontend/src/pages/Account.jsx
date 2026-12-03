import { useEffect, useState } from "react";
import { Navigate, useNavigate, useOutletContext, useParams } from "react-router-dom";

const labels = {
  en: {
    changePassword: "Change Password", currentPassword: "Current password", updatePassword: "Update Password",
    updatingPassword: "Updating…", passwordUpdated: "Password updated.", wrongPassword: "The current password is incorrect.",
    login: "Login", account: "My Account", email: "Email", password: "Password", logout: "Sign out",
    loading: "Loading…", signingIn: "Signing in…", identifier: "Email or phone number", invalid: "The email, phone number, or password is incorrect.",
    pending: "Your account is waiting for approval. You can sign in once it is approved.",
    limited: "Too many attempts. Please try again later.", unavailable: "The account service is unavailable. Please try again.",
  },
  zh: {
    changePassword: "更改密碼", currentPassword: "目前密碼", updatePassword: "更新密碼",
    updatingPassword: "更新中…", passwordUpdated: "密碼已更新。", wrongPassword: "目前密碼不正確。",
    login: "登入", account: "我的帳戶", email: "電子郵件", password: "密碼", logout: "登出",
    loading: "載入中…", signingIn: "登入中…", identifier: "電子郵件或電話號碼", invalid: "電子郵件、電話號碼或密碼不正確。",
    pending: "您的帳戶正在等待審核，審核通過後即可登入。",
    limited: "嘗試次數過多，請稍後再試。", unavailable: "帳戶服務暫時無法使用，請稍後再試。",
  },
  bm: {
    changePassword: "Tukar Kata Laluan", currentPassword: "Kata laluan semasa", updatePassword: "Kemas kini kata laluan",
    updatingPassword: "Sedang mengemas kini…", passwordUpdated: "Kata laluan dikemas kini.", wrongPassword: "Kata laluan semasa tidak betul.",
    login: "Log Masuk", account: "Akaun Saya", email: "E-mel", password: "Kata laluan", logout: "Log keluar",
    loading: "Sedang memuatkan…", signingIn: "Sedang log masuk…", identifier: "E-mel atau nombor telefon", invalid: "E-mel, nombor telefon atau kata laluan tidak betul.",
    pending: "Akaun anda sedang menunggu kelulusan. Anda boleh log masuk selepas diluluskan.",
    limited: "Terlalu banyak percubaan. Sila cuba lagi kemudian.", unavailable: "Perkhidmatan akaun tidak tersedia. Sila cuba lagi.",
  },
};

const registrationLabels = {
  en: {
    title: "Register", name: "English name", chineseName: "Chinese name", phone: "Phone number",
    gender: "Gender", brother: "Brother", sister: "Sister", birthDate: "Date of birth",
    year: "Year", month: "Month", day: "Day", homeAddress: "Home address",
    country: "Country", locality: "Church locality", choose: "Choose",
    passwordHint: "(at least 12 characters)", confirm: "Confirm password", submitting: "Registering…",
    invalidDetails: "Check the required fields and enter valid contact details.",
    invalidBirthDate: "Enter a valid date of birth.",
    invalidPassword: "Use at least 12 characters for your password.",
    longPassword: "Your password is too long. Use a shorter password.",
    mismatch: "The passwords do not match.",
    submitted: "Registration submitted. New accounts can sign in after admin approval.",
  },
  zh: {
    title: "註冊", name: "英文姓名", chineseName: "中文姓名", phone: "電話號碼",
    gender: "性別", brother: "弟兄", sister: "姊妹", birthDate: "出生日期",
    year: "年", month: "月", day: "日", homeAddress: "住址",
    country: "國家", locality: "地方召會", choose: "請選擇",
    passwordHint: "（至少 12 個字元）", confirm: "確認密碼", submitting: "註冊中…",
    invalidDetails: "請確認必填欄位並輸入有效的聯絡資料。",
    invalidBirthDate: "請輸入有效的出生日期。",
    invalidPassword: "密碼至少需要 12 個字元。",
    longPassword: "密碼過長，請使用較短的密碼。",
    mismatch: "兩次輸入的密碼不一致。",
    submitted: "註冊已送出。新帳戶經管理員審核通過後即可登入。",
  },
  bm: {
    title: "Daftar", name: "Nama Inggeris", chineseName: "Nama Cina", phone: "Nombor telefon",
    gender: "Jantina", brother: "Dikbang", sister: "Dikkak", birthDate: "Tarikh lahir",
    year: "Tahun", month: "Bulan", day: "Hari", homeAddress: "Alamat rumah",
    country: "Negara", locality: "Lokaliti Gereja", choose: "Pilih",
    passwordHint: "(sekurang-kurangnya 12 aksara)", confirm: "Sahkan kata laluan", submitting: "Sedang mendaftar…",
    invalidDetails: "Semak ruangan wajib dan masukkan maklumat hubungan yang sah.",
    invalidBirthDate: "Masukkan tarikh lahir yang sah.",
    invalidPassword: "Gunakan sekurang-kurangnya 12 aksara untuk kata laluan anda.",
    longPassword: "Kata laluan terlalu panjang. Gunakan kata laluan yang lebih pendek.",
    mismatch: "Kata laluan tidak sepadan.",
    submitted: "Pendaftaran dihantar. Akaun baharu boleh log masuk selepas diluluskan oleh pentadbir.",
  },
};

const cardClass = "mt-8 space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm";
const inputClass = "mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2";
const authCardClass = "mt-7 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8";
const authInputClass = "mt-2 block w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-normal text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-3 focus:ring-indigo-100";
const authButtonClass = "w-full rounded-xl bg-[#1e2b50] px-4 py-3 font-semibold text-white transition hover:bg-[#2d3e6b] disabled:opacity-60";

function validateNewPassword(password, confirmation, copy) {
  if ([...password].length < 12) return copy.invalidPassword;
  if (new TextEncoder().encode(password).length > 72) return copy.longPassword;
  if (password !== confirmation) return copy.mismatch;
  return "";
}

export function Login() {
  const { lang } = useParams();
  const copy = labels[lang];
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { account, sessionReady } = useOutletContext();
  if (sessionReady && account) return <Navigate to={`/${lang}`} replace />;

  async function signIn(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/account/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: form.get("identifier"), password: form.get("password") }),
      });
      if (response.ok) {
        navigate(`/${lang}`, { replace: true });
        return;
      }

      let message = copy.unavailable;
      if (response.status === 401) message = copy.invalid;
      if (response.status === 429) message = copy.limited;
      if (response.status === 403 &&
          response.headers.get("content-type")?.includes("application/json") &&
          (await response.json()).error === "approval_required") {
        message = copy.pending;
      }
      setError(message);
    } catch {
      setError(copy.unavailable);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="bg-[#f7f8fc] px-4 py-12 sm:py-16">
      <div className="mx-auto max-w-md">
        <h1 className="page-title">{copy.login}</h1>
        <form onSubmit={signIn} className={authCardClass}>
          <fieldset disabled={submitting} className="space-y-5">
            <label className="block text-sm font-semibold text-slate-800">
              {copy.identifier}
              <input className={authInputClass} type="text" name="identifier" autoCapitalize="none" spellCheck={false} autoComplete="username" maxLength={191} required />
            </label>
            <label className="block text-sm font-semibold text-slate-800">
              {copy.password}
              <input className={authInputClass} type="password" name="password" autoComplete="current-password" required />
            </label>
            {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
            <button type="submit" className={authButtonClass}>
              {submitting ? copy.signingIn : copy.login}
            </button>
          </fieldset>
        </form>
      </div>
    </section>
  );
}

export function Register() {
  const { lang } = useParams();
  const copy = labels[lang];
  const registration = registrationLabels[lang];
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [options, setOptions] = useState(null);
  const [optionsError, setOptionsError] = useState(false);
  const requiredMark = <span className="ml-1 text-red-600" aria-hidden="true">*</span>;
  const fields = [
    { name: "name", label: registration.name, autoComplete: "name", maxLength: 191 },
    { name: "chineseName", label: registration.chineseName, maxLength: 191, required: false },
    { name: "email", label: copy.email, type: "email", autoComplete: "email", maxLength: 191 },
    { name: "phone", label: registration.phone, type: "tel", autoComplete: "tel", maxLength: 33 },
  ];
  const passwordFields = [
    { name: "password", label: copy.password },
    { name: "confirmPassword", label: registration.confirm },
  ];
  const birthFields = [
    { name: "birthYear", label: registration.year, autoComplete: "bday-year", length: 4 },
    { name: "birthMonth", label: registration.month, autoComplete: "bday-month", length: 2 },
    { name: "birthDay", label: registration.day, autoComplete: "bday-day", length: 2 },
  ];

  useEffect(() => {
    const controller = new AbortController();
    async function loadOptions() {
      try {
        const response = await fetch("/api/account/registration-options", { signal: controller.signal });
        if (!response.ok) throw new Error("Could not load registration options");
        const choices = await response.json();
        if (!controller.signal.aborted) setOptions(choices);
      } catch {
        if (!controller.signal.aborted) setOptionsError(true);
      }
    }
    loadOptions();
    return () => controller.abort();
  }, []);

  async function register(event) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget));
    const validationError = validateNewPassword(form.password, form.confirmPassword, registration);
    setError(validationError);
    if (validationError) return;

    setSubmitting(true);
    try {
      const response = await fetch("/api/account/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          lang,
          dateOfBirth: [form.birthYear, form.birthMonth.padStart(2, "0"), form.birthDay.padStart(2, "0")].join("-"),
        }),
      });
      if (response.status === 202) {
        setSubmitted(true);
        return;
      }
      const validationMessages = {
        password_mismatch: registration.mismatch,
        invalid_password: registration.invalidPassword,
        invalid_details: registration.invalidDetails,
        invalid_birth_date: registration.invalidBirthDate,
      };
      if (response.status === 400 && response.headers.get("content-type")?.includes("application/json")) {
        const details = await response.json();
        setError(validationMessages[details.error] || copy.unavailable);
      } else {
        setError(response.status === 429 ? copy.limited : copy.unavailable);
      }
    } catch {
      setError(copy.unavailable);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="bg-[#f7f8fc] px-4 py-12 sm:py-16">
      <div className="mx-auto max-w-2xl">
        <h1 className="page-title">{registration.title}</h1>
        {submitted ? (
          <div className={authCardClass}>
            <p role="status">{registration.submitted}</p>
          </div>
        ) : (
          <form onSubmit={register} className={authCardClass}>
            <fieldset disabled={submitting} className="grid gap-x-5 gap-y-5 text-sm text-slate-800 sm:grid-cols-2">
              <fieldset className="flex flex-wrap gap-2 sm:col-span-2">
                <legend className="mb-2 font-medium">{registration.gender}{requiredMark}</legend>
                {["brother", "sister"].map((value) => (
                  <label key={value} className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 has-checked:border-indigo-500 has-checked:bg-indigo-50">
                    <input type="radio" name="gender" value={value} required className="size-4 accent-indigo-700" />
                    {registration[value]}
                  </label>
                ))}
              </fieldset>

              {fields.map(({ name, label, required = true, ...input }) => (
                <label key={name} className="block min-w-0 font-semibold">
                  {label}{required && requiredMark}
                  <input name={name} required={required} className={authInputClass} {...input} />
                </label>
              ))}

              <fieldset className="sm:col-span-2">
                <legend className="font-semibold">{registration.birthDate}{requiredMark}</legend>
                <div className="flex flex-wrap gap-2">
                  {birthFields.map(({ name, label, autoComplete, length }) => (
                    <label key={name} className="w-24">
                      <span className="sr-only">{label}</span>
                      <input name={name} inputMode="numeric" pattern={length === 4 ? "[0-9]{4}" : "[0-9]{1,2}"}
                        maxLength={length} placeholder={label} autoComplete={autoComplete} required className={authInputClass} />
                    </label>
                  ))}
                </div>
              </fieldset>

              <label className="block min-w-0 font-semibold sm:col-span-2">
                {registration.homeAddress}{requiredMark}
                <textarea name="homeAddress" autoComplete="street-address" maxLength={500} rows={2} required className={authInputClass} />
              </label>

              <label className="block min-w-0 font-semibold">
                {registration.country}{requiredMark}
                {options && (
                  <select name="country" defaultValue={options.defaultCountry} required className={authInputClass}>
                    <option value="">{registration.choose}</option>
                    {options.countries.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                  </select>
                )}
              </label>

              <label className="block min-w-0 font-semibold">
                {registration.locality}{requiredMark}
                {options && (
                  <select name="locality" defaultValue="" required className={authInputClass}>
                    <option value="">{registration.choose}</option>
                    {options.localities.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                  </select>
                )}
              </label>

              {passwordFields.map(({ name, label }) => (
                <label key={name} className="block min-w-0 font-semibold">
                  {label}{name === "password" && <span className="ml-1 text-sm font-normal">{registration.passwordHint}</span>}{requiredMark}
                  <input type="password" name={name} autoComplete="new-password" required className={authInputClass} />
                </label>
              ))}

              {!options && !optionsError && <p role="status" className="text-sm text-slate-600 sm:col-span-2">{copy.loading}</p>}
              {(error || optionsError) && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800 sm:col-span-2">{error || copy.unavailable}</p>}
              <button type="submit" disabled={!options}
                className={`${authButtonClass} sm:col-span-2`}>
                {submitting ? registration.submitting : registration.title}
              </button>
            </fieldset>
          </form>
        )}
      </div>
    </section>
  );
}

export default function Account() {
  const { lang } = useParams();
  const copy = labels[lang];
  const { account: user, sessionReady, sessionError } = useOutletContext();
  const profileLabels = registrationLabels[lang];

  if (sessionReady && !sessionError && !user) return <Navigate to={`/${lang}/login`} replace />;

  const profileRows = user && [
    [profileLabels.name, user.name],
    [profileLabels.chineseName, user.chineseName],
    [copy.email, user.email],
    [profileLabels.phone, user.phone],
    [profileLabels.locality, [user.locality, user.hall].filter(Boolean).join(", ")],
  ];

  return (
    <section className="bg-[#f7f8fc] px-4 py-12 sm:py-16">
      <div className="mx-auto max-w-4xl">
        <h1 className="page-title">{copy.account}</h1>
        <div className={cardClass}>
          {sessionReady && sessionError && <p role="alert" className="text-sm text-red-700">{copy.unavailable}</p>}
          {sessionReady && user ? (
            <>
              <dl className="space-y-4 text-slate-800">
                {profileRows.map(([label, value]) => (
                  <div key={label} className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
                    <dt className="font-semibold">{label}</dt>
                    <dd className="min-w-0 wrap-break-word">{value || "—"}</dd>
                  </div>
                ))}
                <div>
                  <dt className="font-semibold">{profileLabels.homeAddress}</dt>
                  <dd className="mt-1 whitespace-pre-line wrap-break-word">{user.homeAddress || "—"}</dd>
                </div>
              </dl>
              <ChangePassword lang={lang} />
            </>
          ) : !sessionReady && <p role="status">{copy.loading}</p>}
        </div>
      </div>
    </section>
  );
}

function ChangePassword({ lang }) {
  const copy = labels[lang];
  const registration = registrationLabels[lang];
  const navigate = useNavigate();
  const { clearAccount } = useOutletContext();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  async function updatePassword(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    const validationError = validateNewPassword(fields.password, fields.confirmPassword, registration);
    setError(validationError);
    setSaved(false);
    if (validationError) return;

    setSaving(true);
    try {
      const response = await fetch("/api/account/password", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fields),
      });
      if (response.ok) {
        form.reset();
        setSaved(true);
        return;
      }
      if (response.status === 401) {
        clearAccount();
        navigate(`/${lang}/login`, { replace: true });
        return;
      }
      const errors = {
        invalid_password: registration.invalidPassword,
        password_mismatch: registration.mismatch,
        incorrect_current_password: copy.wrongPassword,
      };
      if (response.status === 400 && response.headers.get("content-type")?.includes("application/json")) {
        const { error } = await response.json();
        setError(errors[error] || copy.unavailable);
      } else {
        setError(response.status === 429 ? copy.limited : copy.unavailable);
      }
    } catch {
      setError(copy.unavailable);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={updatePassword} className="rounded-lg border border-red-800 p-4 sm:p-5">
      <h2 className="mb-3 text-lg font-semibold text-red-900">{copy.changePassword}</h2>
      <fieldset disabled={saving} className="space-y-4">
        <label className="block font-semibold">
          {copy.currentPassword}
          <input type="password" name="currentPassword" autoComplete="current-password" className={inputClass} required />
        </label>
        <label className="block font-semibold">
          {copy.password} <span className="text-sm font-normal">{registration.passwordHint}</span>
          <input type="password" name="password" autoComplete="new-password" className={inputClass} required />
        </label>
        <label className="block font-semibold">
          {registration.confirm}
          <input type="password" name="confirmPassword" autoComplete="new-password" className={inputClass} required />
        </label>
        <button type="submit" className="rounded-md bg-amber-400 px-4 py-2 font-semibold text-slate-900 hover:bg-amber-500 disabled:opacity-60">
          {saving ? copy.updatingPassword : copy.updatePassword}
        </button>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        {saved && <p role="status" className="text-sm text-green-700">{copy.passwordUpdated}</p>}
      </fieldset>
    </form>
  );
}
