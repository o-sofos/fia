/**
 * HTML Attributes - Modular Type Definitions
 * 
 * This file aggregates all HTML attribute type definitions from modular files.
 */

// =============================================================================
// RE-EXPORTS FROM MODULES
// =============================================================================

// Common attributes and enums
export type {
    MetadataAttributes,
    NoncedAttributes,
    RootAttributes,
    TypingAttributes,
    KeyboardAttributes,
    TextAttributes,
    GlobalAttributes,
    ContainerAttributes,
    ContentAttributes,
    DataAttributes,
    AriaAttributes
} from "./elements/common.ts";

export type {
    InputMode,
    AutoCapitalize,
    EnterKeyHint,
    FormMethod,
    FormEnctype,
    CrossOrigin,
    Decoding,
    Loading,
    FetchPriority,
    Preload,
    ReferrerPolicy,
    Target,
    Dir,
    Wrap,
    ThScope,
    Autocomplete,
    LinkAs,
    PreloadDestination,
    ModulePreloadDestination,
    HttpEquiv,
    LinkRel,
    AnchorRel,
    AnchorRelToken,
    FormRel,
    FormRelToken,
    ControlsList,
    Sandbox
} from "./elements/enums.ts";

// Form elements
export type {
    BaseInputAttrs,
    InputTextAttrs,
    InputPasswordAttrs,
    InputEmailAttrs,
    InputNumberAttrs,
    InputRangeAttrs,
    InputDateAttrs,
    InputCheckboxAttrs,
    InputRadioAttrs,
    InputFileAttrs,
    InputColorAttrs,
    InputHiddenAttrs,
    InputSubmitAttrs,
    InputButtonAttrs,
    InputImageAttrs,
    InputVariant,
    InputAttrs,
    TextAreaAttrs,
    SelectAttrs,
    OptionAttrs,
    OptgroupAttrs,
    ButtonCommand,
    BaseButtonAttrs,
    ButtonSubmitAttrs,
    ButtonRestAttrs,
    ButtonAttrs,
    BaseFormAttrs,
    FormPostAttrs,
    FormGetAttrs,
    FormAttrs,
    LabelAttrs,
    FieldsetAttrs,
    OutputAttrs
} from "./elements/form.ts";

// Media and embedded content
export type {
    AnchorAttrs,
    ImgAttrs,
    VideoAttrs,
    AudioAttrs,
    BaseSourceAttrs,
    SourceMediaAttrs,
    SourceImageAttrs,
    SourceAttrs,
    BaseTrackAttrs,
    TrackSubtitlesAttrs,
    TrackOtherAttrs,
    TrackAttrs,
    CanvasAttrs,
    IframeAttrs,
    EmbedAttrs,
    ObjectAttrs
} from "./elements/media-embedded.ts";

// The `media` attribute
export type { MediaQuery } from "../css/media-query.ts";

// Document metadata (<head>) elements
export type {
    BaseHrefAttrs,
    BaseTargetAttrs,
    BaseElemAttrs,
    LinkSizes,
    AlternateLinkType,
    BaseLinkAttrs,
    LinkPreloadAttrs,
    LinkPreloadImageHrefAttrs,
    LinkPreloadImageSrcsetAttrs,
    LinkPreloadFontAttrs,
    LinkPreloadFetchAttrs,
    LinkPreloadStyleAttrs,
    LinkPreloadScriptAttrs,
    LinkPreloadTrackAttrs,
    LinkPreloadOtherAttrs,
    LinkModulepreloadAttrs,
    LinkStylesheetAttrs,
    LinkAlternateStylesheetAttrs,
    LinkIconAttrs,
    LinkMaskIconAttrs,
    LinkOriginHintAttrs,
    LinkExpectAttrs,
    LinkAlternateAttrs,
    LinkOtherRel,
    LinkCanonicalAttrs,
    LinkHyperlinkAttrs,
    LinkPrerenderAttrs,
    LinkOtherAttrs,
    LinkAttrs,
    RobotsToken,
    RobotsContent,
    FormatDetectionToken,
    FormatDetectionContent,
    ViewportToken,
    ColorSchemeMetaContent,
    TwitterCardContent,
    RefreshContent,
    OgTypeContent,
    MetaNameContentMap,
    MetaHttpEquivContentMap,
    MetaPropertyContentMap,
    BaseMetaAttrs,
    MetaNameAttrs,
    MetaHttpEquivAttrs,
    MetaCharsetAttrs,
    MetaPropertyAttrs,
    MetaItemPropAttrs,
    MetaAttrs,
    JsonValue,
    ImportMap,
    SpeculationUrlPattern,
    SpeculationPredicate,
    SpeculationListRule,
    SpeculationDocumentRule,
    SpeculationRule,
    SpeculationRules,
    JsonLd,
    ScriptClassicAttrs,
    ScriptModuleAttrs,
    ScriptInlineClassicAttrs,
    ScriptInlineModuleAttrs,
    ScriptImportMapAttrs,
    ScriptSpeculationRulesAttrs,
    ScriptJsonLdAttrs,
    ScriptJsonDataAttrs,
    ScriptAttrs,
    StyleAttrs,
    TemplatePlainAttrs,
    TemplateShadowAttrs,
    TemplateAttrs,
} from "./elements/head.ts";

