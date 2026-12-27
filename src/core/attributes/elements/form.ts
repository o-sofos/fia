import type { Bindable } from "../../reactivity/reactivity.ts";
import type { ContentAttributes, GlobalAttributes, KeyboardAttributes, MetadataAttributes, StrictUnion, TextAttributes } from "./common.ts";
import type {
    Autocomplete,
    FormMethod,
    FormEnctype,
    Target,
    Wrap,
    FormRel
} from "./enums.ts";

// =============================================================================
// FORM ELEMENTS - All form-related attributes
// =============================================================================

/**
 * What the form gets from a control, whatever its type.
 */
interface FormInputAttrs {
    /** Name of the form control. Submitted with the form. */
    name?: Bindable<string>;
    /** The control is unavailable for interaction. */
    disabled?: Bindable<boolean>;
    /** ID of the form the element belongs to. */
    form?: Bindable<string>;
}

/**
 * Attributes shared by every input the page shows. Which others an input takes
 * depends on its `type`: https://html.spec.whatwg.org/multipage/input.html
 */
export interface BaseInputAttrs extends GlobalAttributes, FormInputAttrs {
    /** Automatically focus the element when the page loads. */
    autofocus?: Bindable<boolean>;
}

/**
 * Attributes shared by the inputs people type text into.
 */
interface BaseTextInputAttrs extends BaseInputAttrs, KeyboardAttributes {
    /** Initial value of the control. */
    defaultValue?: Bindable<string>;
    /** Hint for form autofill feature. */
    autocomplete?: Bindable<Autocomplete>;
    /** Text that appears in the form control when it has no value set. */
    placeholder?: Bindable<string>;
    /** The user cannot edit the value. */
    readOnly?: Bindable<boolean>;
    /** The value is required for form submission. */
    required?: Bindable<boolean>;
    /** Minimum length of value. */
    minLength?: Bindable<number>;
    /** Maximum length of value. */
    maxLength?: Bindable<number>;
    /** Regex pattern the value must match. */
    pattern?: Bindable<string>;
    /** Size of the control. */
    size?: Bindable<number>;
    /** Directionality of the element's text. */
    dirname?: Bindable<string>;
}

// Text-like inputs
/**
 * Attributes for text-based inputs (text, search, tel, url).
 */
export interface InputTextAttrs extends BaseTextInputAttrs {
    /** Type of the input control. Defaults to "text". */
    type?: Bindable<"text" | "search" | "tel" | "url">;
    /** Current value of the control. */
    value?: Bindable<string | number>;
    /** ID of a `<datalist>` element. */
    list?: Bindable<string>;
}

/**
 * Attributes for password inputs: they take no `list` of suggestions.
 */
export interface InputPasswordAttrs extends BaseTextInputAttrs {
    /** Type of the input control. */
    type: Bindable<"password">;
    /** Current value of the control. */
    value?: Bindable<string | number>;
}

/**
 * Attributes for email inputs.
 */
export interface InputEmailAttrs extends BaseTextInputAttrs {
    /** Type of the input control. */
    type: Bindable<"email">;
    /** Current value of the control. */
    value?: Bindable<string>;
    /** ID of a `<datalist>` element. */
    list?: Bindable<string>;
    /** Whether to allow multiple values. */
    multiple?: Bindable<boolean>;
}

// Numeric
/**
 * Attributes for numeric inputs.
 */
export interface InputNumberAttrs extends BaseInputAttrs, KeyboardAttributes {
    /** Type of the input control. */
    type: Bindable<"number">;
    /** Current value of the control. */
    value?: Bindable<number | string>;
    /** Initial value of the control. */
    defaultValue?: Bindable<number | string>;
    /** Hint for form autofill feature. */
    autocomplete?: Bindable<Autocomplete>;
    /** ID of a `<datalist>` element. */
    list?: Bindable<string>;
    /** Text that appears in the form control when it has no value set. */
    placeholder?: Bindable<string>;
    /** The user cannot edit the value. */
    readOnly?: Bindable<boolean>;
    /** The value is required for form submission. */
    required?: Bindable<boolean>;
    /** Minimum value. */
    min?: Bindable<string | number>;
    /** Maximum value. */
    max?: Bindable<string | number>;
    /** How far apart the allowed values are; `"any"` allows all. */
    step?: Bindable<string | number>;
}

