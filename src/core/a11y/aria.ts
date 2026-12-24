import type { Signal } from "../reactivity/reactivity.ts";

export type AccessibilityOptions =
	| { __type: "role"; role: AriaRole }
	| { __type: "state"; state: AriaState; value: AriaStateValue<AriaState> }
	| { __type: "property"; property: AriaProperty; value: AriaPropertyValue<AriaProperty> };

// Value type definitions
type AriaBoolean = "true" | "false";
type AriaTristate = AriaBoolean | "mixed";
type AriaIdReference = string;
type AriaIdReferenceList = string;
type AriaUndefineable<T extends string> = T | "undefined";

export type AriaHasPopupValue = AriaBoolean | "menu" | "listbox" | "tree" | "grid" | "dialog" | "non-modal-dialog";

interface AriaStateValueMap {
	// Simple boolean
	"aria-busy": AriaBoolean;
	"aria-disabled": AriaBoolean;
	"aria-selected": AriaBoolean | "undefined";

	// Tristate (true/false/mixed)
	"aria-checked": AriaUndefineable<AriaTristate>;
	"aria-pressed": AriaUndefineable<AriaTristate>;

	// Boolean with undefined
	"aria-expanded": AriaUndefineable<AriaBoolean>;
	"aria-grabbed": AriaUndefineable<AriaBoolean> | "deprecated";
	"aria-hidden": AriaUndefineable<AriaBoolean>;

	// Enumerated
	"aria-invalid": AriaBoolean | "grammar" | "spelling";
	"aria-current": AriaBoolean | "page" | "step" | "location" | "date" | "time";
}

// Property to value type mapping
interface AriaPropertyValueMap {
	// ID References
	"aria-activedescendant": AriaIdReference;
	"aria-controls": AriaIdReferenceList;
	"aria-describedby": AriaIdReferenceList;
	"aria-details": AriaIdReference;
	"aria-errormessage": AriaIdReference;
	"aria-flowto": AriaIdReferenceList;
	"aria-labelledby": AriaIdReferenceList;
	"aria-owns": AriaIdReferenceList;

	// Boolean
	"aria-atomic": AriaBoolean;
	"aria-modal": AriaBoolean;
	"aria-multiline": AriaBoolean;
	"aria-multiselectable": AriaBoolean;
	"aria-readonly": AriaBoolean;
	"aria-required": AriaBoolean;

	// Tristate
	"aria-expanded": AriaBoolean | "undefined";
	"aria-hidden": AriaBoolean | "undefined";

	// Enumerated
	"aria-autocomplete": "none" | "inline" | "list" | "both";
	"aria-dropeffect": "none" | "copy" | "execute" | "link" | "move" | "popup";
	"aria-haspopup": AriaHasPopupValue;
	"aria-live": "off" | "polite" | "assertive";
	"aria-orientation": "horizontal" | "vertical" | "undefined";
	"aria-relevant": AriaRelevant;
	"aria-sort": "none" | "ascending" | "descending" | "other";

	// Numeric (integers)
	"aria-colcount": number;
	"aria-colindex": number;
	"aria-colspan": number;
	"aria-level": number;
	"aria-posinset": number;
	"aria-rowcount": number;
	"aria-rowindex": number;
	"aria-rowspan": number;
	"aria-setsize": number;

	// Numeric (float)
	"aria-valuemax": number;
	"aria-valuemin": number;
	"aria-valuenow": number;

	// String
	"aria-label": string;
	"aria-valuetext": string;
	"aria-keyshortcuts": string;
	"aria-roledescription": string;
	"aria-placeholder": string;
	"aria-description": string;
	"aria-braillelabel": string;
	"aria-brailleroledescription": string;
	"aria-colindextext": string;
	"aria-rowindextext": string;
}

