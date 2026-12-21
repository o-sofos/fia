import { describe, expect, test } from "bun:test";
import { $, Mut, root, type Signal } from "../reactivity";
import { resource, type ResourceState } from "../resource";
import { Catch, Match } from "../../control/control";
import { err, ok, type Result } from "../../result/result";
import { p } from "../../elements/elements";
import { expectNoLeaks, render } from "../../../testing/mod";

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? true : false;
const assertType = <T extends true>(_: T) => {};

/** A promise you settle by hand, recording the AbortSignal it was given. */
function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}
const tick = () => new Promise<void>((r) => setTimeout(r, 0));

describe("resource", () => {
  test("loading, then ready with the data", async () => {
    const req = deferred<string[]>();
    await root(async (dispose) => {
      const users = resource(() => req.promise);
      type State = typeof users.value;
      assertType<Equal<State["status"], "loading" | "ready" | "error">>(true);
      assertType<Equal<Extract<State, { status: "ready" }>["data"], string[]>>(true);
      assertType<Equal<Extract<State, { status: "loading" }>["previous"], string[] | undefined>>(true);
      expect(users.value).toEqual({ status: "loading", previous: undefined });
      req.resolve(["Ada"]);
      await tick();
      expect(users.value).toEqual({ status: "ready", data: ["Ada"] });
      dispose();
    });
  });

  test("a rejected or throwing fetcher gives the error state", async () => {
    await root(async (dispose) => {
      const failed = resource(() => Promise.reject(new Error("offline")));
      await tick();
      const state = failed.value;
      expect(state.status).toBe("error");
      if (state.status === "error") expect((state.error as Error).message).toBe("offline");

      const sync = resource((): number => {
        throw new Error("bad input");
      });
      expect(sync.value.status).toBe("error");
      dispose();
    });
  });

  test("a source change aborts the previous request and ignores its result", async () => {
    const requests: { id: number; signal: AbortSignal; d: ReturnType<typeof deferred<string>> }[] = [];
    await root(async (dispose) => {
      const id = $(Mut(1));
      const user = resource(id, (n, signal) => {
        const d = deferred<string>();
        requests.push({ id: n, signal, d });
        return d.promise;
      });

      id.value = 2;
      expect(requests.map((r) => r.id)).toEqual([1, 2]);
      expect(requests[0]!.signal.aborted).toBe(true);
      expect(requests[1]!.signal.aborted).toBe(false);

      requests[1]!.d.resolve("user 2");
      requests[0]!.d.resolve("user 1"); // late, and superseded
      await tick();
      expect(user.value).toEqual({ status: "ready", data: "user 2" });
      dispose();
    });
  });

  test("while reloading, previous holds the last data", async () => {
    await root(async (dispose) => {
      const id = $(Mut(1));
      const user = resource(id, (n) => Promise.resolve(`user ${n}`));
      await tick();
      id.value = 2;
      expect(user.value).toEqual({ status: "loading", previous: "user 1" });
      await tick();
      expect(user.value).toEqual({ status: "ready", data: "user 2" });
      dispose();
    });
  });

  test("refetch runs the fetcher again", async () => {
    let calls = 0;
    await root(async (dispose) => {
      const count = resource(() => Promise.resolve(++calls));
      await tick();
      count.refetch();
      expect(count.value.status).toBe("loading");
      await tick();
      expect(count.value).toEqual({ status: "ready", data: 2 });
      dispose();
    });
  });

  test("the fetcher's own reads aren't tracked", async () => {
    const other = $(Mut(0));
    let calls = 0;
    await root(async (dispose) => {
      resource(() => {
        calls++;
        return Promise.resolve(other.value);
      });
      other.value = 1;
      expect(calls).toBe(1);
      dispose();
    });
  });

  test("disposal aborts the request in flight and ignores its result", async () => {
    let signal: AbortSignal | undefined;
    const req = deferred<number>();
    let state: Signal<ResourceState<number>> | undefined;
    root((dispose) => {
      state = resource((s) => {
        signal = s;
        return req.promise;
      });
      dispose();
    });
    expect(signal!.aborted).toBe(true);
    req.resolve(1);
    await tick();
    expect(state!.value.status).toBe("loading");
  });

  test("pairs with Match, and leaves nothing subscribed", async () => {
    const id = $(Mut(1));
    await expectNoLeaks(async () => {
      const view = render(() => {
        const user = resource(id, (n) => Promise.resolve({ name: `user ${n}` }));
        Match(user, "status", {
          loading: () => p("Loading…"),
          ready: (u) => p($(() => u.value.data.name)),
          error: (u) => p(String(u.value.error)),
        });
      });
      expect(view.text()).toBe("Loading…");
      await tick();
      expect(view.text()).toBe("user 1");
      id.value = 2;
      expect(view.text()).toBe("Loading…");
      await tick();
      expect(view.text()).toBe("user 2");
      view.dispose();
    });
  });

  test("Result-returning fetcher yields strictly typed ResourceState<T, E>", async () => {
    type ApiError = "not-found" | "offline";
    const id = $(Mut(1));
    await root(async (dispose) => {
      const user = resource(id, async (n): Promise<Result<{ name: string }, ApiError>> =>
        n === 1 ? ok({ name: "Ada" }) : err("not-found"),
      );
      type State = typeof user.value;
      assertType<Equal<Extract<State, { status: "ready" }>["data"], { name: string }>>(true);
      assertType<Equal<Extract<State, { status: "error" }>["error"], ApiError>>(true);

      await tick();
      expect(user.value).toEqual({ status: "ready", data: { name: "Ada" } });

      id.value = 2;
      await tick();
      expect(user.value).toEqual({ status: "error", error: "not-found" });
      dispose();
    });
  });

  test("plain objects shaped like Result are not falsely unwrapped", async () => {
    await root(async (dispose) => {
      const payload = { ok: true, status: "ok", value: 99 };
      const res = resource(() => Promise.resolve(payload));
      await tick();
      expect(res.value).toEqual({ status: "ready", data: payload });
      dispose();
    });
  });

  test("unexpected throw on a Result resource or onThrow: 'panic' routes to Catch (and ignores aborted requests)", async () => {
    const first = deferred<Result<string, "bad">>();
    let attempt = 0;
    const id = $(Mut(1));
    const view = render(() =>
      Catch(
        () => {
          const data = resource(
            id,
            async (n): Promise<Result<string, "bad">> => {
              attempt++;
              if (n === 1) return first.promise;
              if (n === 2) return ok("good");
              throw new Error("boom");
            },
            { onThrow: "panic" },
          );
          Match(data, "status", {
            loading: () => p("loading"),
            ready: (d) => p($(() => d.value.data)),
            error: (e) => p($(() => e.value.error)),
          });
        },
        (e) => p(`caught:${e instanceof Error ? e.message : String(e)}`),
      ),
    );
    expect(view.text()).toBe("loading");
    // Supersede request 1, then reject request 1: must NOT trigger Catch!
    id.value = 2;
    first.reject(new Error("stale"));
    await tick();
    expect(view.text()).toBe("good");
    expect(attempt).toBe(2);

    // Active request throws unexpectedly: routed to Catch
    id.value = 3;
    await tick();
    expect(view.text()).toBe("caught:boom");
    view.dispose();
  });

  test("synchronous throw with onThrow: 'panic' routes to Catch", () => {
    const view = render(() =>
      Catch(
        () => {
          resource(
            (): Result<number, "bad"> => {
              throw new Error("sync-boom");
            },
            { onThrow: "panic" },
          );
        },
        (e) => p(`caught:${e instanceof Error ? e.message : String(e)}`),
      ),
    );
    expect(view.text()).toBe("caught:sync-boom");
    view.dispose();
  });
});
