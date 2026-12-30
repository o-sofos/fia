/**
 * Type gates for fetchJson and fetchOk: which failures there are, what each
 * one holds, and which requests don't compile. `bun run test:types` is the
 * gate (the @ts-expect-error lines must fail); nothing here sends a request.
 */
import { expect, test } from "bun:test";
import { Match } from "../control/control";
import { $, Mut, type Signal } from "../reactivity/reactivity";
import { resource, type Resource } from "../reactivity/resource";
import { fetchJson, fetchOk, type ErrorData, type ErrorShapes, type FetchError, type FetchJsonOptions, type FetchOkError, type FetchOptions, type HttpErrorStatus, type HttpMethod, type OkResponse, type Shape, type StandardShape, type StatusFailure, type WrongShape } from "./fetch";
import type { Result } from "./result";

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? true : false;
const assertType = <T extends true>(_: T) => {};
/** Type-check `fn` without running it. */
const typeOnly = (_fn: () => void) => {};

interface User { readonly name: string }
interface Invalid { readonly fields: readonly string[] }
interface Missing { readonly id: number }
declare const isUser: (value: unknown) => value is User;
declare const isInvalid: (value: unknown) => value is Invalid;
declare const isMissing: StandardShape<Missing>;
declare const signal: AbortSignal;

type KindOf<P> = P extends Promise<Result<unknown, infer E extends { kind: string }>> ? E["kind"] : never;
type ErrorOf<P> = P extends Promise<Result<unknown, infer E>> ? E : never;

test("the data has the type its shape proves", () => {
  typeOnly(() => {
    const byPredicate = fetchJson("/u", isUser);
    assertType<Equal<typeof byPredicate, Promise<Result<User, FetchError<{}, undefined>>>>>(true);
    const bySchema = fetchJson("/m", isMissing);
    assertType<Equal<typeof bySchema, Promise<Result<Missing, FetchError<{}, undefined>>>>>(true);
    // As Zod and Valibot declare it: a namespace of types, with more than Fia reads
    const zodLike = null as unknown as {
      readonly "~standard": {
        readonly version: 1;
        readonly vendor: string;
        readonly validate: (value: unknown, options?: { readonly libraryOptions?: Record<string, unknown> | undefined }) =>
          | { readonly value: { id: string }; readonly issues?: undefined }
          | { readonly issues: ReadonlyArray<{ readonly message: string; readonly path?: ReadonlyArray<PropertyKey | { readonly key: PropertyKey }> | undefined }> }
          | Promise<{ readonly value: { id: string }; readonly issues?: undefined } | { readonly issues: ReadonlyArray<{ readonly message: string }> }>;
        readonly types?: { readonly input: string; readonly output: { id: string } } | undefined;
      };
    };
    const byZod = fetchJson("/z", zodLike);
    assertType<Equal<typeof byZod, Promise<Result<{ id: string }, FetchError<{}, undefined>>>>>(true);

    // @ts-expect-error without a shape, nothing says what the data is
    void fetchJson("/u");
    // @ts-expect-error neither does a claim
    void fetchJson<User>("/u");
    // @ts-expect-error a boolean proves nothing about the type
    void fetchJson("/u", (value: unknown): boolean => value !== null);
    // An inferred predicate is one
    const text = fetchJson("/t", (value) => typeof value === "string");
    assertType<Equal<typeof text, Promise<Result<string, FetchError<{}, undefined>>>>>(true);
  });
  expect(typeof fetchJson).toBe("function");
});

test("only the failures that can happen are in the type", () => {
  typeOnly(() => {
    const plain = fetchOk("/x");
    assertType<Equal<KindOf<typeof plain>, "invalid-request" | "network" | "status">>(true);
    const stoppable = fetchOk("/x", { signal });
    assertType<Equal<KindOf<typeof stoppable>, "invalid-request" | "aborted" | "timeout" | "network" | "status">>(true);
    const declared = fetchOk("/x", { errors: { 422: isInvalid } });
    assertType<Equal<KindOf<typeof declared>, "invalid-request" | "network" | "status" | "not-json" | "wrong-shape">>(true);
    const json = fetchJson("/x", isUser);
    assertType<Equal<KindOf<typeof json>, "invalid-request" | "network" | "status" | "not-json" | "wrong-shape">>(true);
    const jsonStoppable = fetchJson("/x", isUser, { signal });
    assertType<Equal<KindOf<typeof jsonStoppable>, FetchError["kind"]>>(true);
    // One that may be there counts
    const maybe = fetchOk("/x", {} as { signal?: AbortSignal });
    assertType<Equal<KindOf<typeof maybe>, FetchOkError["kind"]>>(true);
  });
});