type AriaRelevantToken = "additions" | "removals" | "text";
/** `all`, or one to three distinct space-separated tokens */
type AriaRelevant =
	| "all"
	| AriaRelevantToken
	| { [A in AriaRelevantToken]: { [B in Exclude<AriaRelevantToken, A>]: `${A} ${B}` | `${A} ${B} ${Exclude<AriaRelevantToken, A | B>}` }[Exclude<AriaRelevantToken, A>] }[AriaRelevantToken];

// Derive the union type from the map keys
export type AriaProperty = keyof AriaPropertyValueMap;
export type AriaPropertyValue<P extends AriaProperty> = AriaPropertyValueMap[P];

// Derive the union type from the map keys
export type AriaState = keyof AriaStateValueMap;

// Type-safe getter for property values
export type AriaValueFor<P extends AriaProperty> = AriaPropertyValueMap[P];

// Type-safe getter for state values
export type AriaStateValueFor<S extends AriaState> = AriaStateValueMap[S];
export type AriaStateValue<S extends AriaState> = AriaStateValueMap[S];

/** Every ARIA attribute (states and properties) */
export type AriaAttributeName = AriaProperty | AriaState;

/** Value type of any ARIA attribute */
export type AriaAttributeValue<N extends AriaAttributeName> = N extends AriaState
	? AriaStateValueMap[N]
	: N extends AriaProperty
	? AriaPropertyValueMap[N]
	: never;

/**
 * What a prop accepts for an ARIA attribute: its string tokens, plus a plain
 * boolean wherever the tokens include "true" and "false" (serialized as such —
 * an ARIA "false" is not the same as the attribute being absent).
 */
export type AriaInput<V> = V | ("true" extends V ? ("false" extends V ? boolean : never) : never);

/** Kebab-case ARIA props: `"aria-label"`, `"aria-expanded"`, ... */
export type AriaKebabAttributes = {
	[N in AriaAttributeName]?: AriaInput<AriaAttributeValue<N>> | Signal<AriaInput<AriaAttributeValue<N>>>;
};

// Type-safe ARIA attributes object
export type AriaAttributes = {
	[P in AriaProperty]?: AriaValueFor<P>;
};
// Type-safe ARIA states object
export type AriaStates = {
	[S in AriaState]?: AriaStateValueFor<S>;
};

// Helper to build aria attributes
export function buildAriaAttributes(attrs: AriaAttributes): Record<string, string> {
	const result: Record<string, string> = {};
	for (const [key, value] of Object.entries(attrs)) {
		if (value !== undefined) {
			result[key] = String(value);
		}
	}
	return result;
}

export function buildAriaStates(states: AriaStates): Record<string, string> {
	const result: Record<string, string> = {};
	for (const [key, value] of Object.entries(states)) {
		if (value !== undefined) {
			result[key] = String(value);
		}
	}
	return result;
}

// Abstract roles - not to be used directly in markup
type AbstractRole = "command" | "composite" | "input" | "landmark" | "range" | "roletype" | "section" | "sectionhead" | "select" | "structure" | "widget" | "window";

// Landmark roles
type LandmarkRole = "banner" | "complementary" | "contentinfo" | "form" | "main" | "navigation" | "region" | "search";

// Widget roles
type WidgetRole =
	| "button"
	| "checkbox"
	| "gridcell"
	| "link"
	| "menuitem"
	| "menuitemcheckbox"
	| "menuitemradio"
	| "meter"
	| "option"
	| "progressbar"
	| "radio"
	| "scrollbar"
	| "searchbox"
	| "separator"
	| "slider"
	| "spinbutton"
	| "switch"
	| "tab"
	| "tabpanel"
	| "textbox"
	| "treeitem";

// Composite widget roles
type CompositeWidgetRole = "combobox" | "grid" | "listbox" | "menu" | "menubar" | "radiogroup" | "tablist" | "tree" | "treegrid";