// Miscellaneous elements
export type {
    MapAttrs,
    BaseAreaAttrs,
    AreaDefaultAttrs,
    AreaGeometricAttrs,
    AreaAttrs,
    ProgressAttrs,
    MeterAttrs,
    TimeAttrs,
    DataElemAttrs,
    DialogAttrs,
    DetailsAttrs,
    TableCellAttrs,
    ThAttrs,
    ColAttrs,
    ColgroupAttrs,
    BlockquoteAttrs,
    QAttrs,
    BdoAttrs,
    TitleAttrs,
    HtmlAttrs,
    ModAttrs,
    OlAttrs,
    LiAttrs,
    SlotAttrs,
} from "./elements/misc.ts";

// Import for use in ElementPropsMap
import type { ContainerAttributes, ContentAttributes, DataAttributes, GlobalAttributes, MetadataAttributes, OnlyValid, TextAttributes } from "./elements/common.ts";
import type { ElementAria } from "../a11y/aria-types.ts";
import type { FlatAria, OfferedAria, RowsOf } from "./aria-props.ts";
import type { ReactiveCSSProperties } from "../css/css-types.ts";
import type { Bindable, NotASignal, Signal } from "../reactivity/reactivity.ts";
import type {
    AnchorAttrs,
    ImgAttrs,
    VideoAttrs,
    AudioAttrs,
    SourceAttrs,
    TrackAttrs,
    CanvasAttrs,
    IframeAttrs,
    EmbedAttrs,
    ObjectAttrs
} from "./elements/media-embedded.ts";
import type {

    InputAttrs,
    TextAreaAttrs,
    SelectAttrs,
    OptionAttrs,
    OptgroupAttrs,
    ButtonAttrs,
    FormAttrs,
    LabelAttrs,
    FieldsetAttrs,
    OutputAttrs
} from "./elements/form.ts";
import type {
    MapAttrs,
    AreaAttrs,
    BaseElemAttrs,
    ProgressAttrs,
    MeterAttrs,
    TimeAttrs,
    DataElemAttrs,
    DialogAttrs,
    DetailsAttrs,
    TableCellAttrs,
    ThAttrs,
    ColAttrs,
    ColgroupAttrs,
    BlockquoteAttrs,
    QAttrs,
    BdoAttrs,
    TitleAttrs,
    HtmlAttrs,
    ModAttrs,
    OlAttrs,
    LiAttrs,
    LinkAttrs,
    MetaAttrs,
    ScriptAttrs,
    StyleAttrs,
    SlotAttrs,
    TemplateAttrs
} from "./elements/misc.ts";

// =============================================================================
// ELEMENT PROPS MAP
// =============================================================================

/**
 * Maps element tag names to their specific attributes interface.
 */
