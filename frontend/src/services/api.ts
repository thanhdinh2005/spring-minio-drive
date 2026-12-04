import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
});

// Tự động lấy JWT và gửi kèm trong mỗi request
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("accessToken");

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (!axios.isAxiosError(error) || error.response?.status !== 401) return Promise.reject(error);
    const url = error.config?.url ?? "";
    // Credential failures from public auth endpoints belong to the auth form.
    if (url.startsWith("/auth/")) return Promise.reject(error);
    const authorization = error.config?.headers?.Authorization;
    const tokenUsed = typeof authorization === "string" ? authorization.replace(/^Bearer\s+/i, "") : "";
    const currentToken = localStorage.getItem("accessToken");
    if (tokenUsed && currentToken && tokenUsed === currentToken) {
      localStorage.removeItem("accessToken");
      window.dispatchEvent(new Event("auth:unauthorized"));
    }
    return Promise.reject(error);
  },
);

export default api;