/**
 * Attributes for range inputs (sliders).
 */
export interface InputRangeAttrs extends BaseInputAttrs {
    /** Type of the input control. */
    type: Bindable<"range">;
    /** Current value of the control. */
    value?: Bindable<number | string>;
    /** Initial value of the control. */
    defaultValue?: Bindable<number | string>;
    /** Hint for form autofill feature. */
    autocomplete?: Bindable<Autocomplete>;
    /** ID of a `<datalist>` element. */
    list?: Bindable<string>;
    /** Minimum value. */
    min?: Bindable<string | number>;
    /** Maximum value. */
    max?: Bindable<string | number>;
    /** How far apart the allowed values are; `"any"` allows all. */
    step?: Bindable<string | number>;
}

// Time/Date
/**
 * Attributes for date and time inputs.
 */
export interface InputDateAttrs extends BaseInputAttrs {
    /** Type of the input control. */
    type: Bindable<"date" | "datetime-local" | "month" | "time" | "week">;
    /** Current value of the control. */
    value?: Bindable<string>;
    /** Initial value of the control. */
    defaultValue?: Bindable<string>;
    /** Hint for form autofill feature. */
    autocomplete?: Bindable<Autocomplete>;
    /** ID of a `<datalist>` element. */
    list?: Bindable<string>;
    /** The user cannot edit the value. */
    readOnly?: Bindable<boolean>;
    /** The value is required for form submission. */
    required?: Bindable<boolean>;
    /** Minimum value. */
    min?: Bindable<string>;
    /** Maximum value. */
    max?: Bindable<string>;
    /** How far apart the allowed values are; `"any"` allows all. */
    step?: Bindable<string | number>;
}

// Boolean
/**
 * Attributes for checkbox inputs.
 */
export interface InputCheckboxAttrs extends BaseInputAttrs {
    /** Type of the input control. */
    type: Bindable<"checkbox">;
    /** Whether the control is checked. */
    checked?: Bindable<boolean>;
    /** The initial checked state. */
    defaultChecked?: Bindable<boolean>;
    /** Visual indeterminate state. */
    indeterminate?: Bindable<boolean>;
    /** The value is required (must be checked). */
    required?: Bindable<boolean>;
    /** Value submitted when checked. */
    value?: Bindable<string>;
}

/**
 * Attributes for radio inputs.
 */
export interface InputRadioAttrs extends BaseInputAttrs {
    /** Type of the input control. */
    type: Bindable<"radio">;
    /** Whether the control is checked. */
    checked?: Bindable<boolean>;
    /** The initial checked state. */
    defaultChecked?: Bindable<boolean>;
    /** The value is required (must be checked). */
    required?: Bindable<boolean>;
    /** Value submitted when checked. */
    value?: Bindable<string>;
}

// File
/**
 * Attributes for file inputs.
 */
export interface InputFileAttrs extends BaseInputAttrs {
    /** Type of the input control. */
    type: Bindable<"file">;
    /** File types accepted by the file upload. */
    accept?: Bindable<string>;
    /** Whether to allow multiple files. */
    multiple?: Bindable<boolean>;
    /** The value is required. */
    required?: Bindable<boolean>;
    /** Media capture source. */
    capture?: Bindable<"user" | "environment" | boolean>;
    /** File input value is uncontrolled/read-only via value prop. */
    value?: never;
}

// Color
/**
 * Attributes for color input.
 */
