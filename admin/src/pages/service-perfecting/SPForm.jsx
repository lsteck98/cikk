import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import RichTextEditor from "../../components/RichTextEditor";

const languages = [
  ["en", "English"],
  ["zh", "Chinese"],
  ["bm", "Malay"],
];
const inputClass = "w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-sky-600 focus:outline-none";

export default function SPForm() {
  const { lang = "en", id } = useParams();
  return <CreateForm key={id ?? "meeting"} lang={lang} id={id} />;
}

function CreateForm({ lang, id }) {
  const api = "/api/admin/service-perfecting";
  const base = `/${lang}/admin/service-perfecting`;
  const navigate = useNavigate();
  const content = useRef({});
  const [meetingName, setMeetingName] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    async function loadMeeting() {
      try {
        const response = await fetch(`${api}/${id}/title`, { signal: controller.signal });
        if (!response.ok) throw new Error("Could not load the meeting.");
        const titles = await response.json();
        setMeetingName(titles[lang] || titles.en || titles.zh || titles.bm || `Meeting #${id}`);
      } catch (error) {
        if (!controller.signal.aborted) setError(error.message);
      }
    }
    loadMeeting();
    return () => controller.abort();
  }, [api, id, lang]);

  async function createPost(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const titles = Object.fromEntries(languages.map(([code]) => [code, fields.get(code)]));
    const body = id
      ? { message: titles, content: content.current }
      : { date: fields.get("date"), meeting: titles };

    setError("");
    setSaving(true);
    try {
      const response = await fetch(id ? `${api}/${id}/messages` : api, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (response.status === 400 || response.status === 409) {
        throw new Error((await response.json()).error);
      }
      if (response.status === 413) throw new Error("The message content is too large.");
      if (!response.ok) throw new Error("Could not save. Please try again.");
      navigate(base);
    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="w-full bg-white p-4">
      <h1 className="mb-5 border-b-[3px] border-gray-300 pb-3 text-[23px] font-medium">
        Service Perfecting {id ? "Message" : "Meeting"} - Create
      </h1>

      {id && meetingName === null && !error && <p role="status">Loading meeting…</p>}
      <form onSubmit={createPost}>
        {id ? (
          meetingName !== null && (
            <>
              <p className="mb-4 text-gray-800">Meeting Name: {meetingName}</p>
              <fieldset disabled={saving} className="space-y-6">
                {languages.map(([code]) => (
                  <div key={code} className="space-y-2">
                    <label htmlFor={`message-${code}`} className="block text-sm font-bold">
                      Message - {code.toUpperCase()}
                    </label>
                    <input id={`message-${code}`} name={code} className={inputClass} />
                    <p className="text-sm font-bold">Content</p>
                    <RichTextEditor
                      value=""
                      height={105}
                      placeholder=""
                      onChange={(html) => { content.current[code] = html; }}
                    />
                  </div>
                ))}
              </fieldset>
            </>
          )
        ) : (
          <fieldset disabled={saving} className="space-y-4">
            <div>
              <label htmlFor="publish-date" className="mb-1 block text-sm font-bold">Publish Date</label>
              <input id="publish-date" name="date" type="date" required className={inputClass} />
            </div>
            {languages.map(([code]) => (
              <div key={code}>
                <label htmlFor={`meeting-${code}`} className="mb-1 block text-sm font-bold">
                  Meeting - {code.toUpperCase()}<span className="text-red-600" aria-hidden="true">*</span>
                </label>
                <input id={`meeting-${code}`} name={code} required className={inputClass} />
              </div>
            ))}
          </fieldset>
        )}

        {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
        <div className="mt-8 flex justify-end gap-3 border-t border-gray-300 pt-4">
          <button type="submit" disabled={saving || Boolean(id && meetingName === null)} className="rounded bg-[#2584b8] px-4 py-2 text-sm text-white hover:bg-[#1b6d9b] disabled:opacity-60">
            {saving ? "Saving…" : "Submit"}
          </button>
          <Link to={base} className="rounded border border-gray-300 bg-gray-100 px-4 py-2 text-sm text-gray-700 hover:bg-gray-200">
            Cancel
          </Link>
        </div>
      </form>
    </section>
  );
}
