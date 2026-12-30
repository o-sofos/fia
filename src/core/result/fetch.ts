/**
 * `fetch()` with every failure as a value: `fetchJson` and `fetchOk` return a
 * `Result` whose error says what went wrong, down to the status code.
 */

import { err, ok, type Result } from "./result";

// =============================================================================
// Requests
// =============================================================================

/**
 * The HTTP methods a page can send, in the capitals servers expect. `fetch()`
 * itself takes any string, and sends `"patch"` as a method no server knows.
 */
export type HttpMethod = "GET" | "HEAD" | "POST" | "PUT" | "PATCH" | "DELETE" | "OPTIONS" | "QUERY";

/** `GET` and `HEAD` requests have no body, and a stream has to say it is sent before the answer comes: `fetch()` throws otherwise. */
type MethodAndBody =
  | { readonly method?: HttpMethod; readonly body?: null }
  | { readonly method: Exclude<HttpMethod, "GET" | "HEAD">; readonly body: Exclude<BodyInit, ReadableStream> | null }
  | { readonly method: Exclude<HttpMethod, "GET" | "HEAD">; readonly body: ReadableStream; readonly duplex: "half" };

/**
 * What {@link fetchOk} takes: `fetch()`'s options with a `method` that exists,
 * no body on a `GET`, and in `errors` the {@link Shape} of what this API sends
 * with a status, such as `{ 422: isInvalidFields }`.
 */
export type FetchOptions<Errors extends ErrorData = {}, Signal extends AbortSignal | null | undefined = AbortSignal | null | undefined> =
  & Omit<RequestInit, "method" | "body" | "signal">
  & MethodAndBody
  & {
    /** Aborts the request: `resource` passes one to its fetcher. For a time limit, `AbortSignal.timeout(5000)`. */
    readonly signal?: Signal;
    /** What this API sends with a status, by status: that failure then has it as `data`, checked. */
    readonly errors?: ErrorShapes<Errors>;
  };

/**
 * What {@link fetchJson} takes: {@link FetchOptions} without the two that give
 * an answer nobody can read, `mode: "no-cors"` and `redirect: "manual"`.
 */
export type FetchJsonOptions<Errors extends ErrorData = {}, Signal extends AbortSignal | null | undefined = AbortSignal | null | undefined> =
  & FetchOptions<Errors, Signal>
  & { readonly mode?: "cors" | "same-origin"; readonly redirect?: "follow" | "error" };

// =============================================================================
// Shapes
// =============================================================================

/** One thing wrong with a value, and where in it: `["address", "city"]`. */
export interface ShapeIssue {
  /** What is wrong. */
  readonly message: string;
  /** The keys that lead to it, empty for the value itself. */
  readonly path: readonly PropertyKey[];
}

/**
 * The part of the [Standard Schema](https://standardschema.dev) interface Fia
 * uses. Zod, Valibot and ArkType schemas have it, so they work as they are.
 */
export interface StandardShape<T> {
  /** The schema's validator, under the name the standard gives it. */
  readonly "~standard": {
    readonly validate: (value: unknown) => StandardResult<T> | Promise<StandardResult<T>>;
  };
}

type StandardResult<T> =
  | { readonly value: T; readonly issues?: undefined }
  | { readonly issues: readonly { readonly message: string; readonly path?: readonly (PropertyKey | { readonly key: PropertyKey })[] | undefined }[] };

/**
 * What tells whether data from outside is a `T`: a type predicate, or a schema
 * from Zod, Valibot, ArkType or any other library that follows Standard Schema.
 *
 * @example
 * ```ts
 * import type { Shape } from "fia/result";
 *
 * interface User { readonly name: string }
 * const isUser: Shape<User> = (value: unknown): value is User =>
 *   typeof value === "object" && value !== null && "name" in value && typeof value.name === "string";
 * ```
 */
export type Shape<T> = ((value: unknown) => value is T) | StandardShape<T>;

/** Whether a shape proves nothing about what it lets through: `any`, or a list of `any`, as `Array.isArray` gives. */
type IsLoose<T> = 0 extends 1 & T ? true : T extends readonly (infer Item)[] ? (0 extends 1 & Item ? true : false) : false;
/** What such a shape does prove. */
type Proven<T> = IsLoose<T> extends true ? (0 extends 1 & T ? unknown : readonly unknown[]) : T;