export interface InputColorAttrs extends BaseInputAttrs {
    /** Type of the input control. */
    type: Bindable<"color">;
    /** Current value of the control (hex color). */
    value?: Bindable<string>;
    /** Initial value of the control. */
    defaultValue?: Bindable<string>;
    /** Hint for form autofill feature. */
    autocomplete?: Bindable<Autocomplete>;
    /** ID of a `<datalist>` element. */
    list?: Bindable<string>;
    /** Whether people can choose how transparent the color is. */
    alpha?: Bindable<boolean>;
    /** The color space of the value. */
    colorspace?: Bindable<"limited-srgb" | "display-p3">;
}

// Hidden
/**
 * Attributes for hidden input: the page never shows it, so it takes only what the form needs.
 */
export interface InputHiddenAttrs extends MetadataAttributes, FormInputAttrs {
    /** Type of the input control. */
    type: Bindable<"hidden">;
    /** Current value of the control. */
    value?: Bindable<string | number>;
    /** Hint for form autofill feature. */
    autocomplete?: Bindable<Autocomplete>;
    /** Directionality of the element's text. */
    dirname?: Bindable<string>;
}

// Buttons
/**
 * Attributes for the inputs that submit their form.
 */
export interface InputSubmitAttrs extends BaseInputAttrs {
    /** Type of the input control. */
    type: Bindable<"submit">;
    /** Button label. */
    value?: Bindable<string>;
    /** URL for form submission. */
    formAction?: Bindable<string>;
    /** HTTP method for form submission. */
    formMethod?: Bindable<FormMethod>;
    /** Encoding type for form submission. */
    formEnctype?: Bindable<FormEnctype>;
    /** Bypasses form validation. */
    formNoValidate?: Bindable<boolean>;
    /** Browsing context for form submission. */
    formTarget?: Bindable<Target>;
    /** ID of the element to control via popover API. */
    popoverTarget?: Bindable<string>;
    /** Action to perform on the popover target. */
    popoverTargetAction?: Bindable<"toggle" | "show" | "hide">;
    /** Directionality of the element's text. */
    dirname?: Bindable<string>;
}

/**
 * Attributes for the input buttons that don't submit (reset, button).
 */
export interface InputButtonAttrs extends BaseInputAttrs {
    /** Type of the input control. */
    type: Bindable<"reset" | "button">;
    /** Button label. */
    value?: Bindable<string>;
    /** ID of the element to control via popover API. */
    popoverTarget?: Bindable<string>;
    /** Action to perform on the popover target. */
    popoverTargetAction?: Bindable<"toggle" | "show" | "hide">;
}

/**
 * Attributes for image inputs.
 */
export interface InputImageAttrs extends BaseInputAttrs {
    /** Type of the input control. */
    type: Bindable<"image">;
    /** Source URL of the image. */
    src?: Bindable<string>;
    /** Alternate text for the image. */
    alt?: Bindable<string>;
    /** Width of the image. */
    width?: Bindable<number>;
    /** Height of the image. */
    height?: Bindable<number>;
    /** URL for form submission. */
    formAction?: Bindable<string>;
    /** HTTP method for form submission. */
    formMethod?: Bindable<FormMethod>;
    /** Encoding type for form submission. */
    formEnctype?: Bindable<FormEnctype>;
    /** Bypasses form validation. */
    formNoValidate?: Bindable<boolean>;
    /** Browsing context for form submission. */
    formTarget?: Bindable<Target>;
    /** ID of the element to control via popover API. */
    popoverTarget?: Bindable<string>;
    /** Action to perform on the popover target. */
    popoverTargetAction?: Bindable<"toggle" | "show" | "hide">;
}

/** One member per kind of input, each with only the attributes its types take. */
export type InputVariant =
    | InputTextAttrs
    | InputPasswordAttrs
    | InputEmailAttrs
    | InputNumberAttrs
    | InputRangeAttrs
    | InputDateAttrs
    | InputCheckboxAttrs
    | InputRadioAttrs
    | InputFileAttrs
    | InputColorAttrs
    | InputHiddenAttrs
    | InputSubmitAttrs
    | InputButtonAttrs
    | InputImageAttrs;

