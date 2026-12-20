import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import IconButton from "../components/IconButton";
import RoleSwitcher from "../components/RoleSwitcher";
import logo from "../assets/logo.png";
import RencanaSuksesi from "./penempatan/RencanaSuksesi";
import ApprovalSuksesor from "./penempatan/ApprovalSuksesor";
import PenetapanTalenta from "./penempatan/PenetapanTalenta";

const MENU_DEFS = [
  { key: "rencana_suksesi", label: "Rencana Suksesi", icon: "fas fa-map-signs" },
  { key: "approval_suksesor", label: "Approval Suksesor", icon: "fas fa-user-check" },
  { key: "penetapan_talenta", label: "Penetapan Talenta", icon: "fas fa-user-tag" },
];

const PenempatanPortal = () => {
  const {
    user,
    verifikatorProfile,
    logout,
  } = useAuth();

  const allowedMenus = useMemo(() => {
    const keys = verifikatorProfile?.penempatan_menus || [];
    return MENU_DEFS.filter((m) => keys.includes(m.key));
  }, [verifikatorProfile]);

  const [activeTab, setActiveTab] = useState("");

  const currentTab = useMemo(() => {
    if (allowedMenus.length === 0) return "";
    return allowedMenus.some((m) => m.key === activeTab)
      ? activeTab
      : allowedMenus[0].key;
  }, [allowedMenus, activeTab]);

  useEffect(() => {
    document.title = "Portal Penempatan Talenta | SIMANTAP";
  }, []);

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900">
      {/* Top Navbar */}
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src={logo} alt="SIMANTAP" className="h-9 w-auto" />
            <div>
              <div className="text-base font-bold text-gray-900 dark:text-white leading-tight">
                Portal Penempatan Talenta
              </div>
              <div className="text-sm text-gray-500 dark:text-gray-400">
                {user?.name} • NIP {user?.nip}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <RoleSwitcher />
            <IconButton
              onClick={logout}
              variant="danger"
              size="lg"
            >
              <i className="fas fa-sign-out-alt mr-2" />
              <span>Keluar</span>
            </IconButton>
          </div>
        </div>

        {/* Sub-menu Tabs for Granted Penempatan Pages */}
        {allowedMenus.length > 0 && (
          <div className="max-w-[1440px] mx-auto px-4 md:px-8 border-t border-gray-200 dark:border-gray-700 flex flex-wrap gap-2 py-2.5">
            {allowedMenus.map((m) => {
              const active = currentTab === m.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setActiveTab(m.key)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                    active
                      ? "bg-blue-50 dark:bg-blue-900 text-[#3085d6] dark:text-blue-200"
                      : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700/40"
                  }`}
                >
                  <i className={m.icon} />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </header>

      <div>
        {currentTab === "rencana_suksesi" && <RencanaSuksesi />}
        {currentTab === "approval_suksesor" && <ApprovalSuksesor />}
        {currentTab === "penetapan_talenta" && <PenetapanTalenta />}
      </div>
    </div>
  );
};

export default PenempatanPortal;
