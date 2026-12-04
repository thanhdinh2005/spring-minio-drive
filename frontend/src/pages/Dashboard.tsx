import { useNavigate, useOutletContext } from "react-router-dom";
import { ArrowUpRight, Cloud, Folder, ShieldCheck, Share2 } from "lucide-react";
import type { AccountSummary } from "../services/account";

interface AppAccountContext {
  account: AccountSummary | null;
  accountLoading: boolean;
  accountUnavailable: boolean;
}

function formatBytes(bytes?: number) {
  if (bytes === undefined || !Number.isFinite(bytes)) return "Chưa có dữ liệu";
  if (bytes < 1024 ** 2) return `${Math.max(0, bytes / 1024).toFixed(0)} KB`;
  const divisor = bytes >= 1024 ** 3 ? 1024 ** 3 : 1024 ** 2;
  const unit = bytes >= 1024 ** 3 ? "GB" : "MB";
  return `${(bytes / divisor).toFixed(1)} ${unit}`;
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { account, accountLoading, accountUnavailable } = useOutletContext<AppAccountContext>();
  const storageUsed = account?.storageUsed;
  const storageLimit = account?.storageLimit;
  const usagePercent = storageUsed !== undefined && storageLimit ? Math.min(100, (storageUsed / storageLimit) * 100) : 0;

  return <section className="page-content">
    <div className="welcome-section">
      <div>
        <h1>Tổng quan</h1>
        <p>{account?.displayName ? `Xin chào, ${account.displayName}` : "Thông tin tổng quan tài khoản của bạn"}</p>
      </div>
    </div>

    <div className="account-card">
      <div className="account-info">
        <div className="account-avatar">{account?.displayName?.trim().charAt(0).toLocaleUpperCase() || "?"}</div>
        <div>
          <span className="muted-text">Tài khoản của bạn</span>
          <h2>{accountLoading ? "Đang tải…" : account?.displayName ?? (accountUnavailable ? "Không thể tải thông tin" : "Tài khoản")}</h2>
          <span className="plan-label"><ShieldCheck size={14} /> {account?.plan ? `Gói ${account.plan}` : "Chưa có dữ liệu gói"}</span>
        </div>
      </div>
      <div className="account-storage">
        <span>Dung lượng đã sử dụng</span>
        <strong>{accountLoading ? "Đang tải…" : `${formatBytes(storageUsed)} / ${formatBytes(storageLimit)}`}</strong>
        <div className="storage-progress large" role="progressbar" aria-label="Dung lượng đã sử dụng" aria-valuemin={0} aria-valuemax={100} aria-valuenow={usagePercent}><div style={{ width: `${usagePercent}%` }} /></div>
      </div>
    </div>

    <div className="premium-card">
      <div className="premium-content">
        <span className="premium-tag"><ShieldCheck size={15} /> SPRING MINI DRIVE PREMIUM</span>
        <h2>Mở rộng không gian lưu trữ</h2>
        <p>Nâng cấp gói để tăng dung lượng lưu trữ cho tài liệu của bạn.</p>
        <button className="premium-button" onClick={() => navigate("/premium")}>Xem gói Premium <ArrowUpRight size={17} /></button>
      </div>
      <div className="premium-illustration"><Cloud size={92} strokeWidth={1.2} /><span>PREMIUM</span></div>
    </div>

    <div className="section-heading"><h2>Truy cập nhanh</h2></div>
    <div className="quick-grid">
      <button className="quick-card" onClick={() => navigate("/drive")}><div className="quick-icon blue"><Folder size={23} /></div><div><strong>My Drive</strong><span>Quản lý tệp và thư mục</span></div></button>
      <button className="quick-card" onClick={() => navigate("/shared-with-me")}><div className="quick-icon green"><Share2 size={23} /></div><div><strong>Được chia sẻ với tôi</strong><span>Folder được chia sẻ trực tiếp</span></div></button>
    </div>
  </section>;
}
