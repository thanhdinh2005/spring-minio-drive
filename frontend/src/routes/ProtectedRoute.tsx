import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useSession } from "../services/SessionContext";

export function ProtectedRoute() {
  const location = useLocation();
  const { status, retry } = useSession();
  if (status === "checking") return <div className="session-state" role="status" aria-busy="true">Đang khôi phục phiên đăng nhập…</div>;
  if (status === "unavailable") return <div className="session-state" role="alert"><p>Không thể xác minh phiên đăng nhập do lỗi kết nối.</p><button className="button button-outline" onClick={() => void retry()}>Thử lại</button></div>;
  return status === "authenticated" ? <Outlet /> : <Navigate to="/login" replace state={{ from: location }} />;
}