// =============================================================================
// Failures
// =============================================================================

/**
 * The status codes a request can fail with: every 4xx and 5xx code in IANA's
 * registry. One that isn't here, such as `440`, doesn't compile.
 */
export type HttpErrorStatus =
  | 400 | 401 | 402 | 403 | 404 | 405 | 406 | 407 | 408 | 409 | 410 | 411 | 412 | 413 | 414 | 415 | 416 | 417
  | 421 | 422 | 423 | 424 | 425 | 426 | 428 | 429 | 431 | 451
  | 500 | 501 | 502 | 503 | 504 | 505 | 506 | 507 | 508 | 510 | 511;

/** {@link HttpErrorStatus} at run time. */
const REGISTERED = /^(?:4(?:0\d|1[0-7]|2[1-689]|31|51)|5(?:0[0-8]|1[01]))$/;

/** The type of what an API sends with a status, by status: `{ 422: InvalidFields }`. */
export type ErrorData = { readonly [Status in HttpErrorStatus]?: unknown };

/**
 * The {@link Shape} of each status in `Errors`. Any other key is an error, and
 * so is one that may be missing: its failure would have `data` or not.
 */
export type ErrorShapes<Errors> =
  & { readonly [Status in keyof Errors]-?: Status extends HttpErrorStatus | `${HttpErrorStatus}` ? Shape<Errors[Status]> : never }
  & ([keyof Errors] extends [never] ? { readonly [status: string]: never } : unknown);

/** The request can't be sent as written: a URL that isn't one, or a header with a line break in it. */
export interface InvalidRequest {
  /** Tells the failures apart. */
  readonly kind: "invalid-request";
  /** What the browser threw. */
  readonly cause: unknown;
}

/** The request's `signal` was aborted. */
export interface Aborted {
  /** Tells the failures apart. */
  readonly kind: "aborted";
  /** What `abort(reason)` was called with; a `DOMException` when it was nothing. */
  readonly reason: unknown;
}

/** The request's `signal` came from `AbortSignal.timeout()`, and the time ran out. */
export interface TimedOut {
  /** Tells the failures apart. */
  readonly kind: "timeout";
}

/**
 * No answer, or one that broke off: no connection, an unknown host, a bad
 * certificate, or a request CORS, a content security policy or an ad blocker
 * stopped. Browsers don't tell a page which, so neither can Fia.
 */
export interface NetworkFailure {
  /** Tells the failures apart. */
  readonly kind: "network";
  /** What the browser threw, for a log. */
  readonly cause: unknown;
}

/** The server answered with an error status. */
export interface StatusFailure<Status extends HttpErrorStatus | "other" = HttpErrorStatus | "other"> {
  /** Tells the failures apart. */
  readonly kind: "status";
  /** The status code, or `"other"` for one that isn't a registered error, such as Cloudflare's 520 or a 304. */
  readonly status: Status;
  /** The status code as a number, whatever it is: match ranges on it, `"[500..600)"`. */
  readonly code: number;
  /** The answer's headers. */
  readonly headers: Headers;
  /** The answer's text; empty if it broke off. */
  readonly body: string;
}

/** A {@link StatusFailure} that may say when to try again. */
export interface RetryFailure<Status extends 429 | 503 = 429 | 503> extends StatusFailure<Status> {
  /** Milliseconds to wait, from `Retry-After`. Another origin has to expose that header. */
  readonly retryAfter: number | undefined;
}

/** The answer should be JSON and isn't: often an HTML page from a proxy or a login. */
export interface NotJson {
  /** Tells the failures apart. */
  readonly kind: "not-json";
  /** The answer's status code. */
  readonly code: number;
  /** The answer's `Content-Type`. */
  readonly contentType: string | null;
  /** The text that isn't JSON. */
  readonly text: string;
}

/** The answer is JSON, and not of the {@link Shape} it should have. */
export interface WrongShape {
  /** Tells the failures apart. */
  readonly kind: "wrong-shape";
  /** The answer's status code. */
  readonly code: number;
  /** What is wrong with it. */
  readonly issues: readonly ShapeIssue[];
  /** The JSON as it came. */
  readonly value: unknown;
}

type FailureOf<Status extends HttpErrorStatus> = Status extends 429 | 503 ? RetryFailure<Status> : StatusFailure<Status>;

