import { useCallback, useEffect, useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import Sidebar from "./Sidebar";
import Header from "./Header";
import { getAccountSummary, type AccountSummary } from "../services/account";
import { useSession } from "../services/SessionContext";
import { signOutGoogle } from "../services/firebase";

export default function AppLayout() {
  const navigate = useNavigate();
  const { logout: endSession, user: sessionUser, status: sessionStatus } = useSession();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [account, setAccount] = useState<AccountSummary | null>(null);
  const [accountLoading, setAccountLoading] = useState(true);
  const [accountUnavailable, setAccountUnavailable] = useState(false);

  const refreshAccount = useCallback(async () => {
    const token = localStorage.getItem("accessToken");
    if (!token) return false;
    try {
      const summary = await getAccountSummary(sessionUser ?? undefined);
      if (localStorage.getItem("accessToken") !== token) return false;
      setAccount(summary);
      const hasStorageData = summary.storageUsed !== undefined && summary.storageLimit !== undefined;
      setAccountUnavailable(!hasStorageData);
      return hasStorageData;
    } catch {
      if (localStorage.getItem("accessToken") !== token) return false;
      setAccountUnavailable(true);
      return false;
    }
  }, [sessionUser]);

  useEffect(() => {
    let active = true;
    if (sessionStatus !== "authenticated" || !sessionUser) {
      setAccount(null); setAccountUnavailable(false); setAccountLoading(false);
      return () => { active = false; };
    }
    setAccount({ id: sessionUser.id, email: sessionUser.email, displayName: sessionUser.displayName, plan: sessionUser.plan });
    setAccountLoading(true);
    refreshAccount().finally(() => {
      if (active) setAccountLoading(false);
    });
    return () => { active = false; };
  }, [refreshAccount, sessionStatus, sessionUser]);

  const logout = () => {
    setAccount(null); setAccountUnavailable(false);
    endSession();
    void signOutGoogle().catch(() => undefined);
    navigate("/login", { replace: true });
  };

  return (
    <div className={`app-container${sidebarCollapsed ? " sidebar-collapsed" : ""}`}>
      {mobileMenuOpen && <button className="sidebar-backdrop" aria-label="Đóng điều hướng" onClick={() => setMobileMenuOpen(false)} />}
      <Sidebar
        open={mobileMenuOpen}
        collapsed={sidebarCollapsed}
        account={account}
        accountLoading={accountLoading}
        accountUnavailable={accountUnavailable}
        onNavigate={() => setMobileMenuOpen(false)}
      />
      <main className="main-content">
        <Header
          account={account}
          accountLoading={accountLoading}
          sidebarCollapsed={sidebarCollapsed}
          onMenu={() => setMobileMenuOpen((open) => !open)}
          onToggleSidebar={() => setSidebarCollapsed((collapsed) => !collapsed)}
          onLogout={logout}
        />
        <div className="route-content"><Outlet context={{ account, accountLoading, accountUnavailable, refreshAccount }} /></div>
      </main>
    </div>
  );
}
