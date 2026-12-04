import { ArrowUpRight, Cloud, CreditCard, CircleHelp, HardDrive, LayoutDashboard, Settings, Share2, X } from "lucide-react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import type { AccountSummary } from "../services/account";

const primary = [
  { label: "Dashboard", to: "/dashboard", icon: LayoutDashboard },
  { label: "My Drive", to: "/drive", icon: HardDrive },
  { label: "Shared with me", to: "/shared-with-me", icon: Share2 },
];

function formatBytes(bytes?: number) {
  if (bytes === undefined || !Number.isFinite(bytes)) return "—";
  if (bytes < 1024 * 1024) return `${Math.max(0, bytes / 1024).toFixed(0)} KB`;
  const unit = bytes >= 1024 ** 3 ? "GB" : "MB";
  return `${(bytes / (unit === "GB" ? 1024 ** 3 : 1024 ** 2)).toFixed(1)} ${unit}`;
}

export default function Sidebar({
  open, collapsed, account, accountLoading, accountUnavailable, onNavigate,
}: {
  open: boolean;
  collapsed: boolean;
  account: AccountSummary | null;
  accountLoading: boolean;
  accountUnavailable: boolean;
  onNavigate: () => void;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const used = account?.storageUsed;
  const limit = account?.storageLimit;
  const usagePercent = used !== undefined && limit ? Math.min(100, Math.max(0, (used / limit) * 100)) : 0;
  const plan = account?.plan ?? "";
  return <aside className={`sidebar${open ? " sidebar-open" : ""}${collapsed ? " sidebar-is-collapsed" : ""}`}>
    <div className="logo"><div className="logo-icon"><Cloud size={26} /></div><span className="logo-name">Spring Mini Drive</span><button className="close-menu" onClick={onNavigate} aria-label="Đóng menu"><X size={20} /></button></div>
    <nav className="sidebar-nav" aria-label="Main navigation">
      {primary.map(({ label, to, icon: Icon }) => <NavLink key={to} to={to} onClick={onNavigate} title={collapsed ? label : undefined} className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}><Icon size={19} /><span>{label}</span></NavLink>)}
    </nav>
    <div className="sidebar-divider" />
    <nav className="sidebar-nav sidebar-secondary" aria-label="Account navigation">
      <NavLink to="/premium" onClick={onNavigate} title={collapsed ? "Premium" : undefined} className={({ isActive }) => `nav-item ${isActive || location.pathname === "/payment" ? "active" : ""}`}><CreditCard size={19} /><span>Premium</span></NavLink>
      <NavLink to="/settings" onClick={onNavigate} title={collapsed ? "Settings" : undefined} className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}><Settings size={19} /><span>Settings</span></NavLink>
      <NavLink to="/help" onClick={onNavigate} title={collapsed ? "Help" : undefined} className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}><CircleHelp size={19} /><span>Help</span></NavLink>
    </nav>
    <div className="sidebar-bottom">
      <div className="storage-mini"><Cloud size={20} /><div><strong>Dung lượng</strong><span>{accountLoading ? "Đang tải…" : accountUnavailable ? "Không thể tải" : `${formatBytes(used)} / ${formatBytes(limit)}`}</span></div></div>
      <div className="storage-progress" role="progressbar" aria-label="Dung lượng đã sử dụng" aria-valuemin={0} aria-valuemax={100} aria-valuenow={usagePercent}><div style={{ width: `${usagePercent}%` }} /></div>
      <p>{plan ? `Gói ${plan}` : accountUnavailable ? "Thông tin tài khoản chưa khả dụng" : " "}</p>
      <button className="upgrade-small" onClick={() => navigate("/premium")}><span>Nâng cấp dung lượng</span><ArrowUpRight size={15} /></button>
    </div>
  </aside>;
}
