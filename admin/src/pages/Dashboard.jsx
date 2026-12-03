import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

const languageNames = { en: "English", zh: "Chinese", bm: "BM", other: "Other" };
const number = new Intl.NumberFormat("en-MY");

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/admin/users/summary", { signal: controller.signal });
        if (!response.ok) throw new Error("Failed to load user summary");
        const data = await response.json();
        if (!controller.signal.aborted) setSummary(data);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    load();
    return () => controller.abort();
  }, []);

  return (
    <section className="w-full bg-white p-4">
      <h1 className="mb-5 border-b-[3px] border-gray-300 pb-3 text-[23px] font-medium text-gray-800">Dashboard</h1>

      {failed && <p role="alert" className="mb-4 text-sm text-red-700">Could not load user counts.</p>}
      {!summary && !failed && <p role="status" className="mb-4 text-sm text-gray-600">Loading user counts…</p>}

      <div className="grid items-start gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <Link to="users/active" className="block rounded-lg bg-cyan-700 p-5 text-white hover:bg-cyan-800">
          <p className="text-4xl font-bold tabular-nums">{summary ? number.format(summary.active) : "—"}</p>
          <h2 className="mt-2 text-sm font-semibold">Active Users</h2>
        </Link>

        <section aria-labelledby="users-language">
          <h2 id="users-language" className="mb-2 text-base font-semibold text-[#304780]">Users Language</h2>
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th scope="col" className="border border-gray-200 px-3 py-2">Language</th>
                <th scope="col" className="border border-gray-200 px-3 py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(languageNames)
                .filter(([lang]) => lang !== "other" || summary?.languages.other > 0)
                .map(([lang, label]) => (
                  <tr key={lang}>
                    <th scope="row" className="border border-gray-200 px-3 py-2 font-normal">{label}</th>
                    <td className="border border-gray-200 px-3 py-2 text-right tabular-nums">
                      {summary ? number.format(summary.languages[lang]) : "—"}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </section>
      </div>
    </section>
  );
}