export interface ElementPropsMap {
    a: AnchorAttrs;
    abbr: ContentAttributes;
    address: ContentAttributes;
    area: AreaAttrs;
    article: ContentAttributes;
    aside: ContentAttributes;
    audio: AudioAttrs;
    b: ContentAttributes;
    base: BaseElemAttrs;
    bdi: ContentAttributes;
    bdo: BdoAttrs;
    blockquote: BlockquoteAttrs;
    body: ContentAttributes;
    br: GlobalAttributes;
    button: ButtonAttrs;
    canvas: CanvasAttrs;
    caption: ContentAttributes;
    cite: ContentAttributes;
    code: ContentAttributes;
    col: ColAttrs;
    colgroup: ColgroupAttrs;
    data: DataElemAttrs;
    datalist: ContentAttributes;
    dd: ContentAttributes;
    del: ModAttrs;
    details: DetailsAttrs;
    dfn: ContentAttributes;
    dialog: DialogAttrs;
    div: ContentAttributes;
    dl: ContainerAttributes;
    dt: ContentAttributes;
    em: ContentAttributes;
    embed: EmbedAttrs;
    fieldset: FieldsetAttrs;
    figcaption: ContentAttributes;
    figure: ContentAttributes;
    footer: ContentAttributes;
    form: FormAttrs;
    h1: ContentAttributes;
    h2: ContentAttributes;
    h3: ContentAttributes;
    h4: ContentAttributes;
    h5: ContentAttributes;
    h6: ContentAttributes;
    head: MetadataAttributes;
    header: ContentAttributes;
    hgroup: ContainerAttributes;
    hr: GlobalAttributes;
    html: HtmlAttrs;
    i: ContentAttributes;
    iframe: IframeAttrs;
    img: ImgAttrs;
    input: InputAttrs;
    ins: ModAttrs;
    kbd: ContentAttributes;
    label: LabelAttrs;
    legend: ContentAttributes;
    li: LiAttrs;
    link: LinkAttrs;
    main: ContentAttributes;
    map: MapAttrs;
    mark: ContentAttributes;
    menu: ContainerAttributes;
    meta: MetaAttrs;
    meter: MeterAttrs;
    nav: ContentAttributes;
    noscript: MetadataAttributes & TextAttributes;
    object: ObjectAttrs;
    ol: OlAttrs;
    optgroup: OptgroupAttrs;
    option: OptionAttrs;
    output: OutputAttrs;
    p: ContentAttributes;
    picture: GlobalAttributes;
    pre: ContentAttributes;
    progress: ProgressAttrs;
    q: QAttrs;
    rp: ContentAttributes;
    rt: ContentAttributes;
    ruby: ContentAttributes;
    s: ContentAttributes;
    samp: ContentAttributes;
    script: ScriptAttrs;
    search: ContentAttributes;
    section: ContentAttributes;
    select: SelectAttrs;
    slot: SlotAttrs;
    small: ContentAttributes;
    source: SourceAttrs;
    span: ContentAttributes;
    strong: ContentAttributes;
    style: StyleAttrs;
    sub: ContentAttributes;
    summary: ContentAttributes;
    sup: ContentAttributes;
    table: ContainerAttributes;
    tbody: ContainerAttributes;
    td: TableCellAttrs;
    template: TemplateAttrs;
    textarea: TextAreaAttrs;
    tfoot: ContainerAttributes;
    th: ThAttrs;
    thead: ContainerAttributes;
    time: TimeAttrs;
    title: TitleAttrs;
    tr: ContainerAttributes;
    track: TrackAttrs;
    u: ContentAttributes;
    ul: ContainerAttributes;
    var: ContentAttributes;
    video: VideoAttrs;
    wbr: GlobalAttributes;
}

// =============================================================================
// PRECISE EVENT HANDLER TYPES
// =============================================================================

/**
 * Event type with properly typed currentTarget.
 * This ensures event handlers know exactly which element type they're on.
 *
 * @example
 * button({
 *   onclick: (e) => {
 *     e.currentTarget.disabled = true;  // Works! currentTarget is HTMLButtonElement
 *   }
 * });
 */
/**
 * Elements whose event `target` is provably the element itself because they
 * cannot contain child elements. Detected structurally (not via
 * `extends HTMLInputElement`) so prop-narrowed SmartElements still match.
 */
type NarrowableTarget =
    | { defaultValue: string; select(): void } // input, textarea
    | { complete: boolean; naturalWidth: number }; // img

