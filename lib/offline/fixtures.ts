// Builders shared by the worker logic tests. Not shipped.
import type { Stamp } from "./stamp";
import type { RequestLike } from "./sw-types";

export const ORIGIN = "https://gta.example";

/** A well-formed stamp: `n` picks the hash, `rev` the build. */
export function stampOf(n: number, rev = "rev000000001"): Stamp {
  const hash = n.toString(16).padStart(32, "0");
  return { rev, hash, raw: `${rev}.${hash}` };
}

/** A document the root layout rendered. */
export function doc(stamp: Stamp, body = "<main>page</main>"): string {
  return `<!DOCTYPE html><html lang="en" data-gate-stamp="${stamp.raw}"><head><title>t</title></head><body>${body}</body></html>`;
}

/** The Cloudflare Access login page: 200 HTML, no stamp. */
export const ACCESS_LOGIN_HTML =
  '<!DOCTYPE html><html lang="en"><head><title>Sign in</title></head><body><form action="/cdn-cgi/access/login"></form></body></html>';

export function request(
  path: string,
  init: {
    method?: string;
    mode?: string;
    headers?: Record<string, string>;
    origin?: string;
  } = {},
): RequestLike {
  return {
    url: new URL(path, init.origin ?? ORIGIN).href,
    method: init.method ?? "GET",
    mode: init.mode ?? "navigate",
    headers: new Headers(init.headers),
  };
}

export interface ResponseInit2 {
  status?: number;
  type?: string;
  url?: string;
  redirected?: boolean;
  contentType?: string | null;
  headers?: Record<string, string>;
}

/** A Response with the read-only fields a real fetch sets, which `new Response` cannot. */
export function response(
  body: BodyInit | null,
  path: string,
  init: ResponseInit2 = {},
): Response {
  const headers = new Headers(init.headers);
  const contentType =
    init.contentType === undefined
      ? "text/html; charset=utf-8"
      : init.contentType;
  if (contentType !== null) headers.set("content-type", contentType);
  const status = init.status ?? 200;
  const res = new Response(body, {
    status: status >= 200 && status <= 599 ? status : 200,
    headers,
  });
  const fields: Record<string, unknown> = {
    type: init.type ?? "basic",
    redirected: init.redirected ?? false,
    url: init.url ?? new URL(path, ORIGIN).href,
    status,
  };
  for (const [key, value] of Object.entries(fields)) {
    Object.defineProperty(res, key, { value });
  }
  return res;
}

/** Lets every promise that can settle without a timer do so. */
export function flush(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** A clock whose `wait` ends only when a test advances time. */
export function fakeClock(start = 1_000_000) {
  let now = start;
  let timers: { at: number; resolve: () => void }[] = [];
  return {
    now: () => now,
    wait: (ms: number) =>
      new Promise<void>((resolve) => timers.push({ at: now + ms, resolve })),
    async advance(ms: number) {
      now += ms;
      const due = timers.filter((timer) => timer.at <= now);
      timers = timers.filter((timer) => timer.at > now);
      for (const timer of due) timer.resolve();
      await flush();
    },
    pending: () => timers.length,
  };
}
