import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ArrowLeft, ArrowDown, ArrowUp, ChevronsUpDown, Download, FileText } from "lucide-react";
import { eventJson, eventsRequest } from "./eventsApi";

const paymentColors = {
  Unpaid: "text-red-700",
  Processing: "text-amber-700",
  Paid: "text-green-700",
};

const statusOrder = { Pending: 0, Registered: 1, Rejected: 2, Unknown: 3 };
const registrationOption = (row) => row.trainingType || row.registrationOption;
const receiptLabel = (row) => row.receiptAvailable ? "Pay Slip" : row.hasReceipt ? "Unavailable" : "";
const eventDateRange = (event) => {
  if (event.from === event.to) return event.from;
  return [event.from, event.to].filter(Boolean).join(" – ");
};
const cellClass = "px-3 py-2 align-middle";

function csvValue(value) {
  const text = String(value ?? "");
  const safeText = /^\s*[=+\-@]/.test(text) ? "'" + text : text;
  return `"${safeText.replaceAll('"', '""')}"`;
}

export default function EventView() {
  const { lang = "en", id } = useParams();
  return <EventDetails key={id} lang={lang} id={id} />;
}

function EventDetails({ lang, id }) {
  const { search: returnQuery } = useLocation();
  const base = `/${lang}/admin/events${returnQuery}`;
  const [event, setEvent] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [saving, setSaving] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState({ key: "status", ascending: true });

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    Promise.all([eventsRequest(`/${id}`, options), eventsRequest(`/${id}/registrations`, options)])
      .then(([{ event }, registrations]) => {
        if (controller.signal.aborted) return;
        setEvent(event);
        setParticipants(registrations);
      })
      .catch((error) => { if (!controller.signal.aborted) setLoadError(error.message); });
    return () => controller.abort();
  }, [id]);

  const columns = [
    { key: "name", label: "English Name", value: (row) => row.fullName },
    { key: "chinese", label: "中文名", value: (row) => row.chineseName },
    { key: "hall", label: "Hall/District", value: (row) => row.hall || row.locality },
    { key: "language", label: "Language", value: (row) => row.language },
    ...(event?.requireAge ? [{ key: "age", label: "Age", value: (row) => row.age }] : []),
    ...(event?.requireIC ? [{ key: "ic", label: "IC Number/Passport", value: (row) => row.icNumber }] : []),
    { key: "payment", label: "Payment Status", value: (row) => row.paymentStatus },
    { key: "receipt", label: "Receipt", value: receiptLabel },
    ...(event?.videoTraining || event?.registrationOption
      ? [{ key: "option", label: "Registration Option", value: registrationOption }]
      : []),
    { key: "registered", label: "Registered On", value: (row) => row.registeredAt },
    { key: "status", label: "Status", value: (row) => row.registrationStatus },
  ];

  const includes = (items, value) => items.some((item) => String(item ?? "").toLowerCase().includes(value));
  const searchTerm = search.trim().toLowerCase();
  const filterTerm = filter.trim().toLowerCase();
  const sortColumn = columns.find(({ key }) => key === sort.key);
  const sorted = participants.filter((row) =>
    (!searchTerm || includes([row.fullName, row.chineseName, row.email, row.phone], searchTerm)) &&
    (!filterTerm || includes(columns.map(({ value }) => value(row)), filterTerm)),
  ).sort((a, b) => {
    let order;
    if (sort.key === "status") {
      order = (statusOrder[a.registrationStatus] ?? 3) - (statusOrder[b.registrationStatus] ?? 3);
    } else {
      const left = String(sortColumn?.value(a) ?? "");
      const right = String(sortColumn?.value(b) ?? "");
      order = left.localeCompare(right, undefined, { numeric: true });
    }
    return (sort.ascending ? order : -order) || a.id - b.id;
  });
  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const offset = (currentPage - 1) * pageSize;

  async function updateRow(row, action, status) {
    const field = action === "payment" ? "paymentStatus" : "registrationStatus";
    if (action !== "payment") {
      const verb = status === "Registered" ? "Accept" : "Reject";
      if (!window.confirm(`${verb} the registration for “${row.fullName}”?`)) return;
    }
    setActionError("");
    setSaving(true);
    try {
      await eventsRequest(`/${id}/registrations/${row.id}/${action}`, eventJson("PUT", { status }));
      setParticipants((previous) => previous.map((candidate) =>
        candidate.id === row.id ? { ...candidate, [field]: status } : candidate,
      ));
    } catch (error) {
      setActionError(error.message);
    } finally {
      setSaving(false);
    }
  }

  function download() {
    const headers = [...columns.map(({ label }) => label), "Email", "Phone Number"];
    const values = sorted.map((row) => [...columns.map(({ value }) => value(row)), row.email, row.phone]);
    const csv = [headers, ...values].map((row) => row.map(csvValue).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `event-${id}-registrations.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function renderCell(column, row) {
    switch (column.key) {
      case "name":
        return <span className={`font-semibold ${row.gender === "Sister" ? "text-[#851945]" : "text-[#304780]"}`}>{row.fullName}</span>;
      case "payment":
        return (
          <select
            aria-label={`Payment status for ${row.fullName}`}
            value={row.paymentStatus}
            disabled={saving}
            onChange={(event) => updateRow(row, "payment", event.target.value)}
            className={`cursor-pointer appearance-none rounded bg-transparent px-1 font-semibold hover:ring-1 hover:ring-gray-300 disabled:opacity-60 ${paymentColors[row.paymentStatus] ?? ""}`}
          >
            {Object.keys(paymentColors).map((status) => <option key={status}>{status}</option>)}
          </select>
        );
      case "receipt":
        return row.receiptAvailable ? (
          <a href={`/api/admin/events/${id}/registrations/${row.id}/receipt`} className="inline-flex items-center gap-1 text-blue-700 hover:underline" download>
            <FileText size={14} aria-hidden="true" /> Pay Slip
          </a>
        ) : row.hasReceipt ? <span className="text-gray-500">File unavailable</span> : null;
      case "option":
        return <span className={row.trainingType === "Full-time" ? "font-semibold text-teal-700" : row.trainingType ? "font-semibold text-blue-600" : ""}>
          {registrationOption(row)}
        </span>;
      case "status":
        return (
          <div className="flex items-center gap-1 font-semibold">
            {row.registrationStatus === "Registered" && <span className="text-green-700">Registered</span>}
            {row.registrationStatus === "Rejected" && <span className="text-gray-600">Rejected</span>}
            {row.registrationStatus === "Rejected" && <span aria-hidden="true">/</span>}
            {row.registrationStatus !== "Registered" && (
              <button type="button" disabled={saving} onClick={() => updateRow(row, "status", "Registered")} className="text-sky-700 hover:underline disabled:opacity-60">Accept</button>
            )}
            {row.registrationStatus !== "Rejected" && (
              <>
                <span aria-hidden="true">/</span>
                <button type="button" disabled={saving} onClick={() => updateRow(row, "status", "Rejected")} className="text-amber-700 hover:underline disabled:opacity-60">Reject</button>
              </>
            )}
          </div>
        );
      case "age":
      case "registered":
        return column.value(row) ?? "—";
      default:
        return column.value(row);
    }
  }

  return (
    <section className="w-full bg-white p-4">
      <header className="mb-4 flex items-center justify-between gap-4 border-b-[3px] border-gray-300 pb-3">
        <div className="min-w-0">
          <h1 className="text-[23px] font-medium text-gray-800">
            {event?.titleEN || event?.titleZH || event?.titleBM || "Event Registration"}
          </h1>
          {event && eventDateRange(event) && <p className="mt-1 text-sm text-gray-600">{eventDateRange(event)}</p>}
        </div>
        <Link
          to={base}
          className="inline-flex min-h-9 shrink-0 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-[#304780] shadow-sm transition hover:border-indigo-200 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Return</span>
        </Link>
      </header>
      {!event ? (
        <p role={loadError ? "alert" : "status"} className="text-sm">{loadError || "Loading event…"}</p>
      ) : (
        <>
          <form className="flex" onSubmit={(event) => {
            event.preventDefault();
            setSearch(searchInput);
            setPage(1);
          }}>
            <input
              type="search" aria-label="Search by name, email, or phone"
              value={searchInput} onChange={(event) => setSearchInput(event.target.value)}
              placeholder="English name, Chinese name, email, or phone number"
              className="min-w-0 flex-1 rounded-l border border-gray-300 px-3 py-2 text-sm"
            />
            <button type="submit" className="rounded-r bg-green-700 px-4 text-sm font-semibold text-white hover:bg-green-800">Search</button>
          </form>

          <div className="mt-4 flex justify-end">
            <button type="button" onClick={download} disabled={!sorted.length}
              className="inline-flex items-center gap-1 rounded bg-sky-700 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-50">
              Download <Download size={16} aria-hidden="true" />
            </button>
          </div>

          {actionError && <p role="alert" className="mt-4 text-sm text-red-700">{actionError}</p>}

          <div className="mt-6 mb-4 flex flex-wrap items-center justify-between gap-3 text-sm">
            <label className="flex items-center gap-2 font-medium">
              Show
              <select value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1); }}
                className="rounded border border-gray-300 px-2 py-1">
                {[10, 25, 50, 100].map((size) => <option key={size}>{size}</option>)}
              </select>
              entries
            </label>
            <label className="flex items-center gap-2 font-medium">
              Search
              <input type="search" value={filter} onChange={(event) => { setFilter(event.target.value); setPage(1); }}
                className="rounded border border-gray-300 px-2 py-1 font-normal" />
            </label>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-max border-collapse text-left text-sm">
              <thead className="bg-gray-50">
                <tr>
                  {columns.map(({ key, label }) => {
                    const active = key === sort.key;
                    const Icon = !active ? ChevronsUpDown : sort.ascending ? ArrowUp : ArrowDown;
                    return (
                      <th key={key} scope="col" aria-sort={active ? (sort.ascending ? "ascending" : "descending") : undefined}
                        className="border-x border-b border-gray-200">
                        <button type="button" className="flex w-full items-center justify-between gap-3 whitespace-nowrap px-3 py-3 text-left hover:bg-gray-100"
                          onClick={() => { setSort({ key, ascending: !active || !sort.ascending }); setPage(1); }}>
                          {label}<Icon size={14} className={active ? "text-indigo-700" : "text-gray-400"} aria-hidden="true" />
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {sorted.slice(offset, offset + pageSize).map((row) => (
                  <tr key={row.id} className="hover:bg-gray-50">
                    {columns.map((column) => <td key={column.key} className={cellClass}>{renderCell(column, row)}</td>)}
                  </tr>
                ))}
                {!sorted.length && (
                  <tr><td colSpan={columns.length} className="px-3 py-8 text-center text-gray-600">No registrations found.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          {sorted.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
              <p className="text-gray-600">Showing {offset + 1}–{Math.min(offset + pageSize, sorted.length)} of {sorted.length}</p>
              {totalPages > 1 && (
                <nav aria-label="Registration pages" className="flex items-center gap-2">
                  <button type="button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}
                    className="rounded border border-gray-300 px-3 py-1 disabled:opacity-40">Previous</button>
                  <span>Page {currentPage} of {totalPages}</span>
                  <button type="button" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)}
                    className="rounded border border-gray-300 px-3 py-1 disabled:opacity-40">Next</button>
                </nav>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
