import { afterEach, describe, expect, test } from "bun:test";
import { resource } from "../reactivity/resource";
import { root } from "../reactivity/reactivity";
import { fetchJson, fetchOk, type HttpErrorStatus, type StandardShape } from "./fetch";

interface User { readonly name: string }
const isUser = (value: unknown): value is User => typeof value === "object" && value !== null && "name" in value && typeof value.name === "string";
const isNothing = (value: unknown): value is undefined => value === undefined;

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

/** Answer every request with `answer`; what was sent is in the list it returns. */
function answerWith(answer: (request: Request) => Response | Promise<Response>): Request[] {
  const sent: Request[] = [];
  globalThis.fetch = Object.assign(async (input: string | URL | Request) => {
    const request = input as Request;
    sent.push(request);
    return answer(request);
  }, { preconnect: () => {} }) as typeof fetch;
  return sent;
}

/** A body that sends its start, and then waits until `signal` aborts or, without one, breaks off. */
function brokenBody(signal?: AbortSignal): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('{"na'));
      if (signal === undefined) controller.error(new TypeError("terminated"));
      else signal.addEventListener("abort", () => controller.error(signal.reason));
    },
  });
}

const json = (value: unknown, init?: ResponseInit): Response => new Response(JSON.stringify(value), { headers: { "Content-Type": "application/json" }, ...init });

describe("fetchJson", () => {
  test("gives the data once its shape is checked", async () => {
    const sent = answerWith(() => json({ name: "Ada" }));
    const user = await fetchJson("http://api.test/me", isUser, { method: "POST", body: "x", headers: { "X-A": "1" } });
    expect(user).toMatchObject({ ok: true, value: { name: "Ada" } });
    expect(sent[0]?.url).toBe("http://api.test/me");
    expect(sent[0]?.method).toBe("POST");
    expect(sent[0]?.headers.get("X-A")).toBe("1");
  });

  test("an error status is a failure, not data", async () => {
    answerWith(() => json({ message: "db down" }, { status: 500 }));
    const user = await fetchJson("http://api.test/me", isUser);
    expect(user).toMatchObject({ ok: false, error: { kind: "status", status: 500, code: 500, body: '{"message":"db down"}' } });
    expect(!user.ok && "retryAfter" in user.error).toBe(false);
    expect(!user.ok && "data" in user.error).toBe(false);
  });

  test("a resource shows that failure as an error", async () => {
    answerWith(() => json({ message: "db down" }, { status: 500 }));
    const [user, dispose] = root((stop) => [resource((signal) => fetchJson("http://api.test/me", isUser, { signal })), stop] as const);
    while (user.value.status === "loading") await Bun.sleep(1);
    expect(user.value).toMatchObject({ status: "error", error: { kind: "status", status: 500 } });
    dispose();
  });

  test("a page where JSON belongs", async () => {
    answerWith(() => new Response("<h1>Sign in</h1>", { headers: { "Content-Type": "text/html" } }));
    expect(await fetchJson("http://api.test/me", isUser)).toMatchObject({ error: { kind: "not-json", code: 200, contentType: "text/html", text: "<h1>Sign in</h1>" } });
    answerWith(() => new Response(""));
    expect(await fetchJson("http://api.test/me", isUser)).toMatchObject({ error: { kind: "not-json", text: "" } });
  });

  test("another shape, by a predicate", async () => {
    answerWith(() => json({ nmae: "Ada" }));
    expect(await fetchJson("http://api.test/me", isUser)).toMatchObject({ error: { kind: "wrong-shape", code: 200, value: { nmae: "Ada" }, issues: [{ path: [] }] } });
  });

  test("a schema's output, and its issues with their path", async () => {
    const upper: StandardShape<string> = {
      "~standard": {
        validate: (value) => typeof value === "string" ? { value: value.toUpperCase() } : { issues: [{ message: "not text", path: ["a", { key: 0 }] }, { message: "no path" }] },
      },
    };
    answerWith(() => json("ada"));
    expect(await fetchJson("http://api.test/", upper)).toMatchObject({ value: "ADA" });
    answerWith(() => json(1));
    expect(await fetchJson("http://api.test/", upper)).toMatchObject({ error: { issues: [{ message: "not text", path: ["a", 0] }, { message: "no path", path: [] }] } });
  });

  test("a schema that is also a function, and one that takes its time", async () => {
    // ArkType's schemas are called with the value too, and return it or an error object: never a boolean
    const callable: StandardShape<string> = Object.assign(() => { throw new Error("called"); }, { "~standard": { validate: async (value: unknown) => ({ value: String(value) }) } });
    answerWith(() => json(7));
    expect(await fetchJson("http://api.test/", callable)).toMatchObject({ value: "7" });
  });

  test("after a 204 the shape gets undefined", async () => {
    answerWith(() => new Response(null, { status: 204 }));
    expect(await fetchJson("http://api.test/", isNothing)).toMatchObject({ ok: true, value: undefined });
    expect(await fetchJson("http://api.test/", isUser)).toMatchObject({ error: { kind: "wrong-shape", code: 204 } });
  });

  test("a shape that throws is a mistake, not a failed request", async () => {
    answerWith(() => json(1));
    const broken = (_: unknown): _ is string => { throw new RangeError("mistake"); };
    await expect(fetchJson("http://api.test/", broken)).rejects.toThrow("mistake");
  });
});

