import { body, head, html, main, meta, title } from "@fia/core";
import { App } from "./App";

html({ lang: "en" }, () => {
  head(() => {
    title("Reader settings");
    meta({ name: "description", content: "Choose how the text looks" });
  });
  body(() => {
    main(() => {
      App();
    });
  });
});