/**
 * The event an element's `on*` handler receives: the DOM event `Ev` with
 * `currentTarget` typed as the element `E` itself, so handlers read
 * `e.currentTarget.value` without a cast.
 */
export type TypedEvent<E, Ev extends Event = Event> = Ev & {
    readonly currentTarget: E;
    /**
     * On childless elements (input, textarea, img) `target` is the element
     * itself — `e.target.value` is sound. Everywhere else the target may be
     * any descendant, so it is `Element`; narrow with `instanceof`.
     */
    readonly target: E extends NarrowableTarget ? EventTarget & E : Element;
};

/**
 * A handler of the event `Ev` on the element `E`. A signal isn't one, though it
 * can be called: a click would write the event into it.
 */
export type Handler<E, Ev extends Event = Event> = ((event: TypedEvent<E, Ev>) => void) & NotASignal<"A signal can't be a handler. Pass a function: () => (signal.value = …)">;

/**
 * Precise event handler types with exact event types AND element-typed currentTarget.
 *
 * Benefits:
 * - onClick receives MouseEvent with clientX, clientY, etc.
 * - onKeydown receives KeyboardEvent with key, code, etc.
 * - onInput receives InputEvent with data, inputType, etc.
 * - e.currentTarget is typed to the specific element (no casting needed!)
 */
