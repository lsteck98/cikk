import { useEffect } from "react";
import { matchPath, Navigate, Outlet, useLocation, useParams } from "react-router-dom";
import AdminHeader from "../components/AdminHeader";
import Sidebar from "../components/Sidebar";

const pageTitles = [
  ["", "Dashboard"],
  ["users/active", "Active Users"],
  ["users/waiting", "Waiting Approval"],
  ["users", "Active Users"],
  ["service-perfecting", "Service Perfecting Meeting"],
  ["service-perfecting/create", "Create Service Perfecting Meeting"],
  ["service-perfecting/:id/edit", "Edit Service Perfecting Meeting"],
  ["service-perfecting/:id/messages/create", "Create Service Perfecting Message"],
  ["service-perfecting/:id/messages/:messageId/edit", "Edit Service Perfecting Message"],
  ["events", "Event Registration"],
  ["events/create", "Create Event"],
  ["events/:id/view", "View Event"],
  ["events/:id/edit", "Edit Event"],
  ["offering", "Offering Received"],
  ["church-news", "Church News"],
  ["church-news/create", "Create Church News"],
  ["church-news/:id/edit", "Edit Church News"],
];

export default function AdminLayout() {
  const { lang } = useParams();
  const { pathname, search, hash } = useLocation();

  useEffect(() => {
    const match = pageTitles.find(([path]) =>
      matchPath(path ? `/:lang/admin/${path}` : "/:lang/admin", pathname)
    );
    document.title = `Church in KK | ${match?.[1] ?? "Page not found"}`;
  }, [pathname]);

  if (!["en", "zh", "bm"].includes(lang)) {
    return <Navigate to={`/en${pathname.slice(pathname.indexOf("/", 1))}${search}${hash}`} replace />;
  }

  return (
    <div className="min-h-screen bg-[#f8f9fb] text-gray-800">
      <AdminHeader lang={lang} />
      <Sidebar />
      <main className="px-4 pb-10 pt-4 lg:ml-56 lg:px-6">
        <div className="mx-auto w-full max-w-[1600px]">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
