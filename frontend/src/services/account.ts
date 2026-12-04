import api from "./api";
import type { AuthUser } from "./auth";

interface BackendEnvelope<T> {
  data: T;
}

interface BackendProfile {
  id: string;
  email: string;
  displayName: string;
  plan: string;
}

interface BackendStorageUsage {
  storageUsed: number;
  storageLimit: number;
  plan: string;
}

export interface AccountSummary {
  id?: string;
  displayName?: string;
  email?: string;
  plan?: string;
  storageUsed?: number;
  storageLimit?: number;
}

/** Maps backend account responses to the small view model used by the app shell. */
export async function getAccountSummary(authenticatedUser?: AuthUser): Promise<AccountSummary> {
  if (authenticatedUser) {
    const storageResponse = await api.get<BackendEnvelope<BackendStorageUsage>>("/users/me/storage");
    const storage = storageResponse.data.data;
    return { id: authenticatedUser.id, displayName: authenticatedUser.displayName, email: authenticatedUser.email, plan: storage.plan ?? authenticatedUser.plan, storageUsed: storage.storageUsed, storageLimit: storage.storageLimit };
  }
  const [profileResult, storageResult] = await Promise.allSettled([
    api.get<BackendEnvelope<BackendProfile>>("/users/me"),
    api.get<BackendEnvelope<BackendStorageUsage>>("/users/me/storage"),
  ]);

  const profile = profileResult.status === "fulfilled" ? profileResult.value.data.data : undefined;
  const storage = storageResult.status === "fulfilled" ? storageResult.value.data.data : undefined;

  if (!profile && !storage) {
    throw profileResult.status === "rejected" ? profileResult.reason : storageResult.status === "rejected" ? storageResult.reason : new Error("Account data unavailable");
  }

  return {
    id: profile?.id,
    displayName: profile?.displayName,
    email: profile?.email,
    plan: storage?.plan ?? profile?.plan,
    storageUsed: storage?.storageUsed,
    storageLimit: storage?.storageLimit,
  };
}