export type PreciseEventHandlers<E extends Element> = {
    // Mouse events (click/auxclick/contextmenu are PointerEvents per spec)
    onclick?: Handler<E, PointerEvent>;
    onauxclick?: Handler<E, PointerEvent>;
    oncontextmenu?: Handler<E, PointerEvent>;
    ondblclick?: Handler<E, MouseEvent>;
    onmousedown?: Handler<E, MouseEvent>;
    onmouseenter?: Handler<E, MouseEvent>;
    onmouseleave?: Handler<E, MouseEvent>;
    onmousemove?: Handler<E, MouseEvent>;
    onmouseout?: Handler<E, MouseEvent>;
    onmouseover?: Handler<E, MouseEvent>;
    onmouseup?: Handler<E, MouseEvent>;

    // Keyboard events
    onkeydown?: Handler<E, KeyboardEvent>;
    onkeypress?: Handler<E, KeyboardEvent>;
    onkeyup?: Handler<E, KeyboardEvent>;

    // Focus events
    onblur?: Handler<E, FocusEvent>;
    onfocus?: Handler<E, FocusEvent>;
    onfocusin?: Handler<E, FocusEvent>;
    onfocusout?: Handler<E, FocusEvent>;

    // Form events
    onbeforeinput?: Handler<E, InputEvent>;
    onchange?: Handler<E, Event>;
    onformdata?: Handler<E, FormDataEvent>;
    oninput?: Handler<E, InputEvent>;
    oninvalid?: Handler<E, Event>;
    onreset?: Handler<E, Event>;
    onsubmit?: Handler<E, SubmitEvent>;

    // Drag events
    ondrag?: Handler<E, DragEvent>;
    ondragend?: Handler<E, DragEvent>;
    ondragenter?: Handler<E, DragEvent>;
    ondragleave?: Handler<E, DragEvent>;
    ondragover?: Handler<E, DragEvent>;
    ondragstart?: Handler<E, DragEvent>;
    ondrop?: Handler<E, DragEvent>;

    // Touch events
    ontouchcancel?: Handler<E, TouchEvent>;
    ontouchend?: Handler<E, TouchEvent>;
    ontouchmove?: Handler<E, TouchEvent>;
    ontouchstart?: Handler<E, TouchEvent>;

    // Pointer events
    ongotpointercapture?: Handler<E, PointerEvent>;
    onlostpointercapture?: Handler<E, PointerEvent>;
    onpointercancel?: Handler<E, PointerEvent>;
    onpointerdown?: Handler<E, PointerEvent>;
    onpointerenter?: Handler<E, PointerEvent>;
    onpointerleave?: Handler<E, PointerEvent>;
    onpointermove?: Handler<E, PointerEvent>;
    onpointerout?: Handler<E, PointerEvent>;
    onpointerover?: Handler<E, PointerEvent>;
    onpointerup?: Handler<E, PointerEvent>;
    /** High-frequency pointer moves (secure contexts) */
    onpointerrawupdate?: Handler<E, PointerEvent>;

    // Wheel events
    onwheel?: Handler<E, WheelEvent>;

    // Clipboard events
    oncopy?: Handler<E, ClipboardEvent>;
    oncut?: Handler<E, ClipboardEvent>;
    onpaste?: Handler<E, ClipboardEvent>;

    // Animation events
    onanimationcancel?: Handler<E, AnimationEvent>;
    onanimationend?: Handler<E, AnimationEvent>;
    onanimationiteration?: Handler<E, AnimationEvent>;
    onanimationstart?: Handler<E, AnimationEvent>;

    // Transition events
    ontransitioncancel?: Handler<E, TransitionEvent>;
    ontransitionend?: Handler<E, TransitionEvent>;
    ontransitionrun?: Handler<E, TransitionEvent>;
    ontransitionstart?: Handler<E, TransitionEvent>;

    // Selection events
    onselect?: Handler<E, Event>;
    onselectionchange?: Handler<E, Event>;
    onselectstart?: Handler<E, Event>;

    // Composition events (IME)
    oncompositionend?: Handler<E, CompositionEvent>;
    oncompositionstart?: Handler<E, CompositionEvent>;
    oncompositionupdate?: Handler<E, CompositionEvent>;

    // Media events
    onabort?: Handler<E, Event>;
    oncanplay?: Handler<E, Event>;
    oncanplaythrough?: Handler<E, Event>;
    ondurationchange?: Handler<E, Event>;
    onemptied?: Handler<E, Event>;
    onended?: Handler<E, Event>;
    /** Elements fire a plain Event on load failure (ErrorEvent is only for script errors on window/workers) */
    onerror?: Handler<E, Event>;
    onloadeddata?: Handler<E, Event>;
    onloadedmetadata?: Handler<E, Event>;
    onloadstart?: Handler<E, Event>;
    onpause?: Handler<E, Event>;
    onplay?: Handler<E, Event>;
    onplaying?: Handler<E, Event>;
    onprogress?: Handler<E, ProgressEvent>;
    onratechange?: Handler<E, Event>;
    onseeked?: Handler<E, Event>;
    onseeking?: Handler<E, Event>;
    onstalled?: Handler<E, Event>;
    onsuspend?: Handler<E, Event>;
    ontimeupdate?: Handler<E, Event>;
    onvolumechange?: Handler<E, Event>;
    onwaiting?: Handler<E, Event>;
    oncuechange?: Handler<E, Event>;

    // Loading events
    onload?: Handler<E, Event>;

    // Scroll events
    onscroll?: Handler<E, Event>;
    onscrollend?: Handler<E, Event>;

    // Resize events
    onresize?: Handler<E, UIEvent>;

    // Toggle events (details, popover)
    onbeforetoggle?: Handler<E, ToggleEvent>;
    ontoggle?: Handler<E, ToggleEvent>;

    // Invoker commands (<button commandfor command>)
    oncommand?: Handler<E, CommandEvent>;

    // Fullscreen
    onfullscreenchange?: Handler<E, Event>;
    onfullscreenerror?: Handler<E, Event>;

    // Dialog events
    oncancel?: Handler<E, Event>;
    onclose?: Handler<E, Event>;

    // Canvas context events
    oncontextlost?: Handler<E, Event>;
    oncontextrestored?: Handler<E, Event>;

    // Misc
    onbeforematch?: Handler<E, Event>;
    onslotchange?: Handler<E, Event>;
    onsecuritypolicyviolation?: Handler<E, SecurityPolicyViolationEvent>;
};

// =============================================================================
// WHICH EVENTS REACH WHICH ELEMENT
// =============================================================================

/** Only `<audio>` and `<video>` fire these, and they don't bubble. */
type MediaEvents =
    | "onabort" | "oncanplay" | "oncanplaythrough" | "ondurationchange" | "onemptied" | "onended"
    | "onloadeddata" | "onloadedmetadata" | "onloadstart" | "onpause" | "onplay" | "onplaying" | "onprogress"
    | "onratechange" | "onseeked" | "onseeking" | "onstalled" | "onsuspend" | "ontimeupdate" | "onvolumechange" | "onwaiting";