/**
 * Discriminated union of all possible Input attribute types.
 */
export type InputAttrs = StrictUnion<InputVariant>;

/**
 * Attributes for textarea elements.
 */
export interface TextAreaAttrs extends GlobalAttributes, KeyboardAttributes, TextAttributes {
    /** Name of the control. */
    name?: Bindable<string>;
    /** Current value of the control. */
    value?: Bindable<string>;
    /** Initial value of the control. */
    defaultValue?: Bindable<string>;
    /** Placeholder text. */
    placeholder?: Bindable<string>;
    /** The control is unavailable for interaction. */
    disabled?: Bindable<boolean>;
    /** The user cannot edit the value. */
    readOnly?: Bindable<boolean>;
    /** The value is required. */
    required?: Bindable<boolean>;
    /** Automatically focus the element when the page loads. */
    autofocus?: Bindable<boolean>;
    /** Hint for form autofill feature. */
    autocomplete?: Bindable<Autocomplete>;
    /** Visible height in text lines. */
    rows?: Bindable<number>;
    /** Visible width in average character widths. */
    cols?: Bindable<number>;
    /** Minimum length of value. */
    minLength?: Bindable<number>;
    /** Maximum length of value. */
    maxLength?: Bindable<number>;
    /** How the text should be wrapped. */
    wrap?: Bindable<Wrap>;
    /** ID of the form the element belongs to. */
    form?: Bindable<string>;
    /** Directionality of the element's text. */
    dirname?: Bindable<string>;
}

/**
 * Attributes for select elements.
 */
export interface SelectAttrs extends GlobalAttributes {
    /** Name of the control. */
    name?: Bindable<string>;
    /** The current value of the select (reflects the selected option's value). */
    value?: Bindable<string>;
    /** The control is unavailable for interaction. */
    disabled?: Bindable<boolean>;
    /** The value is required. */
    required?: Bindable<boolean>;
    /** Automatically focus the element when the page loads. */
    autofocus?: Bindable<boolean>;
    /** Whether to allow multiple values. */
    multiple?: Bindable<boolean>;
    /** Number of visible options. */
    size?: Bindable<number>;
    /** ID of the form the element belongs to. */
    form?: Bindable<string>;
    /** Hint for form autofill feature. */
    autocomplete?: Bindable<Autocomplete>;
}

/**
 * Attributes for option elements.
 */
export interface OptionAttrs extends GlobalAttributes, TextAttributes {
    /** Value submitted with the form. */
    value?: Bindable<string>;
    /** The option is unavailable for interaction. */
    disabled?: Bindable<boolean>;
    /** Whether the option is selected. */
    selected?: Bindable<boolean>;
    /** Shorter label for the option. */
    label?: Bindable<string>;
}

/**
 * Attributes for optgroup elements.
 */
export interface OptgroupAttrs extends GlobalAttributes {
    /** Label for the group of options. */
    label?: Bindable<string>;
    /** The group is unavailable for interaction. */
    disabled?: Bindable<boolean>;
}

/** The commands a `<button>` can give a popover or a dialog, or one of your own: `"--rotate"`. */
export type ButtonCommand =
    | "toggle-popover" | "show-popover" | "hide-popover"
    | "show-modal" | "close" | "request-close"
    | `--${string}`;

/**
 * Base attributes for button elements.
 */
