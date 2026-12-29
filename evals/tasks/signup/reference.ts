import { $, Show, button, div, form, input, label, p } from "@fia/core";

type FieldName = "email" | "password" | "confirm";

export function App(props: { onSubmit: (data: { email: string; password: string }) => void }): HTMLElement {
  const values = $({ email: "", password: "", confirm: "" }, "email", "password", "confirm");
  const touched = $({ email: false, password: false, confirm: false }, "email", "password", "confirm");
  const done = $({ email: null as string | null }, "email");

  const errors = {
    email: $(() => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email) ? "" : "Enter a valid email")),
    password: $(() => (values.password.length >= 8 ? "" : "At least 8 characters")),
    confirm: $(() => (values.confirm === values.password ? "" : "Passwords don't match")),
  };
  const valid = $(() => !errors.email.value && !errors.password.value && !errors.confirm.value);

  const field = (name: FieldName, text: string, type: "email" | "password"): void => {
    div(() => {
      label({ htmlFor: `signup-${name}`, textContent: text });
      const id = `signup-${name}`;
      const oninput = (e: Event & { currentTarget: HTMLInputElement }): void => {
        values[name] = e.currentTarget.value;
        touched[name] = true;
      };
      // input's props are typed per `type`, so pass a literal type, not a union
      if (type === "email") input({ id, type: "email", oninput });
      else input({ id, type: "password", oninput });
      p({ role: "alert", textContent: $(() => (touched[name] ? errors[name].value : "")) });
    });
  };

  return div(() => {
    // Always there, so screen readers read the welcome out
    div({ role: "status" }, () => { Show(() => done.email, (email) => p($(() => `Welcome, ${email.value}!`))); });
    Show(() => done.email === null, () =>
        form(
          {
            onsubmit: (e) => {
              e.preventDefault();
              if (!valid.value) return;
              props.onSubmit({ email: values.email, password: values.password });
              done.email = values.email;
            },
          },
          () => {
            field("email", "Email", "email");
            field("password", "Password", "password");
            field("confirm", "Confirm password", "password");
            button({ type: "submit", textContent: "Sign up", disabled: $(() => !valid.value) });
          },
        ),
    );
  });
}
