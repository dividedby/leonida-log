// Shared by the service worker logic and its tests: no Node imports here (ADR 0013).
import type { Stamp } from "./stamp";

export const PAGES_CACHE = "leonida-pages-v1";
export const STATIC_CACHE = "leonida-static-v1";

/** The pages cache's state entry, under the origin: `{ D, lastRev }` as JSON. */
export const STATE_PATH = "/__offline-state";
/** Holds a saved page's stamp, read from its own body when it was saved. */
export const STAMP_HEADER = "x-offline-stamp";

/** Set by Next on a server action that called `redirect()` (a 200, not an HTTP redirect). */
export const ACTION_REDIRECT_HEADER = "x-action-redirect";

export type RequestClass =
  "navigate" | "post-navigate" | "static" | "action" | "ignore";

/** What a page posts to the worker when it opens (components/PageOpened). */
export type OpenedMessage = { type: "opened"; url: string; stamp: string };

export interface DeviceState {
  /** The device stamp: the newest stamp this phone has seen, or null. */
  D: Stamp | null;
  /** The `rev` of the last stamp observed. Persisted, never nulled by a wipe. */
  lastRev: string | null;
  /** Counts requests sent. A request's `sentTick` is the value it took. */
  tick: number;
  /** `tick` at the last observation. */
  L: number;
}

export type Observation =
  | {
      kind: "response";
      stamp: Stamp | null;
      sentTick: number;
      /** A same-origin 200 `text/html` document. */
      isHtml200: boolean;
    }
  | { kind: "opened"; stamp: Stamp }
  | { kind: "action"; redirected: boolean };

export interface Effect {
  wipePages: boolean;
  wipeStatic: boolean;
  /** The response that was observed may be saved. */
  save: boolean;
}

/** The parts of a request the classifier reads. A real `Request` fits. */
export interface RequestLike {
  url: string;
  method: string;
  mode: string;
  headers: { has(name: string): boolean; get(name: string): string | null };
}

/** The parts of a response `isSavable` reads. A real `Response` fits. */
export interface ResponseLike {
  status: number;
  type: string;
  redirected: boolean;
  url: string;
  headers: { get(name: string): string | null };
}

/** The slice of the Cache API the worker uses. */
export interface CacheLike {
  match(key: string): Promise<Response | undefined>;
  put(key: string, response: Response): Promise<void>;
  delete(key: string): Promise<boolean>;
  keys(): Promise<ReadonlyArray<{ url: string }>>;
}

/** The slice of CacheStorage the worker uses. */
export interface CachesLike {
  open(name: string): Promise<CacheLike>;
  delete(name: string): Promise<boolean>;
  keys(): Promise<string[]>;
}
