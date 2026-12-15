export const API_ROOT = import.meta.env.VITE_API_URL || "/api";

export type Question = { _id: string; category: string; difficulty: string; prompt: string; rubric: string[]; version: number; isCustom?: boolean };
export type PracticeSession = {
  _id: string; status: string; createdAt: string; completedAt?: string; questionSnapshot: { prompt: string; category: string; rubric: string[] };
  transcript?: string; scores?: { overall?: number | null; provisional?: boolean; omitted?: string[]; components?: { content?: number | null; vocal?: number | null; visual?: number | null }; weights?: Record<string, number> };
  rawMetrics?: { visual?: Record<string, any>; audio?: Record<string, any>; content?: Record<string, any> };
  feedback?: { strengths?: string[]; omissions?: string[]; improvements?: string[]; languageSuggestions?: { original: string; suggestion: string; reason: string }[]; improvedAnswer?: string; followUpQuestion?: string };
  analysisMeta?: { mode?: string; notice?: string; [key: string]: any }; errorMessage?: string;
};

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem("coach_token");
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const response = await fetch(`${API_ROOT}${path}`, { ...init, headers, cache: "no-store" });
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || data.detail || "Something went wrong. Please try again.");
  return data as T;
}
