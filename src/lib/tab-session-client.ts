export const TAB_SESSION_KEY = "manita.tab-session";
export const TAB_SESSION_HEADER = "x-manita-session";

let patched = false;

export function readTabToken(): string {
  if (typeof window === "undefined") return "";
  return window.sessionStorage.getItem(TAB_SESSION_KEY) ?? "";
}

export function saveTabToken(token: string) {
  window.sessionStorage.setItem(TAB_SESSION_KEY, token);
}

export function clearTabToken() {
  window.sessionStorage.removeItem(TAB_SESSION_KEY);
}

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

function isSameOrigin(url: string): boolean {
  if (url.startsWith("/")) return true;
  try {
    return new URL(url, window.location.origin).origin === window.location.origin;
  } catch {
    return false;
  }
}

export function installTabFetch() {
  if (typeof window === "undefined" || patched) return;
  patched = true;
  const original = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const token = readTabToken();
    const url = requestUrl(input);
    if (!token || !isSameOrigin(url)) return original(input, init);

    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    headers.set(TAB_SESSION_HEADER, token);
    if (input instanceof Request) {
      return original(new Request(input, { ...init, headers }));
    }
    return original(input, { ...init, headers });
  };
}

export function safeNextPath(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/";
  return value;
}
