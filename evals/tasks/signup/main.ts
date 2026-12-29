import { body, h1, head, html, main, meta, title } from "@fia/core";
import { App } from "./App";

html({ lang: "en" }, () => {
  head(() => {
    title("Sign up");
    meta({ name: "description", content: "Create an account" });
  });
  body(() => {
    main(() => {
      h1("Sign up");
      App({ onSubmit: (data) => { console.log(data); } });
    });
  });
});