/** From a form control or editable text, bubbling to the elements around it. */
type FieldEvents =
    | "onbeforeinput" | "oncancel" | "onchange" | "oninput" | "onselect" | "onselectionchange"
    | "oncompositionstart" | "oncompositionupdate" | "oncompositionend";
/** From a form, bubbling to the elements around it. */
type FormEvents = "onsubmit" | "onreset" | "onformdata";
/** Events only some elements fire. */
type OwnEvents = MediaEvents | FieldEvents | FormEvents | "onload" | "onerror" | "oninvalid" | "onclose" | "oncuechange" | "oncontextlost" | "oncontextrestored" | "onresize" | "onslotchange";
/** What every element the page shows can hear: pointer, keyboard, focus, drag, clipboard, animation, scroll, popover. */
type ShownEvents = Exclude<keyof PreciseEventHandlers<Element>, OwnEvents>;

/** Tags the page never shows. The ones that load something say when it's done. */
interface HiddenTagEvents {
    base: never; head: never; meta: never; noscript: never; template: never; title: never;
    link: "onload" | "onerror";
    script: "onload" | "onerror";
    style: "onload" | "onerror";
    source: "onerror";
    track: "onload" | "onerror" | "oncuechange";
}

/** What an element fires itself, besides {@link ShownEvents}. */
interface OwnTagEvents {
    audio: MediaEvents | "onerror";
    video: MediaEvents | "onerror" | "onresize";
    img: "onload" | "onerror";
    iframe: "onload";
    embed: "onload";
    object: "onload" | "onerror";
    canvas: "oncontextlost" | "oncontextrestored";
    input: FieldEvents | "oninvalid" | "onload" | "onerror";
    textarea: Exclude<FieldEvents, "oncancel"> | "oninvalid";
    select: "oninput" | "onchange" | "oninvalid";
    button: "oninvalid";
    dialog: "onclose";
}

/** Elements with nothing in them that could hold a form control: none of its events reach them. */
type WithoutFields =
    | keyof HiddenTagEvents
    | "area" | "audio" | "br" | "button" | "canvas" | "col" | "colgroup" | "datalist" | "embed" | "hr" | "iframe" | "img"
    | "input" | "meter" | "optgroup" | "option" | "picture" | "progress" | "rp" | "select" | "textarea" | "video" | "wbr";
/** Elements that may contain only text and inline elements, so never a form. */
type WithoutForms =
    | WithoutFields
    | "abbr" | "b" | "bdi" | "bdo" | "cite" | "code" | "data" | "dfn" | "em" | "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "hgroup"
    | "i" | "kbd" | "label" | "legend" | "mark" | "output" | "p" | "pre" | "q" | "rt" | "ruby" | "s" | "samp" | "small" | "span"
    | "strong" | "sub" | "summary" | "sup" | "time" | "u" | "var";

type EventsOf<K> = K extends keyof HiddenTagEvents
    ? HiddenTagEvents[K]
    :
        | ShownEvents
        | (K extends keyof OwnTagEvents ? OwnTagEvents[K] : never)
        | (K extends WithoutFields ? never : FieldEvents)
        | (K extends WithoutForms ? never : FormEvents | "onslotchange");

/** Events that start on the SVG element, reach it from inside a `<foreignObject>`, or tell that it loaded. */
export type SVGEvents = ShownEvents | FieldEvents | FormEvents | "onload" | "onerror";

/** The handlers of the events that can reach an element. */
export type EventHandlers<K extends keyof HTMLElementTagNameMap> = Pick<PreciseEventHandlers<HTMLElementTagNameMap[K]>, EventsOf<K>>;

// =============================================================================
// ELEMENT PROPS
// =============================================================================

export type OwnAttributes<K> = K extends keyof ElementPropsMap ? ElementPropsMap[K] : ContentAttributes;

/**
 * The props an element function takes: the element's own attributes, `data-*`,
 * the roles it may have, the ARIA props it takes with one of them, and the
 * handlers of the events that can reach it.
 *
 * Use it to type a component that passes props on:
 *
 * @example
 * ```ts
 * type CardProps = ElementProps<"section"> & { heading: string };
 * const Card = ({ heading, ...props }: CardProps) => section(props, () => h2(heading));
 * ```
 */
