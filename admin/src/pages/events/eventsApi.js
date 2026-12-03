export async function eventsRequest(path = "", options) {
  const response = await fetch(`/api/admin/events${path}`, options);
  if (!response.ok) {
    if (response.headers.get("content-type")?.includes("application/json")) {
      throw new Error((await response.json()).error);
    }
    if (response.status === 413) throw new Error("The event descriptions are too large.");
    if (response.status === 404) throw new Error("The event or registration could not be found.");
    throw new Error("The event service is unavailable. Please try again.");
  }
  if (response.status !== 204) return response.json();
}

export function eventJson(method, data) {
  return { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) };
}
