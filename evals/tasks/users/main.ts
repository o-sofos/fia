import { body, h1, head, html, main, meta, title } from "@fia/core";
import { App } from "./App";

const NAMES = ["Ada", "Grace", "Katherine", "Margaret"];
const search = async (query: string): Promise<string[]> => {
  await new Promise((resolve) => setTimeout(resolve, 200));
  return NAMES.filter((name) => name.toLowerCase().includes(query.toLowerCase()));
};

html({ lang: "en" }, () => {
  head(() => {
    title("Users");
    meta({ name: "description", content: "Search the users" });
  });
  body(() => {
    main(() => {
      h1("Users");
      App({ search });
    });
  });
});