// Document structure roles
type DocumentStructureRole =
	| "application"
	| "article"
	| "cell"
	| "columnheader"
	| "definition"
	| "directory"
	| "document"
	| "feed"
	| "figure"
	| "group"
	| "heading"
	| "img"
	| "list"
	| "listitem"
	| "math"
	| "none"
	| "note"
	| "presentation"
	| "row"
	| "rowgroup"
	| "rowheader"
	| "table"
	| "term"
	| "toolbar"
	| "tooltip"
	// ARIA 1.2
	| "generic"
	| "blockquote"
	| "caption"
	| "code"
	| "deletion"
	| "emphasis"
	| "insertion"
	| "paragraph"
	| "strong"
	| "subscript"
	| "superscript"
	| "time";

// Live region roles
type LiveRegionRole = "alert" | "log" | "marquee" | "status" | "timer";

// Window roles
type WindowRole = "alertdialog" | "dialog";

// ============================================================
// Concrete roles (usable in markup)
// ============================================================

export type ConcreteAriaRole = LandmarkRole | WidgetRole | CompositeWidgetRole | DocumentStructureRole | LiveRegionRole | WindowRole;

// All roles including abstract (for type checking/validation)
export type AriaRole = ConcreteAriaRole | AbstractRole;

// ============================================================
// Role to Required/Supported Attributes Mapping
// ============================================================

type AriaAttributeRequirement = "required" | "supported" | "prohibited";

interface RoleAttributeConfig {
	states?: Partial<Record<AriaState, AriaAttributeRequirement>>;
	properties?: Partial<Record<AriaProperty, AriaAttributeRequirement>>;
	requiredParent?: AriaRole[];
	requiredChildren?: AriaRole[];
	nameFrom?: ("author" | "contents")[];
	nameRequired?: boolean;
}

// Partial mapping - expand as needed
type AriaRoleAttributeMap = {
	[R in AriaRole]?: RoleAttributeConfig;
};

const roleAttributeMap: AriaRoleAttributeMap = {
	button: {
		states: {
			"aria-disabled": "supported",
			"aria-expanded": "supported",
			"aria-pressed": "supported"
		},
		properties: {
			"aria-haspopup": "supported"
		},
		nameFrom: ["author", "contents"],
		nameRequired: true
	},

	checkbox: {
		states: {
			"aria-checked": "required",
			"aria-disabled": "supported",
			"aria-invalid": "supported"
		},
		properties: {
			"aria-readonly": "supported",
			"aria-required": "supported"
		},
		nameFrom: ["author", "contents"],
		nameRequired: true
	},

	combobox: {
		states: {
			"aria-expanded": "required",
			"aria-disabled": "supported",
			"aria-invalid": "supported"
		},
		properties: {
			"aria-autocomplete": "supported",
			"aria-controls": "required",
			"aria-activedescendant": "supported"
		},
		nameFrom: ["author"],
		nameRequired: true
	},

	dialog: {
		properties: {
			"aria-label": "supported",
			"aria-labelledby": "supported",
			"aria-describedby": "supported",
			"aria-modal": "supported"
		},
		nameFrom: ["author"],
		nameRequired: true
	},

	grid: {
		states: {
			"aria-disabled": "supported"
		},
		properties: {
			"aria-activedescendant": "supported",
			"aria-colcount": "supported",
			"aria-multiselectable": "supported",
			"aria-readonly": "supported",
			"aria-rowcount": "supported"
		},
		requiredChildren: ["row", "rowgroup"],
		nameFrom: ["author"],
		nameRequired: true
	},

	listbox: {
		states: {
			"aria-disabled": "supported",
			"aria-expanded": "supported",
			"aria-invalid": "supported"
		},
		properties: {
			"aria-activedescendant": "supported",
			"aria-multiselectable": "supported",
			"aria-orientation": "supported",
			"aria-readonly": "supported",
			"aria-required": "supported"
		},
		requiredChildren: ["option"],
		nameFrom: ["author"],
		nameRequired: true
	},

	option: {
		states: {
			"aria-checked": "supported",
			"aria-disabled": "supported",
			"aria-selected": "supported"
		},
		properties: {
			"aria-posinset": "supported",
			"aria-setsize": "supported"
		},
		requiredParent: ["listbox", "group"],
		nameFrom: ["author", "contents"],
		nameRequired: true
	},

	tab: {
		states: {
			"aria-disabled": "supported",
			"aria-expanded": "supported",
			"aria-selected": "supported"
		},
		properties: {
			"aria-controls": "supported",
			"aria-haspopup": "supported",
			"aria-posinset": "supported",
			"aria-setsize": "supported"
		},
		requiredParent: ["tablist"],
		nameFrom: ["author", "contents"],
		nameRequired: true
	},

	tablist: {
		properties: {
			"aria-activedescendant": "supported",
			"aria-multiselectable": "supported",
			"aria-orientation": "supported"
		},
		requiredChildren: ["tab"],
		nameFrom: ["author"]
	},

	tabpanel: {
		properties: {
			"aria-labelledby": "supported"
		},
		nameFrom: ["author"],
		nameRequired: true
	},

	tree: {
		states: {
			"aria-disabled": "supported"
		},
		properties: {
			"aria-activedescendant": "supported",
			"aria-multiselectable": "supported",
			"aria-orientation": "supported",
			"aria-required": "supported"
		},
		requiredChildren: ["treeitem", "group"],
		nameFrom: ["author"],
		nameRequired: true
	},

	treeitem: {
		states: {
			"aria-checked": "supported",
			"aria-disabled": "supported",
			"aria-expanded": "supported",
			"aria-selected": "supported"
		},
		properties: {
			"aria-haspopup": "supported",
			"aria-level": "supported",
			"aria-posinset": "supported",
			"aria-setsize": "supported"
		},
		requiredParent: ["tree", "group"],
		nameFrom: ["author", "contents"],
		nameRequired: true
	},

	// Presentation/none - prohibits all aria
	presentation: {
		states: {},
		properties: {}
	},
	none: {
		states: {},
		properties: {}
	}
};

