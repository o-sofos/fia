import { body, head, html, main, meta, title } from "@fia/core";
import { App } from "./App";

html({ lang: "en" }, () => {
  head(() => {
    title("Desk lamp");
    meta({ name: "description", content: "A lamp for late nights" });
  });
  body(() => {
    main(() => {
      App();
    });
  });
});
