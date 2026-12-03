import { Link, Navigate, Route, Routes } from "react-router-dom";

import AdminLayout from "./layouts/AdminLayout";
import Dashboard from "./pages/Dashboard";
import EventForm from "./pages/events/EventForm";
import EventList from "./pages/events/EventList";
import EventView from "./pages/events/EventView";
import SPList from "./pages/service-perfecting/SPList";
import SPForm from "./pages/service-perfecting/SPForm";
import { ChurchNewsForm, ChurchNewsList } from "./pages/church-news/ChurchNews";
import OfferingList from "./pages/offerings/OfferingList";
import UserList from "./pages/users/UserList";
import SPTitleForm from "./pages/service-perfecting/SPTitleForm";

export default function App() {
  return (
    <Routes>
      <Route path="/:lang/admin" element={<AdminLayout />}>
        <Route index element={<Dashboard />} />

        <Route path="service-perfecting">
          <Route index element={<SPList />} />
          <Route path="create" element={<SPForm />} />
          <Route path=":id/messages/create" element={<SPForm />} />
          <Route path=":id/edit" element={<SPTitleForm />} />
          <Route path=":id/messages/:messageId/edit" element={<SPTitleForm />} />
        </Route>

        <Route path="events">
          <Route index element={<EventList />} />
          <Route path="create" element={<EventForm key="create" />} />
          <Route path=":id/view" element={<EventView />} />
          <Route path=":id/edit" element={<EventForm key="edit" />} />
        </Route>

        <Route path="users">
          <Route index element={<Navigate to="active" replace />} />
          <Route path="active" element={<UserList key="active" />} />
          <Route path="waiting" element={<UserList key="waiting" waiting />} />
        </Route>

        <Route path="offering" element={<OfferingList />} />

        <Route path="church-news">
          <Route index element={<ChurchNewsList />} />
          <Route path="create" element={<ChurchNewsForm />} />
          <Route path=":id/edit" element={<ChurchNewsForm />} />
        </Route>

        <Route
          path="*"
          element={<AdminNotice title="Page not found" description="Check the address or choose a section from the menu." />}
        />
      </Route>

      <Route path="*" element={<Navigate to="/en/admin" replace />} />
    </Routes>
  );
}

function AdminNotice({ title, description = "This section is not available yet." }) {
  return (
    <section>
      <h1 className="text-xl font-medium">{title}</h1>
      <p className="mt-2 text-sm text-gray-600">{description}</p>
      <Link to=".." className="mt-3 inline-block text-sm text-sky-700 underline">Back to Dashboard</Link>
    </section>
  );
}
