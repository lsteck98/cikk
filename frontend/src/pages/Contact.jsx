import { useState } from "react";
import { Phone, Send } from "lucide-react";
import { useTranslation } from "react-i18next";

const fieldClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100";

export default function Contact() {
  const { t } = useTranslation();
  const [feedback, setFeedback] = useState("");
  const [sending, setSending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (sending) return;

    const form = event.currentTarget;
    const fields = new FormData(form);
    const name = fields.get("name").trim();
    const phone = fields.get("phone").trim();
    const message = fields.get("message").trim();

    if (!name || !phone || !message) {
      setFeedback("requiredFields");
      return;
    }

    setSending(true);
    setFeedback("");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, message }),
      });
      if (response.status !== 204) {
        setFeedback("sendError");
        return;
      }
      form.reset();
      setFeedback("sent");
    } catch {
      setFeedback("sendError");
    } finally {
      setSending(false);
    }
  }

  return (
    <section
      aria-labelledby="contact-title"
      className="bg-[#f7f8fc] text-slate-700"
    >
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <header className="mb-8 border-b border-slate-200 pb-8 text-center sm:mb-10 sm:pb-10">
          <h1 id="contact-title" className="page-title">
            {t("contact")}
          </h1>
          <p className="page-description">
            {t("contactPage.intro")}
          </p>
        </header>

        <form
          onSubmit={handleSubmit}
          onChange={() => setFeedback("")}
          className="mx-auto max-w-3xl space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
        >
          <fieldset disabled={sending} className="min-w-0 space-y-6">
            <div className="grid gap-6 sm:grid-cols-2">
              <label className="min-w-0 text-sm font-medium text-[#1e2b50]">
                {t("contactPage.name")}
                <input
                  className={`${fieldClass} mt-2`}
                  type="text"
                  name="name"
                  autoComplete="name"
                  maxLength={150}
                  required
                />
              </label>

              <label className="min-w-0 text-sm font-medium text-[#1e2b50]">
                {t("contactPage.phone")}
                <span className="relative mt-2 block">
                  <Phone
                    aria-hidden="true"
                    size={18}
                    className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-slate-500"
                  />
                  <input
                    className={`${fieldClass} pl-11`}
                    type="tel"
                    name="phone"
                    autoComplete="tel"
                    maxLength={32}
                    required
                  />
                </span>
              </label>
            </div>

            <label className="block text-sm font-medium text-[#1e2b50]">
              {t("contactPage.message")}
              <textarea
                className={`${fieldClass} mt-2 block min-h-36 resize-y`}
                name="message"
                rows={5}
                maxLength={5000}
                required
              />
            </label>

            <button
              type="submit"
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1e2b50] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#2915a5] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2915a5] disabled:cursor-wait disabled:opacity-70"
            >
              {t(sending ? "contactPage.sending" : "contactPage.send")}
              <Send aria-hidden="true" size={17} />
            </button>
          </fieldset>

          <div role="status">
            {feedback && (
              <p className="rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-800">
                {t(`contactPage.${feedback}`)}
              </p>
            )}
          </div>
        </form>
      </div>
    </section>
  );
}
