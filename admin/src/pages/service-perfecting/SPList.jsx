import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Plus, Pencil } from "lucide-react";

function formatDate(date) {
  if (!date || date === "0000-00-00") return "—";
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-GB");
}

export default function SPList() {
  const { lang = "en" } = useParams();
  return <MeetingList key={lang} lang={lang} />;
}

function MeetingList({ lang }) {
  const [meetings, setMeetings] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [statusError, setStatusError] = useState("");
  const [updatingId, setUpdatingId] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadMeetings() {
      try {
        const params = new URLSearchParams({ lang });
        const response = await fetch(`/api/admin/service-perfecting?${params}`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Request failed");
        setMeetings(await response.json());
      } catch {
        if (!controller.signal.aborted) setLoadFailed(true);
      }
    }

    loadMeetings();
    return () => controller.abort();
  }, [lang]);

  async function changeStatus(meeting) {
    const status = meeting.status === "Published" ? "Pending" : "Published";
    const question = status === "Pending"
      ? `Set “${meeting.name}” to Pending?`
      : `Publish “${meeting.name}” ?`;
    if (!window.confirm(question)) return;

    setUpdatingId(meeting.id);
    setStatusError("");
    try {
      const response = await fetch(`/api/admin/service-perfecting/${meeting.id}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) throw new Error("Could not change the post status.");
      setMeetings((list) => list.map((entry) => entry.id === meeting.id
        ? { ...entry, status }
        : entry));
    } catch {
      setStatusError("Could not change the post status. Please try again.");
    } finally {
      setUpdatingId(null);
    }
  }

  const notice = loadFailed
    ? "Could not load Service Perfecting meetings."
    : meetings === null
      ? "Loading meetings…"
      : meetings.length === 0
        ? "No Service Perfecting meetings found."
        : null;

  return (
    <div className="w-full">
      {/* Page title and Add New */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b-2 border-gray-200 pb-4">
        <h1 className="text-xl font-medium text-gray-800">
          Service Perfecting Meeting
        </h1>

        <Link
          to="create"
          className="inline-flex items-center gap-2 rounded bg-[#2584b8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1b6d9b]"
        >
          <Plus size={17} />
          Add New
        </Link>
      </div>

      {statusError && <p role="alert" className="mb-3 text-sm text-red-700">{statusError}</p>}

      {/* Meeting list */}
      <div className="overflow-x-auto rounded border border-gray-200 bg-white">
        <table className="w-full min-w-200 border-collapse text-sm">
          <thead className="bg-[#f5f6f8] text-left text-gray-700">
            <tr>
              <th className="border-b p-3">Date</th>
              <th className="border-b p-3">Meeting Name</th>
              <th className="border-b p-3">Status</th>
              <th className="border-b p-3 text-right">Action</th>
            </tr>
          </thead>

          <tbody>
            {notice && (
              <tr>
                <td colSpan={4} className="p-3 text-gray-600">
                  <span role={loadFailed ? "alert" : "status"}>{notice}</span>
                </td>
              </tr>
            )}
            {meetings?.map((meeting) => (
              <MeetingRows
                key={meeting.id}
                meeting={meeting}
                onChangeStatus={changeStatus}
                statusDisabled={updatingId !== null}
                updatingStatus={updatingId === meeting.id}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function MeetingRows({ meeting, onChangeStatus, statusDisabled, updatingStatus }) {
  const editPath = `${meeting.id}/edit`;

  return (
    <>
      {/* Main meeting row */}
      <tr className="border-b bg-[#f8f9fb]">
        <td className="p-3 align-top">
          {formatDate(meeting.date)}
        </td>

        <td className="p-3 align-top font-semibold text-[#304780]">
          {meeting.name}
        </td>

        <td className="p-3 align-top">
          <button
            type="button"
            onClick={() => onChangeStatus(meeting)}
            disabled={statusDisabled}
            aria-label={`Change status for ${meeting.name}. Currently ${meeting.status}`}
            className={`rounded px-2 py-1 font-semibold hover:brightness-95 disabled:opacity-60 ${
              meeting.status === "Published" ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-800"
            }`}
          >
            {updatingStatus ? "Updating…" : meeting.status}
          </button>
        </td>

        <td className="p-3 align-top">
          <div className="flex items-center justify-end gap-4">
            <Link
              to={editPath}
              aria-label={`Edit ${meeting.name}`}
              title="Edit Meeting"
              className="text-sky-600 hover:text-sky-800"
            >
              <Pencil size={16} />
            </Link>
          </div>
        </td>
      </tr>

      {/* Messages under each meeting */}
      {meeting.messages.map((message) => (
        <tr key={message.id} className="border-b hover:bg-gray-50">
          <td className="p-3" />

          <td className="p-3 text-gray-700">
            {message.title}
          </td>

          <td className="p-3" />

          <td className="p-3">
            <Link
              to={`${meeting.id}/messages/${message.id}/edit`}
              aria-label={`Edit message ${message.title}`}
              title="Edit Message"
              className="ml-auto block w-fit text-sky-600 hover:text-sky-800"
            >
              <Pencil size={16} />
            </Link>
          </td>
        </tr>
      ))}
    </>
  );
}
