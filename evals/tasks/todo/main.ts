import { body, head, html, main, meta, title } from "@fia/core";
import { App } from "./App";

html({ lang: "en" }, () => {
  head(() => {
    title("Todos");
    meta({ name: "description", content: "Keep track of what is left to do" });
  });
  body(() => {
    main(() => {
      App();
    });
  });
});
