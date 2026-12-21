import { $, Mut, div, err, ok, p, query, tryCatch, type Result } from "fia";

function parsePort(raw: string): Result<number, "invalid-port"> {
    const n = Number(raw);
    return Number.isInteger(n) && n > 0 ? ok(n) : err("invalid-port");
}

export default () => {
    const count = $(Mut(0));

    // ---- Clean error-first usage (0 warnings) ----

    const el = query("#app");
    if (!el.ok) console.error(el.error.kind);

    const port = parsePort("3000");
    if (port.ok) console.log(port.value);
    else console.error(port.error);

    const parsed = tryCatch(() => JSON.parse('{"port":3000}') as unknown, () => "invalid-json" as const);
    if (!parsed.ok) console.error(parsed.error);

    div(() => {
        p(count);
    });

    // ---- Uncomment any line below to see live Fia LSP diagnostics ----
    // query("#app");                                  // W109: discarded Result
    // void parsePort("3000");                         // W109: void still discards Result
    // throw new Error("bad port");                    // W110: throw disallowed
    // try { JSON.parse("{}"); } catch {}              // W111: try/catch disallowed
    // div(() => { p(count.value); });                 // W104: signal read once
};