/** The statuses `Errors` has a body for, as numbers: TypeScript infers the keys of `{ 422: shape }` as text. */
type Declared<Errors> = keyof Errors extends infer Key
  ? Key extends HttpErrorStatus ? Key : Key extends `${infer Status extends HttpErrorStatus}` ? Status : never
  : never;

/** What the API sends with a status. */
type DataOf<Errors, Status extends HttpErrorStatus> = Errors extends { readonly [Key in Status]: infer Data } ? Proven<Data> : never;

type RetryFailures<Status> = Status extends 429 | 503 ? RetryFailure<Status> : never;
type DeclaredFailures<Errors, Status> = Status extends HttpErrorStatus
  ? FailureOf<Status> & { /** What the API sent, checked. */ readonly data: DataOf<Errors, Status> }
  : never;

/** Statuses with nothing of their own share one member, so the type stays short. */
type StatusFailures<Errors> =
  | StatusFailure<Exclude<HttpErrorStatus | "other", Declared<Errors> | 429 | 503>>
  | RetryFailures<Exclude<429 | 503, Declared<Errors>>>
  | DeclaredFailures<Errors, Declared<Errors>>;

/** Without a signal nothing can abort the request, so nobody has to handle it. */
type SignalFailures<Signal> = [Signal] extends [null | undefined] ? never : Aborted | TimedOut;

/**
 * Every way {@link fetchOk} can fail, told apart by `kind`. `Errors` are the
 * bodies declared in its `errors`, and `Signal` the type of its `signal`.
 */
export type FetchOkError<Errors = {}, Signal = AbortSignal> =
  | InvalidRequest
  | SignalFailures<Signal>
  | NetworkFailure
  | StatusFailures<Errors>
  | ([keyof Errors] extends [never] ? never : NotJson | WrongShape);

/**
 * Every way {@link fetchJson} can fail, told apart by `kind`. On its own it is
 * the type for a function that takes any of them.
 *
 * @example
 * ```ts
 * import type { FetchError } from "fia/result";
 *
 * function explain(error: FetchError): string {
 *   switch (error.kind) {
 *     case "status": return error.status === 404 ? "There is no such page" : `The server said ${error.code}`;
 *     case "network": return "Check your connection";
 *     case "timeout": return "That took too long";
 *     case "aborted": return "Stopped";
 *     case "invalid-request": case "not-json": case "wrong-shape": return "Something is wrong on our side";
 *   }
 * }
 * ```
 */
export type FetchError<Errors = {}, Signal = AbortSignal> = FetchOkError<Errors, Signal> | NotJson | WrongShape;

/** A `Response` with a good status. Its `json()` is `unknown`, not `any`: {@link fetchJson} checks it for you. */
export interface OkResponse extends Response {
  /** The body as JSON, of whatever shape it has. */
  json(): Promise<unknown>;
  /** A copy, for reading the body twice. */
  clone(): OkResponse;
}

// =============================================================================
// fetchOk and fetchJson
// =============================================================================

/**
 * `fetch()` for anything but JSON: a request whose answer you don't read, or
 * text, a file or a stream. Gives the response once its status is good, and
 * every failure as an error to handle: an error status too, which `fetch()`
 * lets through. An answer to `mode: "no-cors"` or `redirect: "manual"` is given
 * as it is: nobody can see its status.
 *
 * @example
 * ```ts
 * import { fetchOk } from "fia/result";
 *
 * const saved = await fetchOk("/api/draft", { method: "PUT", body: "Dear Ada" });
 * if (!saved.ok) console.error(saved.error.kind);
 * ```
 *
 * @example
 * ```ts
 * import { fetchOk, tryAsync } from "fia/result";
 *
 * const answer = await fetchOk("/notes.txt");
 * if (answer.ok) {
 *   // Reading the body can still break off
 *   const text = await tryAsync(() => answer.value.text());
 *   if (text.ok) console.log(text.value);
 * }
 * ```
 *
 * @param url - Where to send the request
 * @param options - `fetch()`'s options, and `errors`
 * @returns `Ok<OkResponse>` for a good status, or `Err<FetchOkError>`
 */