describe("what a status comes with", () => {
  test("one that isn't registered is other, with its number", async () => {
    for (const code of [418, 440, 499, 509, 520, 599]) {
      answerWith(() => new Response("", { status: code }));
      expect(await fetchOk("http://api.test/")).toMatchObject({ error: { status: "other", code } });
    }
  });

  test("every registered one is itself", async () => {
    const registered: Record<HttpErrorStatus, true> = {
      400: true, 401: true, 402: true, 403: true, 404: true, 405: true, 406: true, 407: true, 408: true, 409: true, 410: true, 411: true, 412: true, 413: true,
      414: true, 415: true, 416: true, 417: true, 421: true, 422: true, 423: true, 424: true, 425: true, 426: true, 428: true, 429: true, 431: true, 451: true,
      500: true, 501: true, 502: true, 503: true, 504: true, 505: true, 506: true, 507: true, 508: true, 510: true, 511: true,
    };
    for (let code = 400; code < 600; code++) {
      answerWith(() => new Response("", { status: code }));
      expect(await fetchOk("http://api.test/")).toMatchObject({ error: { status: code in registered ? code : "other", code } });
    }
  });

  test("when to try again, in seconds or as a date", async () => {
    const wait = async (header: string | undefined, status = 429): Promise<unknown> => {
      answerWith(() => new Response("", { status, headers: header === undefined ? {} : { "Retry-After": header } }));
      const answer = await fetchOk("http://api.test/");
      return !answer.ok && answer.error.kind === "status" && (answer.error.status === 429 || answer.error.status === 503) ? answer.error.retryAfter : "none";
    };
    expect(await wait("120")).toBe(120_000);
    expect(await wait("0", 503)).toBe(0);
    expect(await wait(undefined)).toBeUndefined();
    for (const wrong of ["soon", "-1", "1.5", "5, 10"]) expect(await wait(wrong)).toBeUndefined();
    expect(await wait("Wed, 21 Oct 2015 07:28:00 GMT")).toBe(0);
    const inAMinute = await wait(new Date(Date.now() + 60_000).toUTCString());
    expect(inAMinute).toBeGreaterThan(55_000);
    expect(inAMinute).toBeLessThanOrEqual(60_000);
  });

  test("a declared body is data, once checked", async () => {
    const errors = { 422: isUser, 429: isUser };
    answerWith(() => json({ name: "taken" }, { status: 422 }));
    expect(await fetchJson("http://api.test/", isUser, { errors })).toMatchObject({ error: { kind: "status", status: 422, data: { name: "taken" }, body: '{"name":"taken"}' } });
    answerWith(() => json({ name: "slow down" }, { status: 429, headers: { "Retry-After": "1" } }));
    expect(await fetchOk("http://api.test/", { errors })).toMatchObject({ error: { status: 429, data: { name: "slow down" }, retryAfter: 1000 } });
    // A status it says nothing about
    answerWith(() => json({ name: "x" }, { status: 409 }));
    const other = await fetchOk("http://api.test/", { errors });
    expect(!other.ok && "data" in other.error).toBe(false);
  });

  test("a declared body of another shape, or none", async () => {
    answerWith(() => json({}, { status: 422 }));
    expect(await fetchOk("http://api.test/", { errors: { 422: isUser } })).toMatchObject({ error: { kind: "wrong-shape", code: 422 } });
    answerWith(() => new Response("<h1>Bad gateway</h1>", { status: 422 }));
    expect(await fetchOk("http://api.test/", { errors: { 422: isUser } })).toMatchObject({ error: { kind: "not-json", code: 422 } });
  });

  test("an error status whose body breaks off is still that status", async () => {
    answerWith(() => new Response(brokenBody(), { status: 502 }));
    expect(await fetchOk("http://api.test/")).toMatchObject({ error: { kind: "status", status: 502, body: "" } });
    answerWith(() => new Response(brokenBody(), { status: 502 }));
    expect(await fetchOk("http://api.test/", { errors: { 502: isUser } })).toMatchObject({ error: { kind: "network" } });
  });
});

