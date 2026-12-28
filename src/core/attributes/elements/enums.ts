/**
 * Common enum types used across HTML attributes
 */

export type InputMode = "none" | "text" | "decimal" | "numeric" | "tel" | "search" | "email" | "url";

export type AutoCapitalize = "off" | "none" | "on" | "sentences" | "words" | "characters";

export type EnterKeyHint = "enter" | "done" | "go" | "next" | "previous" | "search" | "send";

export type FormMethod = "get" | "post" | "dialog";

export type FormEnctype = "application/x-www-form-urlencoded" | "multipart/form-data" | "text/plain";

export type CrossOrigin = "anonymous" | "use-credentials" | "";

export type Decoding = "sync" | "async" | "auto";

export type Loading = "eager" | "lazy";

export type FetchPriority = "high" | "low" | "auto";

export type Preload = "none" | "metadata" | "auto" | "";

export type ReferrerPolicy =
    | "no-referrer" | "no-referrer-when-downgrade" | "origin" | "origin-when-cross-origin"
    | "same-origin" | "strict-origin" | "strict-origin-when-cross-origin" | "unsafe-url" | "";

export type Target = "_self" | "_blank" | "_parent" | "_top" | (string & {});

export type Dir = "ltr" | "rtl" | "auto";

export type Wrap = "soft" | "hard";

export type ThScope = "row" | "col" | "rowgroup" | "colgroup";

/** What a field is for, so a browser can fill it in: the last word of an `autocomplete`, before `webauthn`. */
export type AutofillField =
    // Name
    | "name" | "honorific-prefix" | "given-name" | "additional-name" | "family-name" | "honorific-suffix" | "nickname"
    | "username" | "new-password" | "current-password" | "one-time-code"
    | "organization-title" | "organization" | "street-address"
    // Address
    | "address-line1" | "address-line2" | "address-line3" | "address-level4" | "address-level3" | "address-level2" | "address-level1"
    | "country" | "country-name" | "postal-code"
    // Payment
    | "cc-name" | "cc-given-name" | "cc-additional-name" | "cc-family-name" | "cc-number" | "cc-exp" | "cc-exp-month" | "cc-exp-year" | "cc-csc" | "cc-type"
    | "transaction-currency" | "transaction-amount"
    // Contact
    | "language" | "bday" | "bday-day" | "bday-month" | "bday-year" | "sex" | "url" | "photo"
    | "tel" | "tel-country-code" | "tel-national" | "tel-area-code" | "tel-local" | "tel-local-prefix" | "tel-local-suffix" | "tel-extension"
    | "email" | "impp";

/**
 * An `autocomplete`: `"off"`, `"on"`, or an {@link AutofillField}, which a
 * section, `shipping` or `billing`, and `home`, `work`, `mobile`, `fax` or
 * `pager` may come before. The words of a literal are checked.
 */
export type Autocomplete =
    | "off" | "on" | AutofillField | "username webauthn" | "current-password webauthn"
    | "shipping street-address" | "billing street-address" | "shipping postal-code" | "billing postal-code"
    | (string & {});

/** What `<link rel="preload" as="...">` can load; browsers ignore any other value. */
export type PreloadDestination = "fetch" | "font" | "image" | "script" | "style" | "track";

/** What `<link rel="modulepreload" as="...">` can load. */
export type ModulePreloadDestination =
    | "audioworklet" | "json" | "paintworklet" | "script" | "serviceworker"
    | "sharedworker" | "style" | "text" | "worker";

/** Every value of a `<link>`'s `as`. */
export type LinkAs = PreloadDestination | ModulePreloadDestination;

export type HttpEquiv = "content-type" | "default-style" | "refresh" | "x-ua-compatible" | "content-security-policy";

/** Every value of a `<link>`'s `rel`. */
export type LinkRel =
    | "alternate" | "alternate stylesheet" | "apple-touch-icon" | "apple-touch-icon-precomposed"
    | "author" | "canonical" | "compression-dictionary" | "dns-prefetch" | "expect" | "help" | "icon"
    | "license" | "manifest" | "mask-icon" | "me" | "modulepreload" | "next" | "pingback" | "preconnect"
    | "prefetch" | "preload" | "prerender" | "prev" | "privacy-policy" | "search"
    | "stylesheet" | "terms-of-service";

/** Each word an `<a>`'s or `<area>`'s `rel` may hold. */
export type AnchorRelToken =
    | "alternate" | "author" | "bookmark" | "external" | "help" | "license" | "me"
    | "next" | "nofollow" | "noopener" | "noreferrer" | "opener" | "prev" | "privacy-policy"
    | "search" | "sponsored" | "tag" | "terms-of-service" | "ugc";

/** The `rel` of `<a>` and `<area>`: {@link AnchorRelToken} words separated by spaces. Each word of a literal is checked. */
export type AnchorRel = AnchorRelToken | (string & {});

/** Each word a `<form>`'s `rel` may hold. */
export type FormRelToken =
    | "external" | "help" | "license" | "next" | "nofollow" | "noopener" | "noreferrer"
    | "opener" | "prev" | "search";

/** The `rel` of `<form>`: {@link FormRelToken} words separated by spaces. Each word of a literal is checked. */
export type FormRel = FormRelToken | (string & {});

export type ControlsListToken = "nodownload" | "nofullscreen" | "noplaybackrate" | "noremoteplayback";

/** Space-separated controlslist tokens. Each word of a literal is checked. */
export type ControlsList = ControlsListToken | `${ControlsListToken} ${string}`;

export type SandboxToken =
    | "allow-downloads" | "allow-forms" | "allow-modals" | "allow-orientation-lock"
    | "allow-pointer-lock" | "allow-popups" | "allow-popups-to-escape-sandbox"
    | "allow-presentation" | "allow-same-origin" | "allow-scripts" | "allow-storage-access-by-user-activation"
    | "allow-top-navigation" | "allow-top-navigation-by-user-activation"
    | "allow-top-navigation-to-custom-protocols";

/**
 * Space-separated sandbox tokens. "" applies all restrictions. Each word of a
 * literal is checked.
 */
export type Sandbox = "" | SandboxToken | `${SandboxToken} ${string}`;
