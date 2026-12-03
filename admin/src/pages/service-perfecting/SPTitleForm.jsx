import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { CalendarDays } from "lucide-react";
import RichTextEditor from "../../components/RichTextEditor";

const languages = [
  ["en", "English"],
  ["zh", "Chinese"],
  ["bm", "Malay"],
];

export default function SPTitleForm() {
  const { lang, id, messageId } = useParams();
  const base = `/${lang}/admin/service-perfecting`;
  const recordPath = messageId ? `${id}/messages/${messageId}` : id;
  const endpoint = `/api/admin/service-perfecting/${recordPath}${messageId ? "" : "/title"}`;

  return <TitleEditor key={endpoint} endpoint={endpoint} base={base} lang={lang} isMessage={Boolean(messageId)} />;
}

function TitleEditor({ endpoint, base, lang, isMessage }) {
  const navigate = useNavigate();
  const [record, setRecord] = useState(null);
  const contentChanges = useRef({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function loadTitle() {
      try {
        const response = await fetch(endpoint, { signal: controller.signal });
        if (response.status === 404) throw new Error("This record could not be found.");
        if (!response.ok) throw new Error(isMessage ? "Could not load the message." : "Could not load the titles.");
        setRecord(await response.json());
      } catch (error) {
        if (!controller.signal.aborted) setError(error.message);
      }
    }

    loadTitle();
    return () => controller.abort();
  }, [endpoint, isMessage]);

  async function updateTitle(event) {
    event.preventDefault();
    setError("");
    setSaving(true);

    const titles = Object.fromEntries(languages.map(([code]) => [code, record[code] ?? ""]));
    try {
      const response = await fetch(endpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isMessage ? { ...titles, content: contentChanges.current } : titles),
      });
      if (response.status === 400) {
        const { error } = await response.json();
        throw new Error(error);
      }
      if (response.status === 413) throw new Error("The message content is too large.");
      if (!response.ok) throw new Error(isMessage ? "Could not update the message." : "Could not update the titles.");
      navigate(base);
    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(false);
    }
  }

  const date = record?.date && record.date !== "0000-00-00"
    ? new Date(`${record.date}T00:00:00`).toLocaleDateString("en-GB", {
        day: "numeric", month: "short", year: "2-digit",
      })
    : "—";
  function updateContent(code, html) {
    if (html === (record.content[code] ?? "")) {
      delete contentChanges.current[code];
    } else {
      contentChanges.current[code] = html;
    }
  }

  const cancelClass = "rounded border border-gray-300 bg-gray-100 px-4 py-2 text-sm text-gray-700 hover:bg-gray-200";

  return (
    <section className="w-full bg-white p-4">
      <h1 className="mb-5 border-b-[3px] border-gray-300 pb-3 text-[23px] font-medium text-gray-800">
        {isMessage ? "Service Perfecting Message" : "Service Perfecting Meeting"} – Edit
      </h1>

      {error && <p role="alert" className="mb-4 text-sm text-red-700">{error}</p>}

      {record ? (
        <form onSubmit={updateTitle}>
          {isMessage ? (
            <p className="mb-4 text-gray-800">
              Meeting Name: {record[`meeting_${lang}`] || record.meeting_en || record.meeting_zh || record.meeting_bm || "—"}
            </p>
          ) : (
            <div className="mb-4 flex items-center gap-3 rounded border border-gray-200 px-3 py-2 text-sm text-gray-700">
              <CalendarDays size={16} aria-hidden="true" />
              <span className="sr-only">Publish date</span>
              {date}
            </div>
          )}

          {languages.map(([code, language]) => (
            <div key={code} className="mb-4">
              <label htmlFor={`title-${code}`} className="mb-1 block text-sm font-bold">
                {isMessage ? "Message" : "Title"} ({language})
              </label>
              <input
                id={`title-${code}`}
                type="text"
                value={record[code] ?? ""}
                disabled={saving}
                onChange={(event) => setRecord({ ...record, [code]: event.target.value })}
                className="w-full border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-sky-600"
              />
              {isMessage && (
                <div className="mt-2">
                  <p className="mb-1 text-sm font-bold">Content ({language})</p>
                  <RichTextEditor
                    value={record.content[code] ?? ""}
                    placeholder=""
                    onChange={(html) => updateContent(code, html)}
                  />
                </div>
              )}
            </div>
          ))}

          <div className="mt-8 flex justify-end gap-3 border-t border-gray-300 pt-4">
            <button
              type="submit"
              disabled={saving}
              className="rounded bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-60"
            >
              {saving ? "Updating…" : "Update"}
            </button>
            <Link to={base} className={cancelClass}>Cancel</Link>
          </div>
        </form>
      ) : error ? (
        <Link to={base} className={cancelClass}>Back to meetings</Link>
      ) : (
        <p role="status" className="text-sm text-gray-600">{isMessage ? "Loading message…" : "Loading titles…"}</p>
      )}
    </section>
  );
}