test("a status is one that exists", () => {
  typeOnly(() => {
    const error = null as unknown as FetchOkError<{}, undefined>;
    if (error.kind !== "status") return;
    if (error.status === 404) assertType<Equal<typeof error.code, number>>(true);
    if (error.status === "other") assertType<Equal<typeof error.body, string>>(true);
    // @ts-expect-error 440 isn't a status
    if (error.status === 440) return;
    // @ts-expect-error a good status isn't a failure
    if (error.status === 200) return;
    // @ts-expect-error the status is a number
    if (error.status === "404") return;
    if (error.status === 429 || error.status === 503) assertType<Equal<typeof error.retryAfter, number | undefined>>(true);
    // @ts-expect-error a 404 doesn't say when to try again
    if (error.status === 404) void error.retryAfter;
    // @ts-expect-error nothing was declared for it
    if (error.status === 422) void error.data;
  });
});

test("a declared error body is the failure's data", () => {
  typeOnly(() => {
    const call = fetchJson("/x", isUser, { signal, errors: { 404: isMissing, 422: isInvalid, 429: isInvalid } });
    assertType<Equal<typeof call, Promise<Result<User, FetchError<{ 404: Missing; 422: Invalid; 429: Invalid }, AbortSignal>>>>>(true);
    const error = null as unknown as ErrorOf<typeof call>;
    if (error.kind !== "status") return;
    if (error.status === 404) assertType<Equal<typeof error.data, Missing>>(true);
    if (error.status === 422) assertType<Equal<typeof error.data, Invalid>>(true);
    if (error.status === 429) {
      assertType<Equal<typeof error.data, Invalid>>(true);
      assertType<Equal<typeof error.retryAfter, number | undefined>>(true);
    }
    // @ts-expect-error 409 wasn't declared
    if (error.status === 409) void error.data;

    // @ts-expect-error 440 isn't a status
    void fetchOk("/x", { errors: { 440: isInvalid } });
    // @ts-expect-error also next to one that is
    void fetchOk("/x", { errors: { 404: isMissing, 440: isInvalid } });
    // @ts-expect-error a body needs a shape
    void fetchOk("/x", { errors: { 404: true } });
  });
});

test("any failure fits FetchError, for a function that explains them", () => {
  typeOnly(() => {
    const explain = (error: FetchError): string => error.kind;
    const declared = null as unknown as ErrorOf<ReturnType<typeof fetchJson<User, { 404: Missing; 503: Invalid }, AbortSignal>>>;
    explain(declared);
    explain(null as unknown as FetchOkError);
    explain(null as unknown as FetchError<{}, undefined>);
    assertType<Equal<Extract<FetchError, { kind: "wrong-shape" }>, WrongShape>>(true);
  });
});

test("requests that can't work don't compile", () => {
  typeOnly(() => {
    void fetchOk("/x", { method: "POST", body: "a", headers: { "X-A": "1" }, keepalive: true });
    void fetchOk("/x", { method: "DELETE" });
    void fetchOk("/x", { mode: "no-cors" });
    void fetchOk(new URL("https://example.com"), { redirect: "manual" });
    // @ts-expect-error a typo
    void fetchOk("/x", { method: "PSOT" });
    // @ts-expect-error fetch() sends it in small letters, and servers don't know it
    void fetchOk("/x", { method: "patch" });
    // @ts-expect-error a GET has no body
    void fetchOk("/x", { body: "a" });
    // @ts-expect-error nor when it says so
    void fetchOk("/x", { method: "GET", body: "a" });
    // @ts-expect-error an object isn't a body: JSON.stringify() it
    void fetchOk("/x", { method: "POST", body: { a: 1 } });
    // @ts-expect-error nobody can read the answer
    void fetchJson("/x", isUser, { mode: "no-cors" });
    // @ts-expect-error nor this one
    void fetchJson("/x", isUser, { redirect: "manual" });
    // @ts-expect-error an option that doesn't exist
    void fetchOk("/x", { timeout: 5000 });
  });
});

test("the response's json() is unknown", () => {
  typeOnly(() => {
    const response = null as unknown as OkResponse;
    const json = response.json();
    assertType<Equal<typeof json, Promise<unknown>>>(true);
    const copy = response.clone().json();
    assertType<Equal<typeof copy, Promise<unknown>>>(true);
  });
});

test("Match requires every kind and every status, or a default", () => {
  typeOnly(() => {
    const error = null as unknown as Signal<FetchOkError<{}, undefined>>;
    Match(error, "kind", { "invalid-request": () => 1, network: () => 2, status: (e) => e.value.code });
    // @ts-expect-error network is missing
    Match(error, "kind", { "invalid-request": () => 1, status: () => 3 });
    // @ts-expect-error nothing can abort it
    Match(error, "kind", { "invalid-request": () => 1, network: () => 2, status: () => 3, aborted: () => 4 });

    const status = null as unknown as Signal<StatusFailure>;
    Match(() => status.value.status, { 404: () => 1, other: () => 2, _: () => 3 });
    // @ts-expect-error the rest is missing
    Match(() => status.value.status, { 404: () => 1, 500: () => 2 });
    // @ts-expect-error 440 isn't a status
    Match(() => status.value.status, { 440: () => 1, _: () => 2 });
    Match(() => status.value.code, { 404: () => 1, "[500..600)": () => 2, _: () => 3 });
  });
});