export interface BaseButtonAttrs extends GlobalAttributes, TextAttributes {
    /** Name of the button. Submitted with the form. */
    name?: Bindable<string>;
    /** Value associated with the button. */
    value?: Bindable<string>;
    /** The control is unavailable for interaction. */
    disabled?: Bindable<boolean>;
    /** Automatically focus the element when the page loads. */
    autofocus?: Bindable<boolean>;
    /** ID of the form the element belongs to. */
    form?: Bindable<string>;
    /** ID of the element to control via popover API. */
    popoverTarget?: Bindable<string>;
    /** Action to perform on the popover target. */
    popoverTargetAction?: Bindable<"toggle" | "show" | "hide">;
    /** ID of the element this button commands. */
    commandfor?: Bindable<string>;
    /** What the button tells that element to do. Your own commands start with `--`. */
    command?: Bindable<ButtonCommand>;
}

/**
 * Attributes for submit buttons (default).
 */
export interface ButtonSubmitAttrs extends BaseButtonAttrs {
    /** The behavior of the button. Defaults to "submit". */
    type?: Bindable<"submit">;
    /** URL for form submission. */
    formAction?: Bindable<string>;
    /** HTTP method for form submission. */
    formMethod?: Bindable<FormMethod>;
    /** Encoding type for form submission. */
    formEnctype?: Bindable<FormEnctype>;
    /** Bypasses form validation. */
    formNoValidate?: Bindable<boolean>;
    /** Browsing context for form submission. */
    formTarget?: Bindable<Target>;
}

/**
 * Attributes for reset and standard buttons.
 */
export interface ButtonRestAttrs extends BaseButtonAttrs {
    /** The behavior of the button. */
    type: Bindable<"reset" | "button">;
    formAction?: never;
    formMethod?: never;
    formEnctype?: never;
    formNoValidate?: never;
    formTarget?: never;
}

/**
 * Attributes for button elements (discriminated union).
 */
export type ButtonAttrs = StrictUnion<ButtonSubmitAttrs | ButtonRestAttrs>;

/**
 * Base attributes for form elements.
 */
export interface BaseFormAttrs extends ContentAttributes {
    /** URL to use for form submission. */
    action?: Bindable<string>;
    /** Browsing context for form submission. */
    target?: Bindable<Target>;
    /** Bypasses form validation. */
    noValidate?: Bindable<boolean>;
    /** Hint for form autofill feature. */
    autocomplete?: Bindable<"on" | "off">;
    /** Name of the form. */
    name?: Bindable<string>;
    /** Character encodings allowed for submission. */
    acceptCharset?: Bindable<string>;
    /** Relationship to the target resource. */
    rel?: Bindable<FormRel>;
}

export interface FormPostAttrs extends BaseFormAttrs {
    /** HTTP method to use for form submission. */
    method: Bindable<"post">;
    /** Encoding type to use for form submission. */
    enctype?: Bindable<FormEnctype>;
}

export interface FormGetAttrs extends BaseFormAttrs {
    /** HTTP method to use for form submission. */
    method?: Bindable<"get" | "dialog">;
    enctype?: never;
}

/**
 * Attributes for form elements (discriminated union).
 */
export type FormAttrs = StrictUnion<FormPostAttrs | FormGetAttrs>;

/**
 * Attributes for label elements.
 */
export interface LabelAttrs extends ContentAttributes {
    /** ID of the element the label is bound to. */
    htmlFor?: Bindable<string>;
    /** Alias for htmlFor. */
    for?: Bindable<string>;
}

/**
 * Attributes for fieldset elements.
 */
export interface FieldsetAttrs extends ContentAttributes {
    /** The group is unavailable for interaction. */
    disabled?: Bindable<boolean>;
    /** ID of the form the element belongs to. */
    form?: Bindable<string>;
    /** Name of the fieldset. */
    name?: Bindable<string>;
}

/**
 * Attributes for output elements.
 */
export interface OutputAttrs extends ContentAttributes {
    /** Name of the control. */
    name?: Bindable<string>;
    /** ID of the form the element belongs to. */
    form?: Bindable<string>;
    /** IDs of elements that contributed to the calculation. */
    htmlFor?: Bindable<string>;
    /** Alias for htmlFor. */
    for?: Bindable<string>;
}
