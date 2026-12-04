import { Navigate, Route, Routes } from "react-router-dom";
import AppLayout from "./components/AppLayout";
import Dashboard from "./pages/Dashboard";
import DriveBrowser from "./pages/DriveBrowser";
import Login from "./pages/Login";
import Register from "./pages/Register";
import VerifyEmail from "./pages/VerifyEmail";
import Premium from "./pages/Premium";
import Payment from "./pages/Payment";
import SharedWithMe from "./pages/SharedWithMe";
import PublicBrowser from "./pages/PublicBrowser";
import DriveSearch from "./pages/DriveSearch";
import { ProtectedRoute } from "./routes/ProtectedRoute";
import { useSession } from "./services/SessionContext";
import "./App.css";

function Placeholder({ title }: { title: string }) {
  return <section className="page-content"><div className="welcome-section"><div><h1>{title}</h1><p>This area is not available yet.</p></div></div></section>;
}

function App() {
  const { status } = useSession();
  return <Routes>
    <Route path="/" element={status === "checking" ? <div className="session-state" role="status">Đang khôi phục phiên đăng nhập…</div> : <Navigate to={status === "authenticated" ? "/drive" : "/login"} replace />} />
    <Route path="/login" element={<Login />} />
    <Route path="/register" element={<Register />} />
    <Route path="/verify-email" element={<VerifyEmail />} />
    <Route path="/public/:token" element={<PublicBrowser />} />
    <Route path="/public/:token/folders/:folderId" element={<PublicBrowser />} />
    <Route element={<ProtectedRoute />}>
      <Route element={<AppLayout />}>
        <Route path="/drive" element={<DriveBrowser />} />
        <Route path="/drive/search" element={<DriveSearch />} />
        <Route path="/drive/folders/:folderId" element={<DriveBrowser />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/shared-with-me" element={<SharedWithMe />} />
        <Route path="/settings" element={<Placeholder title="Settings" />} />
        <Route path="/help" element={<Placeholder title="Help" />} />
        <Route path="/premium" element={<Premium />} />
        <Route path="/payment" element={<Payment />} />
      </Route>
    </Route>
    <Route path="*" element={<h1 style={{ padding: 40 }}>404 - Page not found</h1>} />
  </Routes>;
}

export default App;