export type ElementProps<K extends keyof HTMLElementTagNameMap> =
    & OwnAttributes<K>
    & EventHandlers<K>
    & DataAttributes
    & FlatAria<RowsOf<K>>;

/** `style` as written: a wider type here would lose the literals that are checked. */
type LiteralStyle<T> = T extends { style?: unknown }
    ? Omit<T, "style"> & { style?: string | ReactiveCSSProperties | Signal<string | null | undefined> }
    : T;

/** The props that decide which variant of an element it is. */
export interface Discriminants {
    area: "shape";
    button: "type";
    form: "method";
    input: "type";
    link: "rel" | "as";
    meta: "name" | "httpEquiv" | "charset" | "property" | "itemProp";
    script: "type" | "src";
    source: "src" | "srcset";
    template: "shadowRootMode";
    track: "kind";
}

type Plain<V> = V extends Signal<infer U> ? U : V;
type IsNever<V> = [Exclude<V, undefined>] extends [never] ? true : false;

declare const OFFERED: unique symbol;
/**
 * Marks what an editor offers (the constraint of P), which no props written by
 * anyone have: while P is still its constraint there is nothing to check.
 */
interface Mark { [OFFERED]?: true }

/**
 * Whether P is still what an editor offers. Not `keyof P`: over a union with
 * index signatures that is every combination of its members' keys.
 * @internal
 */
export type IsOffered<P> = [P] extends [{ [OFFERED]?: infer M }] ? (unknown extends M ? false : true) : false;

/** The props every variant takes, without the ones that pick it. */
type Common<Variants, D extends PropertyKey> = Pick<OnlyValid<Variants>, Exclude<keyof OnlyValid<Variants>, D>>;

/** A variant's own props: all optional, since what is missing is `VariantCheck`'s to say. */
type OwnProps<T, NotOwn> = { [X in keyof T as X extends NotOwn ? never : IsNever<T[X]> extends true ? never : X]?: T[X] };

/**
 * The same, as index signatures that match one name each. Inside `media: "…"`
 * an editor finds the values through them; in a list of names it doesn't show
 * them, which it would for any other property of the constraint. (A name that
 * starts and ends with another, as "minmin" does with "min", would match both.)
 *
 * Every variant gets a signature for the own props of all (Names): with a
 * different set in each, `keyof` over the variants is every combination.
 */
type OwnValues<T, Names> = { [X in Names as X extends string ? Exactly<X> : never]: X extends keyof T ? (IsNever<T[X]> extends true ? unknown : T[X]) : unknown };
/** The own props of any variant that have values to suggest: not those that take any text, number or boolean. */
type OwnNames<Variants, NotOwn> = Variants extends unknown
    ? { [X in Exclude<keyof Variants, NotOwn>]-?: true extends IsLiteral<Plain<Variants[X]>> ? X : never }[Exclude<keyof Variants, NotOwn>]
    : never;
type IsLiteral<V> = V extends string ? (string extends V ? false : true) : false;
type Exactly<Name extends string> = `${Name}${string}` & `${string}${Name}`;

/** What tells a variant apart, as literal types: an editor follows those, and not a union with a Signal in it. */
type Told<T, D> =
    & { [X in keyof T as X extends D ? IsNever<T[X]> extends true ? never : X : never]: string extends Plain<T[X]> ? Exclude<T[X], undefined> : Exclude<Plain<T[X]>, null | undefined> }
    & { [X in keyof T as X extends D ? IsNever<T[X]> extends true ? X : never : never]?: undefined };

/**
 * A discriminant that is a signal, or props passed on, where it may be one: the
 * variant is only known from its type, which `VariantCheck` reads.
 */
type AnyVariant<Variants, D extends PropertyKey> = { [X in D]?: Signal<unknown> | ValueOf<Variants, X> };
type ValueOf<T, K> = T extends unknown ? (K extends keyof T ? Exclude<Plain<T[K]>, null | undefined> : never) : never;

/**
 * What an editor offers for an element whose props depend on some of them (D):
 * one member per variant, told apart by D, and one for when D isn't written (an
 * input is a text input). This is where the names come from before anything is
 * written, and the values always: inside `role: "…"` an editor looks at nothing
 * else, so what `UnlockedAria` and `VariantCheck` add comes too late for it.
 */
