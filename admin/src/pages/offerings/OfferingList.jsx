import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

const dateInput = "block w-full min-w-36 rounded border border-gray-300 bg-white px-3 py-2 text-sm";
const cell = "border border-gray-200 px-3 py-2 align-top";
const formatAmount = new Intl.NumberFormat("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const amount = (cents) => formatAmount.format(cents / 100);

export default function OfferingList() {
  const [params, setParams] = useSearchParams();
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  const page = params.get("page") ?? "1";
  const query = from && to ? new URLSearchParams({ from, to, page }).toString() : "";
  const [result, setResult] = useState(null);
  const [revision, setRevision] = useState(0);
  const [filterError, setFilterError] = useState("");

  useEffect(() => {
    if (!query) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(`/api/admin/offerings?${query}`, { signal: controller.signal });
        const payload = response.headers.get("content-type")?.includes("application/json")
          ? await response.json() : null;
        if (!response.ok) throw new Error(payload?.error || "Could not load offerings.");
        if (!controller.signal.aborted) setResult({ query, revision, payload });
      } catch (error) {
        if (!controller.signal.aborted) setResult({ query, revision, error: error.message });
      }
    }
    load();
    return () => controller.abort();
  }, [query, revision]);

  function applyRange(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const start = fields.get("from");
    const end = fields.get("to");
    if (!start || !end) {
      setFilterError("Select both a From and To date.");
      return;
    }
    if (start > end) {
      setFilterError("The From date must be on or before the To date.");
      return;
    }
    setFilterError("");
    setParams({ from: start, to: end });
    setRevision((previous) => previous + 1);
  }

  function goToPage(number) {
    setFilterError("");
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (number === 1) next.delete("page");
      else next.set("page", String(number));
      return next;
    });
  }

  const current = result?.query === query && result.revision === revision ? result : null;
  const data = current?.payload;
  const error = filterError || current?.error;

  return (
    <section className="w-full bg-white p-4">
      <h1 className="mb-5 border-b-[3px] border-gray-300 pb-3 text-[23px] font-medium text-gray-800">
        Offering Received
      </h1>
      <form key={`${from}/${to}`} onSubmit={applyRange} className="mb-4 flex flex-wrap items-end gap-3" aria-label="Filter offerings by date">
        <label className="space-y-1 text-sm font-medium">
          <span>From</span>
          <input name="from" type="date" required defaultValue={from} className={dateInput} />
        </label>
        <label className="space-y-1 text-sm font-medium">
          <span>To</span>
          <input name="to" type="date" required defaultValue={to} className={dateInput} />
        </label>
        <button type="submit" className="rounded bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-800">
          Submit
        </button>
        {(from || to) && (
          <button type="button" onClick={() => { setFilterError(""); setParams({}); }}
            className="rounded border border-gray-300 px-4 py-2 text-sm hover:bg-gray-50">
            Clear
          </button>
        )}
      </form>

      {error && <p role="alert" className="mb-4 text-sm text-red-700">{error}</p>}

      {query && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-180 border-collapse text-left text-sm">
            <thead className="bg-gray-50 text-gray-800">
              <tr>
                <th scope="col" className={cell}>No.</th>
                <th scope="col" className={cell}>Date</th>
                <th scope="col" className={cell}>Hall</th>
                <th scope="col" className={cell}>Offering Mode</th>
                <th scope="col" className={`${cell} w-2/5`}>Item</th>
                <th scope="col" className={`${cell} text-right`}>Amount (RM)</th>
              </tr>
            </thead>
            {data?.offerings.map((offering) => <OfferingRows key={offering.id} offering={offering} />)}
            {(!data || !data.offerings.length) && (
              <tbody>
                <tr>
                  <td colSpan={6} className={`${cell} py-8 text-center text-gray-600`}>
                    {data ? "No offerings found for this date range." : current?.error ? "Offerings unavailable." : <span role="status">Loading offerings…</span>}
                  </td>
                </tr>
              </tbody>
            )}
          </table>
        </div>
      )}

      {data && data.total > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
          <p className="text-gray-600">
            Showing {(data.page - 1) * data.limit + 1}–{(data.page - 1) * data.limit + data.offerings.length} of {data.total} offerings
          </p>
          {data.totalPages > 1 && (
            <nav aria-label="Offering list pages" className="flex items-center gap-2">
              <button type="button" disabled={data.page === 1} onClick={() => goToPage(data.page - 1)}
                className="rounded border border-gray-300 px-3 py-1 disabled:opacity-40">Previous</button>
              <span>Page {data.page} of {data.totalPages}</span>
              <button type="button" disabled={data.page === data.totalPages} onClick={() => goToPage(data.page + 1)}
                className="rounded border border-gray-300 px-3 py-1 disabled:opacity-40">Next</button>
            </nav>
          )}
        </div>
      )}
    </section>
  );
}

function OfferingRows({ offering }) {
  const items = offering.items.length ? offering.items : [{ key: "empty", name: "—", cents: null }];
  return (
    <tbody className="border-b-2 border-gray-200">
      {items.map((item, index) => (
        <tr key={item.key}>
          {index === 0 && (
            <>
              <th scope="rowgroup" rowSpan={items.length} className={`${cell} font-normal`}>{offering.id}</th>
              <td rowSpan={items.length} className={`${cell} whitespace-nowrap`}><time dateTime={offering.date}>{offering.date}</time></td>
              <td rowSpan={items.length} className={cell}>{offering.hall || "—"}</td>
              <td rowSpan={items.length} className={cell}>{offering.paymentMethod || "—"}</td>
            </>
          )}
          <td className={cell}>{item.name}</td>
          <td className={`${cell} text-right tabular-nums`}>{item.cents === null ? "—" : amount(item.cents)}</td>
        </tr>
      ))}
      <tr className="bg-gray-50">
        <td colSpan={4} className={cell}>
          {offering.slips.length > 0 && (
            <div className="flex flex-wrap gap-x-2 gap-y-1">
              <span className="font-medium">Offering Slip</span>
              {offering.slips.map((slip) => slip.available ? (
                <a key={slip.id} href={`/api/admin/offerings/slips/${slip.id}`} download
                  className="wrap-anywhere text-sky-700 hover:underline">{slip.name}</a>
              ) : (
                <span key={slip.id} className="wrap-anywhere text-gray-600">{slip.name} (file unavailable)</span>
              ))}
            </div>
          )}
        </td>
        <th scope="row" className={cell}>Total</th>
        <td className={`${cell} text-right font-semibold tabular-nums`}>{amount(offering.totalCents)}</td>
      </tr>
    </tbody>
  );
}
