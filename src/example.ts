/**
 * The page `bun run dev` serves
 */
import { $, body, h1, h2, head, html, link, main, Mut, p, Show, title } from "fia";
import { enableDiagnostics } from "fia/dev";
import logo from "./docs/assets/logo.svg";

// Warnings for mistakes the types can't catch, in the browser's console
enableDiagnostics();

const rendertext = (text: string) => {
    h2(text);
    p("This is a simple example of how to use Fia to create a web page.");
}

html({ lang: "en" }, () => {
    head(() => {
        title("Fia Examples");
        link({ rel: "icon", type: "image/svg+xml", href: logo });
    });
    body(() => {
        main(() => {
            const showExamples = $(Mut(false));
            setTimeout(() => {
                showExamples.value = true;
            }, 2000);
            h1("Welcome to Fia Examples");
            Show(showExamples, () => rendertext("Examples"));
        });
    });
});
