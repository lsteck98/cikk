import { useEffect, useState } from "react";
import { Check } from "lucide-react";

const columns = ["English Name", "中文名", "Email", "Phone", "Locality", "Hall", "Status", "Access", "Registration", "Action"];
const dateLabel = (value) => value && !value.startsWith("0000-00-00") ? value : "—";

export default function UserList({ waiting = false }) {
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(50);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  const [updatingId, setUpdatingId] = useState(null);
  const [statusError, setStatusError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const query = new URLSearchParams({ status: waiting ? "waiting" : "active", search, limit, page }).toString();

  useEffect(() => {
    const controller = new AbortController();
    async function loadUsers() {
      try {
        const response = await fetch(`/api/admin/users?${query}`, { signal: controller.signal });
        if (!response.ok) throw new Error("Could not load users");
        const data = await response.json();
        if (!controller.signal.aborted) setResult({ ...data, query, revision });
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }
    loadUsers();
    return () => controller.abort();
  }, [query, revision]);

  async function changeStatus(user) {
    const question = waiting
      ? `Approve “${user.name}” and move them to Active Users?`
      : `Remove approval for “${user.name}” and move them to Waiting Approval?`;
    if (!window.confirm(question)) return;

    setUpdatingId(user.id);
    setStatusError("");
    setStatusMessage("");
    try {
      const response = await fetch(`/api/admin/users/${user.id}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: waiting ? "active" : "waiting" }),
      });
      if (!response.ok) throw new Error("Status update failed");
      setError(false);
      setRevision((current) => current + 1);
      setStatusMessage(waiting ? "User approved." : "User moved to Waiting Approval.");
    } catch {
      setStatusError("Could not update the user’s approval status. Please try again.");
    } finally {
      setUpdatingId(null);
    }
  }

  const data = result?.query === query && result.revision === revision ? result : null;
  const changePage = (nextPage) => {
    setError(false);
    setPage(nextPage);
  };
  const canGoBack = data && data.page > 1;
  const canGoForward = data && data.page * limit < data.total;

  return (
    <section className="w-full bg-white p-4">
      <h1 className="border-b-[3px] border-[#d1d5db] pb-3 text-[23px] font-medium text-[#333]">
        {waiting ? "Users Waiting Approval" : "Active Users"}
      </h1>

      <div className="my-4 flex flex-wrap items-center justify-between gap-3 text-sm">
        <label className="flex items-center gap-2 font-semibold">
          Show
          <select
            value={limit}
            onChange={(event) => {
              setLimit(Number(event.target.value));
              changePage(1);
            }}
            className="rounded border border-gray-300 bg-white px-2 py-1"
          >
            {[10, 25, 50, 100].map((size) => <option key={size}>{size}</option>)}
          </select>
          entries
        </label>
        <label className="flex items-center gap-2 font-semibold">
          Search
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              changePage(1);
            }}
            placeholder="Name, email, or phone"
            className="rounded border border-gray-300 px-2 py-1 font-normal"
          />
        </label>
      </div>

      {statusError && <p role="alert" className="mb-3 text-sm text-red-700">{statusError}</p>}
      {statusMessage && <p role="status" className="mb-3 text-sm text-green-700">{statusMessage}</p>}

      <div className="overflow-x-auto">
        <table className="w-full min-w-max border-collapse text-left text-sm">
          <thead className="bg-[#f5f6f8]">
            <tr>
              {columns.map((column) => <th key={column} scope="col" className="border-b border-gray-300 px-3 py-3">{column}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {data?.users.map((user) => (
              <tr key={user.id} className="hover:bg-gray-50">
                <th scope="row" className="px-3 py-2 font-semibold text-[#304780]">{user.name}</th>
                <td className="px-3 py-2">{user.chineseName || "—"}</td>
                <td className="px-3 py-2">{user.email}</td>
                <td className="px-3 py-2">{user.phone}</td>
                <td className="px-3 py-2">{user.locality || "—"}</td>
                <td className="px-3 py-2">{user.hall || "—"}</td>
                <td className="px-3 py-2">
                  {waiting ? <span className="text-amber-800">Pending</span> : (
                    <><Check size={18} className="text-green-700" aria-hidden="true" /><span className="sr-only">Active</span></>
                  )}
                </td>
                <td className="whitespace-nowrap px-3 py-2">{dateLabel(user.lastAccess)}</td>
                <td className="whitespace-nowrap px-3 py-2">{dateLabel(user.registeredAt)}</td>
                <td className="px-3 py-2">
                  <button
                    type="button"
                    disabled={updatingId !== null}
                    onClick={() => changeStatus(user)}
                    className={`whitespace-nowrap rounded border px-2.5 py-1 font-semibold disabled:opacity-50 ${
                      waiting ? "border-green-200 text-green-700 hover:bg-green-50" : "border-gray-300 text-gray-700 hover:bg-gray-100"
                    }`}
                  >
                    {updatingId === user.id ? "Saving…" : waiting ? "Approve" : "Remove Approval"}
                  </button>
                </td>
              </tr>
            ))}
            {(error || !data || data.total === 0) && (
              <tr>
                <td colSpan={columns.length} className="px-3 py-8 text-center text-gray-600">
                  {error ? <span role="alert">Could not load users.</span> : !data ? <span role="status">Loading users…</span> : "No users found."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {data && data.total > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
          <p className="text-gray-600">
            Showing {(data.page - 1) * limit + 1}–{Math.min(data.page * limit, data.total)} of {data.total}
          </p>
          <nav aria-label="User list pages" className="flex items-center gap-2">
            <button type="button" disabled={!canGoBack} onClick={() => changePage(data.page - 1)} className="rounded border border-gray-300 px-3 py-1 disabled:opacity-40">Previous</button>
            <button type="button" disabled={!canGoForward} onClick={() => changePage(data.page + 1)} className="rounded border border-gray-300 px-3 py-1 disabled:opacity-40">Next</button>
          </nav>
        </div>
      )}
    </section>
  );
}
