
import { Fragment } from "react";
import { NavLink, useMatch, useParams } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  FileText,
  HandCoins,
  Newspaper,
  CalendarDays,
  ChevronRight,
} from "lucide-react";

export default function Sidebar() {
  const { lang = "en" } = useParams();

  const usersOpen = useMatch("/:lang/admin/users/*");
  const adminBase = `/${lang}/admin`;

  const menuItems = [
    {
      name: "Dashboard",
      path: "",
      icon: LayoutDashboard,
    },
    {
      name: "Users",
      path: "users",
      icon: Users,
      submenu: true,
    },
    {
      name: "Service Perfecting",
      path: "service-perfecting",
      icon: FileText,
    },
    {
      name: "Offering",
      path: "offering",
      icon: HandCoins,
    },
    {
      name: "Church News",
      path: "church-news",
      icon: Newspaper,
    },
    {
      name: "Event Registration",
      path: "events",
      icon: CalendarDays,
    },
  ];

  return (
    <aside className="border-b border-gray-200 bg-white shadow-sm lg:fixed lg:inset-y-0 lg:top-12 lg:left-0 lg:w-56 lg:overflow-y-auto lg:border-r">
      <nav aria-label="Admin navigation" className="flex overflow-x-auto pb-2 lg:block">
        {menuItems.map((item) => {
          const Icon = item.icon;

          return (
            <Fragment key={item.name}>
              <NavLink
                to={`${adminBase}${item.path ? `/${item.path}` : ""}`}
                end={!item.path}
                className={({ isActive }) =>
                  `flex shrink-0 items-center justify-between gap-2 whitespace-nowrap px-4 py-3 text-[14px] font-semibold transition-colors ${
                    isActive
                      ? "bg-[#eef1f8] text-[#304780]"
                      : "text-[#666] hover:bg-gray-100 hover:text-[#304780]"
                  }`
                }
              >
                <span className="flex items-center gap-3">
                  <Icon size={16} />
                  {item.name}
                </span>

                {item.submenu && (
                  <ChevronRight size={14} className="text-gray-400" />
                )}
              </NavLink>
              {item.path === "users" && usersOpen && (
                <div className="flex shrink-0 items-center lg:block">
                  {[
                    ["active", "Active"],
                    ["waiting", "Waiting Approval"],
                  ].map(([path, label]) => (
                    <NavLink
                      key={path}
                      to={`${adminBase}/users/${path}`}
                      className={({ isActive }) => `block whitespace-nowrap px-4 py-2 text-sm font-semibold lg:pl-11 ${isActive ? "text-sky-700" : "text-gray-600 hover:bg-gray-100"}`}
                    >
                      {label}
                    </NavLink>
                  ))}
                </div>
              )}
            </Fragment>
          );
        })}
      </nav>
    </aside>
  );
}