describe("no answer", () => {
  test("a request that can't be sent as written", async () => {
    const sent = answerWith(() => json(1));
    expect(await fetchOk("http://a b.test/")).toMatchObject({ error: { kind: "invalid-request" } });
    expect(sent).toEqual([]);
  });

  test("a network failure, before the answer and in its body", async () => {
    const cause = new TypeError("Failed to fetch");
    answerWith(() => { throw cause; });
    expect(await fetchOk("http://api.test/")).toMatchObject({ error: { kind: "network", cause } });
    answerWith(() => new Response(brokenBody()));
    expect(await fetchJson("http://api.test/", isUser)).toMatchObject({ error: { kind: "network" } });
  });

  const whenAborted = (signal: AbortSignal) => () => new Promise<Response>((_, reject) => signal.addEventListener("abort", () => reject(signal.reason as Error)));

  test("an abort, with any reason, before the answer and in its body", async () => {
    for (const reason of ["user left", new Error("mine"), 0]) {
      for (const inBody of [false, true]) {
        const stop = new AbortController();
        answerWith(inBody ? () => new Response(brokenBody(stop.signal)) : whenAborted(stop.signal));
        const user = fetchJson("http://api.test/", isUser, { signal: stop.signal });
        setTimeout(() => stop.abort(reason), 5);
        expect(await user).toMatchObject({ error: { kind: "aborted", reason } });
      }
    }
  });

  test("a timeout, before the answer, in its body, and in an error's body", async () => {
    for (const answer of ["none", "body", "error body"]) {
      const signal = AbortSignal.timeout(5);
      answerWith(answer === "none" ? whenAborted(signal) : () => new Response(brokenBody(signal), { status: answer === "body" ? 200 : 500 }));
      expect(await fetchJson("http://api.test/", isUser, { signal })).toMatchObject({ error: { kind: "timeout" } });
    }
  });

  test("a time limit next to another signal", async () => {
    const signal = AbortSignal.any([new AbortController().signal, AbortSignal.timeout(5)]);
    answerWith(whenAborted(signal));
    expect(await fetchOk("http://api.test/", { signal })).toMatchObject({ error: { kind: "timeout" } });
  });
});

describe("fetchOk", () => {
  test("gives the response, unread", async () => {
    const response = new Response("notes");
    answerWith(() => response);
    const answer = await fetchOk(new URL("http://api.test/notes.txt"));
    expect(answer).toMatchObject({ ok: true, value: response });
    expect(await response.text()).toBe("notes");
  });

  test("an opaque answer is what was asked for", async () => {
    for (const type of ["opaque", "opaqueredirect"]) {
      const response = Object.defineProperties(new Response(null), { type: { value: type }, ok: { value: false }, status: { value: 0 } });
      answerWith(() => response);
      expect((await fetchOk("http://api.test/", { redirect: "manual" })).ok).toBe(true);
    }
  });
});