// ============================================================
// Type-safe Role Utilities
// ============================================================

export function isAbstractRole(role: AriaRole): role is AbstractRole {
	const abstractRoles: Set<string> = new Set(["command", "composite", "input", "landmark", "range", "roletype", "section", "sectionhead", "select", "structure", "widget", "window"]);
	return abstractRoles.has(role);
}

export function isLandmarkRole(role: AriaRole): role is LandmarkRole {
	const landmarks: Set<string> = new Set(["banner", "complementary", "contentinfo", "form", "main", "navigation", "region", "search"]);
	return landmarks.has(role);
}

export function getRoleConfig(role: AriaRole): RoleAttributeConfig | undefined {
	return roleAttributeMap[role];
}

export function getRequiredAttributes(role: AriaRole): {
	states: AriaState[];
	properties: AriaProperty[];
} {
	const config = roleAttributeMap[role];
	if (!config) return { states: [], properties: [] };

	const states = Object.entries(config.states ?? {})
		.filter(([, req]) => req === "required")
		.map(([state]) => state as AriaState);

	const properties = Object.entries(config.properties ?? {})
		.filter(([, req]) => req === "required")
		.map(([prop]) => prop as AriaProperty);

	return { states, properties };
}

// ============================================================
// Type-level role validation (WAI-ARIA 1.2 MUST requirements)
// ============================================================

/**
 * Required states and properties per role (WAI-ARIA 1.2, "Required States
 * and Properties"). Roles not listed require none.
 */
interface RoleRequiredAttributes {
	checkbox: "aria-checked";
	combobox: "aria-controls" | "aria-expanded";
	heading: "aria-level";
	menuitemcheckbox: "aria-checked";
	menuitemradio: "aria-checked";
	meter: "aria-valuenow";
	radio: "aria-checked";
	scrollbar: "aria-controls" | "aria-valuenow";
	slider: "aria-valuenow";
	switch: "aria-checked";
}

