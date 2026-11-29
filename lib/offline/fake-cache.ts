// In-memory Cache API for tests of the worker logic. Not shipped.
import type { CacheLike, CachesLike } from "./sw-types";

interface Stored {
  status: number;
  headers: [string, string][];
  body: string;
}

export class FakeCache implements CacheLike {
  readonly entries = new Map<string, Stored>();

  async match(key: string): Promise<Response | undefined> {
    const stored = this.entries.get(key);
    if (!stored) return undefined;
    return new Response(stored.body, {
      status: stored.status,
      headers: stored.headers,
    });
  }

  async put(key: string, response: Response): Promise<void> {
    const copy = response.clone();
    this.entries.set(key, {
      status: response.status,
      headers: [...response.headers.entries()],
      body: await copy.text(),
    });
  }

  async delete(key: string): Promise<boolean> {
    return this.entries.delete(key);
  }

  async keys(): Promise<{ url: string }[]> {
    return [...this.entries.keys()].map((url) => ({ url }));
  }
}

export class FakeCaches implements CachesLike {
  readonly stores = new Map<string, FakeCache>();

  async open(name: string): Promise<FakeCache> {
    let cache = this.stores.get(name);
    if (!cache) {
      cache = new FakeCache();
      this.stores.set(name, cache);
    }
    return cache;
  }

  async delete(name: string): Promise<boolean> {
    return this.stores.delete(name);
  }

  async keys(): Promise<string[]> {
    return [...this.stores.keys()];
  }
}
