/**
 * Type tests over every tag: narrowing an element keeps what the DOM says about
 * it. A form has `[name: string]: any`, and leaving a key out of such a type
 * with `Omit` makes all of its members `any`. Checked by `bun run test:types`.
 */
import { expect, test } from "bun:test";
import type { SmartSVGElement, SVGElementOf } from "../svg/svg";
import { div, form, select } from "./elements";
import type { SmartElement } from "./SmartElement";

type IsAny<T> = 0 extends 1 & T ? true : false;
/** Members every element has, from each of the DOM's interfaces it extends. */
type Common = "addEventListener" | "appendChild" | "isConnected" | "tagName" | "closest" | "id";
type Lost<El> = string extends keyof El ? "takes any name" : { [K in Common]: K extends keyof El ? (IsAny<El[K]> extends true ? K : never) : K }[Common];

type NoClass = { readonly id: "x" };
type Fixed = { readonly id: "x"; readonly class: "card" };
type Listed = { readonly class: readonly ["card", "big"]; readonly "data-n": "1" };
type LostIn<P> = { [K in keyof HTMLElementTagNameMap]: [Lost<SmartElement<K, P>>] extends [never] ? never : K }[keyof HTMLElementTagNameMap];
/** (Fia has no script or style in SVG.) */
type SVGTag = Exclude<keyof SVGElementTagNameMap, "script" | "style">;
type LostInSVG<P> = { [K in SVGTag]: [Lost<SmartSVGElement<K, P>>] extends [never] ? never : K }[SVGTag];
/** Tags whose element no longer fits where the DOM's own type is asked for. */
type Unfit<P> = { [K in keyof HTMLElementTagNameMap]: SmartElement<K, P> extends HTMLElementTagNameMap[K] ? never : K }[keyof HTMLElementTagNameMap];
type UnfitSVG<P> = { [K in SVGTag]: SmartSVGElement<K, P> extends SVGElementOf<K> ? never : K }[SVGTag];

/** Compiles only for `never`: the error names the tags. */
const none = <T extends never>(..._: T[]): void => {};

const typeOnly = (): void => {
  none<LostIn<unknown>>(); none<LostIn<NoClass>>(); none<LostIn<Fixed>>(); none<LostIn<Listed>>();
  none<LostInSVG<unknown>>(); none<LostInSVG<NoClass>>(); none<LostInSVG<Fixed>>(); none<LostInSVG<Listed>>();
  none<Unfit<unknown>>(); none<Unfit<NoClass>>(); none<Unfit<Fixed>>(); none<Unfit<Listed>>();
  none<UnfitSVG<unknown>>(); none<UnfitSVG<NoClass>>(); none<UnfitSVG<Fixed>>(); none<UnfitSVG<Listed>>();

  form({ id: "signup", class: ["card", "wide"] }, (el) => {
    const id: "signup" = el.id;
    const plain: HTMLFormElement = el;
    el.requestSubmit();
    el.classList.add("wide");
    el.addEventListener("submit", (e) => { const submitter: HTMLElement | null = e.submitter; void submitter; });
    const first: Element | undefined = el[0];
    // @ts-expect-error - no such method
    el.requestSubmitt();
    // @ts-expect-error - what is in the form is in el.elements, whose type says it may not be there
    el.email;
    el.classList.add("tall");
    // @ts-expect-error - no such method
    el.classList.ad("tall");
    void [id, plain, first];
  });
  select((el) => { const option: HTMLOptionElement | HTMLOptGroupElement | undefined = el[0]; void option; });
  // @ts-expect-error - no such member
  div((el) => { el.clientHeigth; });
};

test("type assertions compile (checked by test:types)", () => {
  expect(typeof typeOnly).toBe("function");
});
