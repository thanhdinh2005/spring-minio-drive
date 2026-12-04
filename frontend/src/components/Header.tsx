import { useEffect, useRef, useState, type FormEvent } from "react";
import { CircleHelp, Menu, PanelLeftClose, PanelLeftOpen, Search, Settings, ChevronDown, LogOut, UserRound, X } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import type { AccountSummary } from "../services/account";

export default function Header({ account, accountLoading, sidebarCollapsed, onMenu, onToggleSidebar, onLogout }: {
  account: AccountSummary | null;
  accountLoading: boolean;
  sidebarCollapsed: boolean;
  onMenu: () => void;
  onToggleSidebar: () => void;
  onLogout: () => void;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [searchText, setSearchText] = useState(new URLSearchParams(location.search).get("q") ?? "");
  const menuRef = useRef<HTMLDivElement>(null);
  const displayName = account?.displayName ?? "Tài khoản";
  const initial = displayName.trim().charAt(0).toLocaleUpperCase() || "?";

  useEffect(() => {
    setAccountMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => { setSearchText(location.pathname === "/drive/search" ? new URLSearchParams(location.search).get("q") ?? "" : ""); }, [location.pathname, location.search]);
  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const term = searchText.trim();
    if (!term) { if (location.pathname === "/drive/search") navigate("/drive"); return; }
    navigate(`/drive/search?q=${encodeURIComponent(term)}`);
  };

  useEffect(() => {
    if (!accountMenuOpen) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) setAccountMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAccountMenuOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [accountMenuOpen]);

  return <header className="top-header">
    <button className="sidebar-toggle" onClick={onToggleSidebar} aria-label={sidebarCollapsed ? "Mở rộng thanh điều hướng" : "Thu gọn thanh điều hướng"} title={sidebarCollapsed ? "Mở rộng thanh điều hướng" : "Thu gọn thanh điều hướng"}>{sidebarCollapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}</button>
    <button className="mobile-menu" onClick={onMenu} aria-label="Mở điều hướng"><Menu size={22} /></button>
    <form className="search-box" onSubmit={submitSearch} role="search">
      <button className="header-search-submit" type="submit" aria-label="Search"><Search size={19} aria-hidden="true" /></button>
      <input type="search" placeholder="Search My Drive" aria-label="Search My Drive" value={searchText} onChange={(event) => setSearchText(event.target.value)} />
      {searchText && <button className="header-search-submit" type="button" aria-label="Clear search" onClick={() => { setSearchText(""); if (location.pathname === "/drive/search") navigate("/drive"); }}><X size={17} /></button>}
    </form>
    <div className="header-actions">
      <button className="icon-button" aria-label="Trợ giúp" title="Trợ giúp" onClick={() => navigate("/help")}><CircleHelp size={20} /></button>
      <button className="icon-button" aria-label="Cài đặt" title="Cài đặt" onClick={() => navigate("/settings")}><Settings size={20} /></button>
      <div className="account-menu-wrap" ref={menuRef}>
        <button className="account-trigger" aria-label="Mở menu tài khoản" aria-haspopup="menu" aria-expanded={accountMenuOpen} onClick={() => setAccountMenuOpen((open) => !open)}>
          <span className="avatar">{initial}</span><ChevronDown size={15} />
        </button>
        {accountMenuOpen && <div className="account-dropdown" role="menu">
          <div className="account-dropdown-summary"><span className="avatar avatar-large">{initial}</span><div><strong>{accountLoading ? "Đang tải tài khoản…" : displayName}</strong><span>{account?.email ?? "Thông tin chưa khả dụng"}</span></div></div>
          {account?.plan && <div className="account-plan"><UserRound size={15} /> Gói {account.plan}</div>}
          <div className="dropdown-divider" />
          <button role="menuitem" className="dropdown-item" onClick={() => { setAccountMenuOpen(false); navigate("/settings"); }}><Settings size={17} /> Cài đặt</button>
          <button role="menuitem" className="dropdown-item dropdown-logout" onClick={onLogout}><LogOut size={17} /> Đăng xuất</button>
        </div>}
      </div>
    </div>
  </header>;
}
