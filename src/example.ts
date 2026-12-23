/**
 * Entry point for Fia Examples
 */
import { div, h1, h2, mount, p } from "fia";

const rendertext = (text: string) => {
    h2(text);
    p("This is a simple example of how to use Fia to create a web page.");
}

// Run the launcher
mount(()=>{
    return div(()=>{
        h1("Welcome to Fia Examples");
        rendertext("Examples");
    });
}, document.body);
