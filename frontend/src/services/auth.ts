import axios from "axios";
import api from "./api";

interface ApiEnvelope<T> { success: boolean; status: number; data: T; message?: string; code?: string; }
interface LoginDto { email: string; password: string; }
interface RegisterDto { email: string; password: string; displayName: string; }
interface TokenDto { accessToken: string; expiredIn: number; }
interface RegisterDtoResponse { id: string; email: string; displayName: string; plan: "FREE" | "PREMIUM"; }
interface UserDto { id: string; email: string; displayName: string; role: string; plan: string; }

export interface AuthUser { id: string; email: string; displayName: string; role: string; plan: string; }
export interface AuthSession { accessToken: string; expiresInSeconds: number; }
export interface RegisteredAccount { id: string; email: string; displayName: string; plan: "FREE" | "PREMIUM"; }

function isRecord(value: unknown): value is Record<string, unknown> { return Boolean(value && typeof value === "object"); }
function unwrap<T>(value: unknown, label: string, validate: (data: unknown) => data is T): T {
  if (!isRecord(value) || value.success !== true || !validate(value.data)) throw new Error(`Invalid ${label} response`);
  return value.data;
}
function isTokenDto(value: unknown): value is TokenDto { return isRecord(value) && typeof value.accessToken === "string" && value.accessToken.length > 0 && typeof value.expiredIn === "number"; }
function isRegisterDto(value: unknown): value is RegisterDtoResponse { return isRecord(value) && typeof value.id === "string" && typeof value.email === "string" && typeof value.displayName === "string" && (value.plan === "FREE" || value.plan === "PREMIUM"); }
function isUserDto(value: unknown): value is UserDto { return isRecord(value) && typeof value.id === "string" && typeof value.email === "string" && typeof value.displayName === "string" && typeof value.role === "string" && typeof value.plan === "string"; }

function sessionFrom(value: unknown): AuthSession {
  const dto = unwrap(value, "authentication", isTokenDto);
  return { accessToken: dto.accessToken, expiresInSeconds: dto.expiredIn };
}
function assertSuccess(value: unknown, label: string): void {
  if (!isRecord(value) || value.success !== true) throw new Error(`Invalid ${label} response`);
}

export async function login(data: LoginDto): Promise<AuthSession> {
  const response = await api.post<ApiEnvelope<TokenDto>>("/auth/login", data);
  return sessionFrom(response.data);
}

export async function googleLogin(idToken: string): Promise<AuthSession> {
  const response = await api.post<ApiEnvelope<TokenDto>>("/auth/google", { idToken });
  return sessionFrom(response.data);
}

export async function register(data: RegisterDto): Promise<RegisteredAccount> {
  const response = await api.post<ApiEnvelope<RegisterDtoResponse>>("/auth/register", data);
  const dto = unwrap(response.data, "registration", isRegisterDto);
  return { id: dto.id, email: dto.email, displayName: dto.displayName, plan: dto.plan };
}

export async function verifyEmail(token: string): Promise<void> {
  const response = await api.get<ApiEnvelope<null>>("/auth/verify-email", { params: { token } });
  assertSuccess(response.data, "email verification");
}

export async function resendVerification(email: string): Promise<void> {
  const response = await api.post<ApiEnvelope<null>>("/auth/resend-verification", { email });
  assertSuccess(response.data, "verification resend");
}

export async function getCurrentUser(): Promise<AuthUser> {
  const response = await api.get<ApiEnvelope<UserDto>>("/users/me");
  const dto = unwrap(response.data, "current user", isUserDto);
  return { id: dto.id, email: dto.email, displayName: dto.displayName, role: dto.role, plan: dto.plan };
}

export function getAuthErrorMessage(error: unknown, action: "login" | "google" | "register" | "verify" | "resend" = "login"): string {
  if (error instanceof Error && error.message === "SESSION_CONFIRMATION_FAILED") return "Đăng nhập chưa thể xác minh với máy chủ. Hãy thử lại.";
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const body = error.response?.data as { code?: unknown; message?: unknown } | undefined;
    if (typeof body?.message === "string" && body.message.trim()) {
      if (body.code === "ERR_USER_008") return "Email chưa được xác minh. Hãy kiểm tra hộp thư hoặc yêu cầu gửi lại email.";
      if (body.code === "ERR_USER_009") return "Liên kết xác minh không hợp lệ hoặc đã hết hạn. Hãy yêu cầu gửi email xác minh mới.";
      if (body.code === "ERR_USER_002") return "Email này đã được đăng ký.";
      if (body.code === "ERR_USER_003") return "Tài khoản đã bị khóa. Hãy liên hệ quản trị viên.";
      if (body.code === "ERR_USER_004" || body.code === "ERR_REQ_005") return "Email hoặc mật khẩu không chính xác.";
      return body.message;
    }
    if (status === 401) return action === "google" ? "Google không chấp nhận thông tin đăng nhập. Hãy thử lại." : "Email hoặc mật khẩu không chính xác.";
    if (status === 403) return "Tài khoản chưa được xác minh hoặc không có quyền đăng nhập.";
    if (!error.response) return "Không thể kết nối tới máy chủ. Hãy kiểm tra mạng rồi thử lại.";
  }
  return action === "verify" ? "Không thể xác minh email. Liên kết có thể đã hết hạn." : action === "resend" ? "Không thể gửi yêu cầu lúc này. Hãy thử lại sau." : action === "register" ? "Đăng ký thất bại. Hãy kiểm tra thông tin rồi thử lại." : action === "google" ? "Đăng nhập Google thất bại. Hãy thử lại." : "Đăng nhập thất bại. Hãy kiểm tra email và mật khẩu.";
}