export function fetchOk<Signal extends AbortSignal | null | undefined = undefined>(
  url: string | URL,
  options?: FetchOptions<{}, Signal>,
): Promise<Result<OkResponse, FetchOkError<{}, Signal>>>;
export function fetchOk<Errors extends ErrorData, Signal extends AbortSignal | null | undefined = undefined>(
  url: string | URL,
  options: FetchOptions<Errors, Signal> & { readonly errors: ErrorShapes<Errors> },
): Promise<Result<OkResponse, FetchOkError<NoInfer<Errors>, Signal>>>;
export function fetchOk(url: string | URL, options?: object): Promise<Result<Response, Failure>> {
  return send(url, options);
}

/**
 * `fetch()` for JSON. The data has the type its {@link Shape} proves, never one
 * you only claimed, and every failure is an error to handle: an error status,
 * which `fetch()` lets through, an answer that isn't JSON, or one of another
 * shape. After a 204 or 205, which have no body, the shape gets `undefined`.
 * A shape that throws is a mistake in it, and makes the promise reject.
 *
 * @example
 * ```ts
 * import { fetchJson } from "fia/result";
 *
 * interface User { readonly name: string }
 * const isUser = (value: unknown): value is User =>
 *   typeof value === "object" && value !== null && "name" in value && typeof value.name === "string";
 *
 * const user = await fetchJson("/api/users/1", isUser);
 * if (user.ok) console.log(user.value.name);
 * else if (user.error.kind === "status" && user.error.status === 404) console.log("No such user");
 * else console.error(user.error);
 * ```
 *
 * @example
 * ```ts
 * import { fetchJson } from "fia/result";
 *
 * // What this API sends with a 422, so that failure has it as `data`
 * const isId = (value: unknown): value is number => typeof value === "number";
 * const isMessages = (value: unknown): value is readonly string[] =>
 *   Array.isArray(value) && value.every((item) => typeof item === "string");
 *
 * const added = await fetchJson("/api/users", isId, { method: "POST", body: "{}", errors: { 422: isMessages } });
 * if (!added.ok && added.error.kind === "status" && added.error.status === 422) console.log(added.error.data.join(", "));
 * ```
 *
 * @example
 * ```ts
 * import { fetchJson } from "fia/result";
 *
 * // Array.isArray says nothing about what is in the list: its items are unknown
 * const list = await fetchJson("/api/tags", Array.isArray);
 * if (list.ok) console.log(list.value.length);
 * ```
 *
 * @example
 * ```ts
 * import { fetchJson } from "fia/result";
 *
 * // A time limit
 * const isText = (value: unknown): value is string => typeof value === "string";
 * const motto = await fetchJson("/api/motto", isText, { signal: AbortSignal.timeout(5000) });
 * if (!motto.ok && motto.error.kind === "timeout") console.log("That took too long");
 * ```
 *
 * @param url - Where to send the request
 * @param shape - A type predicate or a schema for the data
 * @param options - `fetch()`'s options, and `errors`
 * @returns `Ok` with the data, or `Err<FetchError>`
 */
export function fetchJson<T, Errors extends ErrorData = {}, Signal extends AbortSignal | null | undefined = undefined>(
  url: string | URL,
  shape: Shape<T> & (IsLoose<T> extends true ? unknown : never),
  options?: FetchJsonOptions<Errors, Signal>,
): Promise<Result<Proven<T>, FetchError<NoInfer<Errors>, Signal>>>;
export function fetchJson<T, Signal extends AbortSignal | null | undefined = undefined>(
  url: string | URL,
  shape: Shape<T>,
  options?: FetchJsonOptions<{}, Signal>,
): Promise<Result<T, FetchError<{}, Signal>>>;
export function fetchJson<T, Errors extends ErrorData, Signal extends AbortSignal | null | undefined = undefined>(
  url: string | URL,
  shape: Shape<T>,
  options: FetchJsonOptions<Errors, Signal> & { readonly errors: ErrorShapes<Errors> },
): Promise<Result<T, FetchError<NoInfer<Errors>, Signal>>>;
export function fetchJson<T>(url: string | URL, shape: Shape<T>, options: FetchJsonOptions): Promise<Result<T, FetchError>>;
export async function fetchJson(url: string | URL, shape: Shape<unknown>, options: AnyOptions | object = {}): Promise<Result<unknown, Failure>> {
  const answer = await send(url, options);
  return answer.ok ? readJson(answer.value, shape, "signal" in options ? options.signal : undefined) : answer;
}

