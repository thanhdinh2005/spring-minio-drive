import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { getCurrentUser, type AuthUser } from "./auth";
import { signOutGoogle } from "./firebase";

type SessionStatus = "checking" | "authenticated" | "anonymous" | "unavailable";
interface SessionContextValue {
  status: SessionStatus;
  user: AuthUser | null;
  establishSession: (accessToken: string) => Promise<void>;
  logout: () => void;
  retry: () => Promise<void>;
}
const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SessionStatus>(localStorage.getItem("accessToken") ? "checking" : "anonymous");
  const [user, setUser] = useState<AuthUser | null>(null);
  const version = useRef(0);
  const pendingUserRequest = useRef<{ token: string; promise: Promise<AuthUser> } | null>(null);

  const loadUser = useCallback(async (token: string) => {
    let request = pendingUserRequest.current;
    if (!request || request.token !== token) {
      request = { token, promise: getCurrentUser() };
      pendingUserRequest.current = request;
    }
    try { return await request.promise; }
    finally { if (pendingUserRequest.current === request) pendingUserRequest.current = null; }
  }, []);

  const validateSession = useCallback(async () => {
    const token = localStorage.getItem("accessToken");
    const run = ++version.current;
    if (!token) { setUser(null); setStatus("anonymous"); return; }
    setStatus("checking");
    try {
      const currentUser = await loadUser(token);
      if (run !== version.current || localStorage.getItem("accessToken") !== token) return;
      setUser(currentUser); setStatus("authenticated");
    } catch (error) {
      if (run !== version.current) return;
      if (localStorage.getItem("accessToken") !== token) return;
      if ((error as { response?: { status?: number } })?.response?.status === 401) {
        localStorage.removeItem("accessToken"); setUser(null); setStatus("anonymous");
      } else setStatus("unavailable");
    }
  }, [loadUser]);

  useEffect(() => {
    void validateSession();
    const onUnauthorized = () => { version.current += 1; setUser(null); setStatus("anonymous"); void signOutGoogle().catch(() => undefined); };
    const onStorage = (event: StorageEvent) => {
      if (event.key !== "accessToken") return;
      version.current += 1; setUser(null);
      if (event.newValue) void validateSession();
      else { setStatus("anonymous"); void signOutGoogle().catch(() => undefined); }
    };
    window.addEventListener("auth:unauthorized", onUnauthorized);
    window.addEventListener("storage", onStorage);
    return () => { window.removeEventListener("auth:unauthorized", onUnauthorized); window.removeEventListener("storage", onStorage); };
  }, [validateSession]);

  const establishSession = useCallback(async (accessToken: string) => {
    version.current += 1;
    localStorage.setItem("accessToken", accessToken);
    setUser(null); setStatus("checking");
    try {
      const currentUser = await loadUser(accessToken);
      if (localStorage.getItem("accessToken") !== accessToken) throw new Error("Session changed during sign in");
      setUser(currentUser); setStatus("authenticated");
    } catch (error) {
      if (localStorage.getItem("accessToken") === accessToken) localStorage.removeItem("accessToken");
      setUser(null); setStatus("anonymous");
      throw new Error("SESSION_CONFIRMATION_FAILED", { cause: error });
    }
  }, [loadUser]);

  const logout = useCallback(() => {
    version.current += 1;
    localStorage.removeItem("accessToken"); setUser(null); setStatus("anonymous");
    window.dispatchEvent(new Event("auth:logout"));
  }, []);

  return <SessionContext.Provider value={{ status, user, establishSession, logout, retry: validateSession }}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used within SessionProvider");
  return value;
}