export type ByVariant<Variants, D extends PropertyKey> =
    & Mark
    & Common<Variants, D>
    & (EachVariant<Variants, D, D | keyof OnlyValid<Variants>> | AnyVariant<Variants, D>);
type EachVariant<T, D extends PropertyKey, NotOwn, Names = OwnNames<T, NotOwn>> = T extends unknown ? (Told<T, D> & OwnValues<T, Names>) | Default<T, D, NotOwn> : never;
type Default<T, D extends PropertyKey, NotOwn> = {} extends Pick<T, D & keyof T> ? { [X in D]?: undefined } & OwnProps<T, NotOwn> : never;

/** An input has one more thing that depends on `type`: its roles. */
type InputOffered<T = OwnAttributes<"input">, NotOwn = "type" | keyof OnlyValid<OwnAttributes<"input">>, Names = OwnNames<T, NotOwn>> =
    & Common<OwnAttributes<"input">, "type">
    & (
        | (T extends unknown ? OfferedInput<T, Exclude<Plain<T["type" & keyof T]>, null | undefined>, Names> : never)
        | (T extends unknown ? Default<T, "type", NotOwn> & OfferedAria<"input[text]" | "input[list]"> : never)
        | { type: Signal<unknown>; role?: RoleIn<Extract<keyof ElementAria, `input[${string}`>> }
    );
type OfferedInput<T, Type, Names> = Type extends string ? { type: Type; role?: RoleIn<`input[${Type}]` & keyof ElementAria> } & OwnValues<T, Names> : never;
type RoleIn<R extends keyof ElementAria> = Bindable<ElementAria[R]["roles"]>;

/** The elements whose offered props depend on another prop: a link's on `href`, the rest on their {@link Discriminants}. */
interface VariantsOffered {
    a: AnchorAttrs & (({ href: Bindable<string> } & OfferedAria<"a[href]">) | ({ href?: undefined } & OfferedAria<"a">));
    area: OfferedByVariant<"area">;
    button: OfferedByVariant<"button">;
    form: OfferedByVariant<"form">;
    input: InputOffered;
    link: OfferedByVariant<"link">;
    meta: OfferedByVariant<"meta">;
    script: OfferedByVariant<"script">;
    source: OfferedByVariant<"source">;
    template: OfferedByVariant<"template">;
    track: OfferedByVariant<"track">;
}
type OfferedByVariant<K extends keyof Discriminants> = ByVariant<OwnAttributes<K>, Discriminants[K]>;

/**
 * Looked up in a table, not worked out by a condition per tag: with those, the
 * compiler went through the variants of all these elements again for every tag
 * an app uses, `div` included, which was most of the time it took.
 */
type OwnOffered<K> = K extends keyof VariantsOffered ? VariantsOffered[K] : OwnAttributes<K>;

/**
 * What an editor offers for an element before anything is written, and what a
 * literal is inferred from. What is written unlocks the rest: `maxLength` on a
 * text input, `aria-selected` next to `role: "tab"`.
 * @internal
 */
export type OfferedProps<K extends keyof HTMLElementTagNameMap> =
    & Mark
    & LiteralStyle<OwnOffered<K>>
    & (K extends "a" | "input" ? unknown : OfferedAria<K & keyof ElementAria>)
    & EventHandlers<K>
    & DataAttributes;

/** The props of `a(href, text, props)`: a link's, without the `href` it already has. @internal */
export type LinkProps = Mark & LiteralStyle<Omit<AnchorAttrs, "href">> & OfferedAria<"a[href]"> & EventHandlers<"a"> & DataAttributes;

/** The props of `img(src, alt, props)`. @internal */
export type ImageProps = Mark & LiteralStyle<Omit<ImgAttrs, "src" | "alt">> & OfferedAria<"img"> & EventHandlers<"img"> & DataAttributes;

/** Props of an element in `<head>` whose variants its own factory declares: as offered, or with every variant's keys. @internal */
export type HeadProps<K extends keyof HTMLElementTagNameMap, Attrs> = Attrs & EventHandlers<K> & DataAttributes;