/** A failure with any status and data: what `fetchOk`'s and `fetchJson`'s types narrow. */
type Failure = InvalidRequest | Aborted | TimedOut | NetworkFailure | NotJson | WrongShape | (StatusFailure & { readonly retryAfter?: number | undefined; readonly data?: unknown });

/** The options of any request, whatever its errors and signal. */
type AnyOptions = Omit<RequestInit, "body"> & { readonly body?: BodyInit | null; readonly errors?: { readonly [Status in HttpErrorStatus]?: Shape<unknown> } };

async function send(url: string | URL, options: object | undefined): Promise<Result<Response, Failure>> {
  const { errors, ...init }: AnyOptions = options ?? {};
  let request: Request;
  try {
    request = new Request(url, init);
  } catch (cause) {
    return err({ kind: "invalid-request", cause });
  }

  let response: Response;
  try {
    response = await fetch(request);
  } catch (cause) {
    return err(broken(cause, init.signal));
  }
  // An opaque answer has status 0: asked for with "no-cors" or "manual"
  if (response.ok || response.type.startsWith("opaque")) return ok(response);

  const { status: code, headers } = response;
  const status = REGISTERED.test(`${code}`) ? (code as HttpErrorStatus) : "other";
  const shape = status === "other" ? undefined : errors?.[status];
  let body = "";
  try {
    body = await response.text();
  } catch (cause) {
    // The status says more than a body that broke off
    if (init.signal?.aborted === true || shape !== undefined) return err(broken(cause, init.signal));
  }
  const failure = {
    kind: "status", status, code, headers, body,
    ...((status === 429 || status === 503) && { retryAfter: retryAfter(headers) }),
  } as const;
  if (shape === undefined) return err(failure);
  const data = await parse(body, code, headers, shape);
  return data.ok ? err({ ...failure, data: data.value }) : data;
}

async function readJson(response: Response, shape: Shape<unknown>, signal: AbortSignal | null | undefined): Promise<Result<unknown, Failure>> {
  const { status, headers } = response;
  let text: string;
  try {
    text = await response.text();
  } catch (cause) {
    return err(broken(cause, signal));
  }
  return status === 204 || status === 205 ? check(undefined, status, shape) : parse(text, status, headers, shape);
}

async function parse(text: string, code: number, headers: Headers, shape: Shape<unknown>): Promise<Result<unknown, NotJson | WrongShape>> {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return err({ kind: "not-json", code, contentType: headers.get("Content-Type"), text });
  }
  return check(value, code, shape);
}

/** Whether a value has a shape. A shape that throws is a mistake in it, and rejects. */
async function check(value: unknown, code: number, shape: Shape<unknown>): Promise<Result<unknown, WrongShape>> {
  const wrong = (issues: readonly ShapeIssue[]): Result<never, WrongShape> => err({ kind: "wrong-shape", code, issues, value });
  // First: an ArkType schema is a function too
  if ("~standard" in shape) {
    const result = await shape["~standard"].validate(value);
    if (result.issues === undefined) return ok(result.value);
    return wrong(result.issues.map(({ message, path = [] }) => ({ message, path: path.map((at) => (typeof at === "object" ? at.key : at)) })));
  }
  return shape(value) ? ok(value) : wrong([{ message: "Not the expected shape", path: [] }]);
}

/**
 * Why a request or its body broke off. The signal knows: what `fetch()` throws
 * after `abort(reason)` is the reason, which can be anything.
 */
function broken(cause: unknown, signal: AbortSignal | null | undefined): Aborted | TimedOut | NetworkFailure {
  if (signal?.aborted !== true) return { kind: "network", cause };
  const reason: unknown = signal.reason;
  return typeof reason === "object" && reason !== null && "name" in reason && reason.name === "TimeoutError" ? { kind: "timeout" } : { kind: "aborted", reason };
}

/** `Retry-After` in milliseconds: it is a number of seconds, or a date. */
function retryAfter(headers: Headers): number | undefined {
  const header = headers.get("Retry-After")?.trim();
  if (!header) return undefined;
  if (/^\d+$/.test(header)) return Number(header) * 1000;
  // A date starts with its weekday. Date.parse() makes one of "-1" and "1.5" too
  const wait = /^[A-Z][a-z]{2}/.test(header) ? Date.parse(header) - Date.now() : NaN;
  return Number.isNaN(wait) ? undefined : Math.max(0, wait);
}