/**
 * Props HTML leaves optional, but without which the element can't be
 * accessible: a frame, an image button or an image-map link with no name, a
 * page with no language, sound that starts by itself.
 */
type NativeRequirements<K, P> =
	K extends "iframe"
		? "title" | "aria-label" | "aria-labelledby" extends Exclude<"title" | "aria-label" | "aria-labelledby", ProvidedAria<P> | keyof P>
			? { title: string | Signal<string> }
			: unknown
		: K extends "input"
		? P extends { type: "image" } ? ("alt" extends keyof P ? unknown : { alt: string | Signal<string> }) : unknown
		: K extends "area"
		? P extends { href: unknown } ? ("alt" extends keyof P ? unknown : { alt: string | Signal<string> }) : unknown
		: K extends "html"
		? "lang" extends keyof P ? unknown : { lang: string | Signal<string> }
		: K extends "audio" | "video"
		? P extends { autoplay: false } ? unknown : P extends { autoplay: unknown } ? { muted: true | Signal<boolean> } : unknown
		: unknown;

/** Elements whose native semantics already supply an attribute */
interface NativelySupplied {
	"aria-checked": "input";
	"aria-valuenow": "input" | "meter" | "progress";
	"aria-level": "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
	"aria-expanded": "select";
	"aria-controls": "select";
}

/**
 * Roles that require an accessible name which can only come from the author
 * (WAI-ARIA 1.2: "Accessible Name Required: True", name from author only).
 */
type AuthorNamedRole =
	| "alertdialog" | "dialog" | "combobox" | "grid" | "listbox" | "tree" | "treegrid"
	| "img" | "meter" | "progressbar" | "slider" | "spinbutton" | "textbox" | "searchbox";

/** Elements that get a name natively (`<label for>`, or `alt` on img) */
type NativelyNamed = "input" | "select" | "textarea" | "button" | "meter" | "output" | "progress" | "img";

/** The literal role in props, if any (signals and widened strings are unknowable) */
type RoleOf<P> = P extends { role: infer R extends string } ? (string extends R ? never : R) : never;

/** ARIA attributes present in props, normalized to kebab-case (`ariaLabelledBy` → `aria-labelledby`) */
type ProvidedAria<P> = {
	[C in keyof P]: C extends `aria-${string}`
		? C
		: C extends `aria${infer R}`
		? `aria-${Lowercase<R>}`
		: never;
}[keyof P];

type MissingRequired<K, R, Has> = R extends keyof RoleRequiredAttributes
	? {
		[N in RoleRequiredAttributes[R]]: N extends Has
			? never
			: N extends keyof NativelySupplied
			? K extends NativelySupplied[N] ? never : N
			: N;
	}[RoleRequiredAttributes[R]]
	: never;

type NeedsName<K, R, Has, P> = R extends AuthorNamedRole
	? K extends NativelyNamed
		? false
		: "aria-label" | "aria-labelledby" extends Exclude<"aria-label" | "aria-labelledby", Has>
		? "title" extends keyof P ? false : true
		: false
	: false;

/**
 * Required props for element K with props P: what the element itself needs to
 * be accessible, and the ARIA props of the literal role in P, as an object type
 * to intersect with the props parameter: a missing requirement surfaces as
 * "Property '"aria-checked"' is missing in type ...". Resolves to `unknown`
 * when nothing is missing.
 */
export type AriaRoleRequirements<K, P> = NativeRequirements<K, P> & ([RoleOf<P>] extends [never]
	? unknown
	: {
		[N in MissingRequired<K, RoleOf<P>, ProvidedAria<P>>]: AriaInput<AriaAttributeValue<N & AriaAttributeName>> | Signal<AriaInput<AriaAttributeValue<N & AriaAttributeName>>>;
	} & (true extends NeedsName<K, RoleOf<P>, ProvidedAria<P>, P> ? { "aria-label": string | Signal<string> } : unknown));