test("a resource's error is the request's", () => {
  typeOnly(() => {
    const id = $(Mut(1));
    const user = resource(id, (n, stop) => fetchJson(`/users/${n}`, isUser, { signal: stop, errors: { 404: isMissing } }));
    assertType<Equal<typeof user, Resource<User, FetchError<{ 404: Missing }, AbortSignal>>>>(true);
  });
});

test("the registered statuses", () => {
  const isStatus: Shape<HttpErrorStatus> = (value: unknown): value is HttpErrorStatus => value === 404;
  expect(isStatus(404)).toBe(true);
});

test("data nobody checked can't be claimed", () => {
  typeOnly(() => {
    type Claimed = Promise<Result<User, FetchError<{ 422: Invalid }>>>;
    // @ts-expect-error the return type says there is data, and nothing declares it
    const byReturn = (): Claimed => fetchJson("/x", isUser);
    // @ts-expect-error nor here
    const okByReturn = (): Promise<Result<OkResponse, FetchOkError<{ 422: Invalid }>>> => fetchOk("/x");
    void byReturn; void okByReturn;
    // @ts-expect-error a type argument is a claim too
    void fetchOk<{ 422: Invalid }>("/x");
    // @ts-expect-error and so is this one
    void fetchJson<User, { 422: Invalid }>("/x", isUser);

    // @ts-expect-error options without declared errors hold none
    const hidden: FetchOptions = { errors: { 422: isInvalid } };
    // @ts-expect-error nor nonsense
    const nonsense: FetchOptions = { errors: { 440: "x" } };
    void hidden; void nonsense;
    // @ts-expect-error nor with a type argument
    void fetchJson<User>("/x", isUser, { errors: { 440: isInvalid } });

    const maybe: { 422?: typeof isInvalid; 404: typeof isMissing } = { 404: isMissing };
    // @ts-expect-error a shape that may be missing
    void fetchOk("/x", { errors: maybe });
    // @ts-expect-error nor statuses nobody knows
    void fetchOk("/x", { errors: {} as Record<number, typeof isInvalid> });
  });
});

test("a type argument for the data keeps the rest working", () => {
  typeOnly(() => {
    const plain = fetchJson<User>("/x", isUser);
    assertType<Equal<typeof plain, Promise<Result<User, FetchError<{}, undefined>>>>>(true);
    const stoppable = fetchJson<User>("/x", isUser, { signal });
    assertType<Equal<typeof stoppable, Promise<Result<User, FetchError>>>>(true);
  });
});

test("functions around them", () => {
  typeOnly(() => {
    const get = <T>(path: string, shape: Shape<T>, stop: AbortSignal): Promise<Result<T, FetchError>> => fetchJson(`/api/${path}`, shape, { signal: stop });
    const got = get("me", isUser, signal);
    assertType<Equal<typeof got, Promise<Result<User, FetchError>>>>(true);
    const post = <T, E extends ErrorData>(shape: Shape<T>, errors: ErrorShapes<E>) => fetchJson("/x", shape, { method: "POST", errors });
    void post(isUser, { 422: isInvalid });
    const options: FetchJsonOptions = { method: "POST", body: "x" };
    void fetchJson("/x", isUser, options);
    const method = "POST" as HttpMethod;
    void fetchOk("/x", { method });
    // @ts-expect-error a stream says how it is sent
    void fetchOk("/x", { method: "POST", body: new ReadableStream() });
    void fetchOk("/x", { method: "POST", body: new ReadableStream(), duplex: "half" });
  });
});

test("a shape that proves nothing gives unknown, never any", () => {
  typeOnly(() => {
    const list = fetchJson("/x", Array.isArray);
    assertType<Equal<typeof list, Promise<Result<readonly unknown[], FetchError<{}, undefined>>>>>(true);
    const stoppable = fetchJson("/x", Array.isArray, { signal });
    assertType<Equal<typeof stoppable, Promise<Result<readonly unknown[], FetchError>>>>(true);
    const loose = fetchJson("/x", {} as StandardShape<ReturnType<typeof JSON.parse>>, { errors: { 422: isInvalid } });
    assertType<Equal<typeof loose, Promise<Result<unknown, FetchError<{ 422: Invalid }, undefined>>>>>(true);
    const declared = null as unknown as ErrorOf<ReturnType<typeof listErrors>>;
    if (declared.kind === "status" && declared.status === 422) assertType<Equal<typeof declared.data, readonly unknown[]>>(true);
    // What it does prove stays
    const names = fetchJson("/x", (value): value is string[] => Array.isArray(value) && value.every((v) => typeof v === "string"));
    assertType<Equal<typeof names, Promise<Result<string[], FetchError<{}, undefined>>>>>(true);
    const text = fetchJson("/x", {} as Shape<unknown>);
    assertType<Equal<typeof text, Promise<Result<unknown, FetchError<{}, undefined>>>>>(true);
  });
});
const listErrors = () => fetchOk("/x", { errors: { 422: Array.isArray } });
