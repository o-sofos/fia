import { body, head, html, main, meta, title } from "@fia/core";
import { App } from "./App";

const MESSAGES = [
  { id: "1", from: "Ada", subject: "Lunch on Friday?", body: "The usual place at noon." },
  { id: "2", from: "Grace", subject: "Notes from today", body: "I put them in the shared folder." },
];

html({ lang: "en" }, () => {
  head(() => {
    title("Inbox");
    meta({ name: "description", content: "Read and archive messages" });
  });
  body(() => {
    main(() => {
      App(MESSAGES);
    });
  });
});
