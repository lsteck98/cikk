import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Pencil, Plus } from "lucide-react";

const api = "/api/admin/church-news";
const cell = "border border-gray-200 px-3 py-2";
const field = "mt-1 block w-full rounded-sm border border-gray-300 px-3 py-2 text-sm";
const languages = [["en", "English"], ["zh", "Chinese"], ["bm", "BM"]];
const paginationButton = "rounded border border-gray-300 px-3 py-1 hover:bg-gray-50 disabled:opacity-40";

async function request(path, options) {
  const response = await fetch(api + path, options);
  if (!response.ok) {
    const payload = response.headers.get("content-type")?.includes("application/json")
      ? await response.json() : null;
    throw new Error(payload?.error || (response.status === 404 ? "Issue not found." : "Could not complete the Church News request."));
  }
  if (response.status !== 204) return response.json();
}

export function ChurchNewsList() {
  const { lang } = useParams();
  const base = `/${lang}/admin/church-news`;
  const [params, setParams] = useSearchParams();
  const page = params.get("page") ?? "1";
  const [result, setResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    request(`?${new URLSearchParams({ page })}`, { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setResult({ page, data }); })
      .catch((error) => { if (!controller.signal.aborted) setResult({ page, error: error.message }); });
    return () => controller.abort();
  }, [page]);

  const current = result?.page === page ? result : null;
  const data = current?.data;
  const goTo = (nextPage) => setParams(nextPage > 1 ? { page: String(nextPage) } : {});
  const pageSuffix = data?.page > 1 ? `?page=${data.page}` : "";

  return (
    <section className="w-full bg-white p-4">
      <header className="flex items-center justify-between gap-3 border-b-[3px] border-gray-300 pb-3">
        <h1 className="text-[23px] font-medium text-gray-800">Church News</h1>
        <Link to={`${base}/create`} className="inline-flex items-center gap-1 text-sm font-semibold whitespace-nowrap text-sky-700 hover:underline">
          <Plus size={17} aria-hidden="true" /> Add New
        </Link>
      </header>

      <div className="overflow-auto">
        <table className="w-full min-w-96 border-collapse text-left text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th scope="col" className={cell}>Date</th>
              <th scope="col" className={cell}>Issue</th>
              <th scope="col" className={cell}>Status</th>
              <th scope="col" className={`${cell} text-right`}>Action</th>
            </tr>
          </thead>
          <tbody>
            {data?.issues.map((issue) => (
              <tr key={issue.id} className="hover:bg-gray-50">
                <td className={`${cell} whitespace-nowrap`}>
                  <time dateTime={issue.date}>{issue.date?.split("-").reverse().join("-") || "—"}</time>
                </td>
                <td className={cell}>{issue.issue}</td>
                <td className={`${cell} font-semibold ${issue.status === "Published" ? "text-green-700" : "text-amber-800"}`}>{issue.status}</td>
                <td className={`${cell} text-right`}>
                  <Link to={`${base}/${issue.id}/edit${pageSuffix}`} title="Edit Issue" aria-label={`Edit issue ${issue.issue} dated ${issue.date}`}
                    className="inline-flex size-7 items-center justify-center rounded text-sky-700 hover:bg-sky-50">
                    <Pencil size={15} aria-hidden="true" />
                  </Link>
                </td>
              </tr>
            ))}
            {!data?.issues.length && (
              <tr><td colSpan={4} className={`${cell} py-8 text-center text-gray-600`}>
                {current?.error ? <span role="alert">{current.error}</span> : data ? "No issues found." : <span role="status">Loading issues…</span>}
              </td></tr>
            )}
          </tbody>
        </table>
      </div>

      {data && data.total > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
          <p className="text-gray-600">Showing {(data.page - 1) * data.limit + 1}–{(data.page - 1) * data.limit + data.issues.length} of {data.total} issues</p>
          {data.totalPages > 1 && (
            <nav aria-label="Church News pages" className="flex items-center gap-2">
              <button type="button" disabled={data.page === 1} onClick={() => goTo(data.page - 1)} className={paginationButton}>Previous</button>
              <span>Page {data.page} of {data.totalPages}</span>
              <button type="button" disabled={data.page === data.totalPages} onClick={() => goTo(data.page + 1)} className={paginationButton}>Next</button>
            </nav>
          )}
        </div>
      )}
    </section>
  );
}

