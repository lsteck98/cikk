import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Plus, Trash2 } from "lucide-react";

import { eventsRequest } from "./eventsApi";

export default function EventList() {
  const { lang = "en" } = useParams();

  const base = `/${lang}/admin/events`;

  const [searchParams, setSearchParams] = useSearchParams();
  const requestedPage = searchParams.get("page") ?? "1";
  const [result, setResult] = useState(null);
  const [revision, setRevision] = useState(0);
  const [deleteError, setDeleteError] = useState("");
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    eventsRequest(`?${new URLSearchParams({ page: requestedPage })}`, { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setResult({ requestedPage, revision, data }); })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ requestedPage, revision, error: error.message });
      });
    return () => controller.abort();
  }, [requestedPage, revision]);

  const current = result?.requestedPage === requestedPage && result.revision === revision ? result : null;
  const { events, page, limit, total, totalPages } = current?.data ?? {};
  const pageSuffix = page > 1 ? `?page=${page}` : "";
  const firstPage = Math.max(1, Math.min(page - 2, totalPages - 4));
  const visiblePages = totalPages
    ? Array.from({ length: Math.min(5, totalPages) }, (_, index) => firstPage + index)
    : [];
  const pageButtonClass = "rounded border border-gray-300 px-3 py-1.5 hover:bg-gray-100 disabled:opacity-40";

  function goToPage(number) {
    setDeleteError("");
    setSearchParams(number > 1 ? { page: String(number) } : {});
  }

  function getStatusColor(status) {
    switch (status) {
      case "Open":
        return "text-[#007bff]";

      case "Closed":
        return "text-[#ff3300]";

      case "Event ended":
        return "text-gray-500";

      default:
        return "text-gray-600";
    }
  }

  async function handleDelete(event) {
    if (!window.confirm(`Delete “${event.titleEN}”?`)) return;
    setDeleteError("");
    setDeletingId(event.id);
    try {
      await eventsRequest(`/${event.id}`, { method: "DELETE" });
      setRevision((value) => value + 1);
    } catch (error) {
      setDeleteError(error.message);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="w-full bg-white p-4">

      {/* Page Header */}
      <div className="mb-4 flex items-center justify-between border-b-[3px] border-[#d1d5db] pb-3">

        <h1 className="text-[23px] font-medium text-[#333333]">
          Event Registration
        </h1>

        <Link
          to={`${base}/create`}
          className="flex items-center gap-1 text-sm font-bold text-[#3989bc] hover:underline"
        >
          <Plus size={17} strokeWidth={3} />
          Add New
        </Link>

      </div>

      {(current?.error || deleteError) && <p role="alert" className="mb-3 text-sm text-red-700">{current?.error || deleteError}</p>}

      {/* Event Table */}
      <div className="overflow-x-auto">

        <table className="w-full min-w-212.5 border-collapse text-sm text-[#333333]">

          <thead>
            <tr className="bg-[#fafafa]">

              <th className="w-[60%] border border-gray-200 p-2.5 text-left">
                Event
              </th>

              <th className="w-[18%] border border-gray-200 p-2.5 text-left">
                Date
              </th>

              <th className="w-[10%] border border-gray-200 p-2.5 text-left">
                Status
              </th>

              <th className="w-[12%] border border-gray-200 p-2.5 text-right">
                Action
              </th>

            </tr>
          </thead>

          <tbody>

            {events?.map((event) => {
              const { status } = event;

              return (
                <tr
                  key={event.id}
                  className="hover:bg-gray-50"
                >

                  {/* Event Name */}
                  <td className="border border-gray-200 p-2.5">
                    {event.titleEN}
                  </td>

                  {/* Event Date */}
                  <td className="whitespace-nowrap border border-gray-200 p-2.5">
                    {[event.from, event.to].filter(Boolean).join(" – ") || "—"}
                  </td>

                  {/* Status */}
                  <td className="border border-gray-200 p-2.5">

                    <span
                      className={`font-bold ${getStatusColor(
                        status
                      )}`}
                    >
                      {status}
                    </span>

                  </td>

                  {/* Actions */}
                  <td className="border border-gray-200 p-2.5">

                    <div className="flex items-center justify-end gap-4 font-semibold">

                      <Link
                        to={`${base}/${event.id}/view${pageSuffix}`}
                        className="text-blue-700 hover:underline"
                      >
                        View
                      </Link>

                      <Link
                        to={`${base}/${event.id}/edit${pageSuffix}`}
                        className="text-green-700 hover:underline"
                      >
                        Edit
                      </Link>

                      <button
                        type="button"
                        title="Delete Event"
                        aria-label={`Delete ${event.titleEN}`}
                        disabled={deletingId !== null}
                        onClick={() => handleDelete(event)}
                        className="text-red-600 hover:text-red-800 disabled:opacity-50"
                      >
                        <Trash2 size={15} />
                      </button>

                    </div>

                  </td>

                </tr>
              );
            })}

            {/* Empty Table */}
            {(!events || events.length === 0) && (
              <tr>
                <td
                  colSpan={4}
                  className="border border-gray-200 p-8 text-center text-gray-500"
                >
                  {events ? "No events found." : current?.error ? "Events unavailable." : "Loading events…"}
                </td>
              </tr>
            )}

          </tbody>

        </table>

      </div>

      {total > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
          <p className="text-gray-600">Showing {(page - 1) * limit + 1}–{(page - 1) * limit + events.length} of {total} events</p>
          {totalPages > 1 && (
            <nav aria-label="Event list pages" className="flex flex-wrap items-center gap-2">
              <button type="button" disabled={page === 1} onClick={() => goToPage(page - 1)} className={pageButtonClass}>
                Previous
              </button>
              {visiblePages.map((number) => (
                <button
                  key={number} type="button" aria-label={`Page ${number}`}
                  aria-current={number === page ? "page" : undefined}
                  onClick={() => goToPage(number)}
                  className={number === page ? "rounded border border-sky-800 bg-sky-800 px-3 py-1.5 text-white" : pageButtonClass}
                >
                  {number}
                </button>
              ))}
              <button type="button" disabled={page === totalPages} onClick={() => goToPage(page + 1)} className={pageButtonClass}>
                Next
              </button>
            </nav>
          )}
        </div>
      )}

    </section>
  );
}