export function ChurchNewsForm() {
  const { lang, id } = useParams();
  const { search } = useLocation();
  return <IssueForm key={id ?? "new"} id={id} base={`/${lang}/admin/church-news${search}`} />;
}

function IssueForm({ id, base }) {
  const navigate = useNavigate();
  const [issue, setIssue] = useState(id ? null : { date: "", issue: "", files: {} });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [removed, setRemoved] = useState([]);

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    request(`/${id}`, { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setIssue(data); })
      .catch((error) => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, [id]);

  async function saveIssue(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const status = event.nativeEvent.submitter?.value || "pending";
    form.set("status", status);
    if (removed.length) form.set("remove", removed.join(","));
    for (const [lang] of languages) {
      const upload = form.get(lang);
      if (!upload?.size) form.delete(lang);
    }
    setSaving(true);
    setError("");
    try {
      await request(id ? `/${id}` : "", { method: id ? "PUT" : "POST", body: form });
      navigate(base);
    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(false);
    }
  }

  const cancelClass = "inline-flex rounded border border-gray-300 bg-gray-50 px-4 py-2 text-sm text-gray-800 hover:bg-gray-100";

  return (
    <section className="w-full bg-white p-4">
      <h1 className="mb-5 border-b-[3px] border-gray-300 pb-3 text-[23px] font-medium text-gray-800">
        Church News – {id ? "Edit" : "Create"}
      </h1>

      {error && <p role="alert" className="mb-4 text-sm text-red-700">{error}</p>}
      {!issue ? (
        <>
          {!error && <p role="status" className="mb-4 text-sm">Loading issue…</p>}
          <Link to={base} className={cancelClass}>Cancel</Link>
        </>
      ) : (
        <form onSubmit={saveIssue}>
          <fieldset disabled={saving} className="space-y-5">
            <label className="block text-sm font-semibold">
              Issue Date
              <input name="date" type="date" defaultValue={issue.date} required className={field} />
            </label>
            <label className="block text-sm font-semibold">
              Issue
              <input name="issue" defaultValue={issue.issue} maxLength={191} required className={field} />
            </label>
            {languages.map(([lang, label]) => {
              const existing = issue.files[lang];
              return (
                <div key={lang}>
                  <label htmlFor={`news-${lang}`} className="text-sm font-semibold">{label} PDF</label>
                  <input
                    id={`news-${lang}`} name={lang} type="file" accept=".pdf,application/pdf"
                    className={`${field} file:mr-3 file:rounded-sm file:border-0 file:bg-indigo-50 file:px-3 file:py-1 file:font-semibold file:text-indigo-700`}
                  />
                  {existing && (
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                      {removed.includes(lang) ? (
                        <>
                          <span className="text-gray-600">Removed on save</span>
                          <button type="button" className="text-sky-700 hover:underline"
                            onClick={() => setRemoved((files) => files.filter((file) => file !== lang))}>Undo</button>
                        </>
                      ) : (
                        <>
                          {existing.available ? (
                            <a href={`${api}/${id}/files/${lang}?view=1`} target="_blank" rel="noopener"
                              className="wrap-anywhere text-sky-700 hover:underline">{existing.name}</a>
                          ) : <span className="wrap-anywhere text-gray-600">{existing.name} (file unavailable)</span>}
                          <button type="button" aria-label={`Remove ${label} PDF`} className="text-red-700 hover:underline"
                            onClick={() => setRemoved((files) => [...files, lang])}>Remove</button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            <div className="flex flex-wrap justify-end gap-3 border-t border-gray-300 pt-4">
              <button type="submit" value="pending" title="Save as Pending"
                className="rounded bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800">
                {saving ? "Saving…" : "Save"}
              </button>
              <button type="submit" value="published" title="Submit as Published"
                className="rounded bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-800">
                {saving ? "Saving…" : "Submit"}
              </button>
              <Link to={base} className={cancelClass}>Cancel</Link>
            </div>
          </fieldset>
        </form>
      )}
    </section>
  );
}
