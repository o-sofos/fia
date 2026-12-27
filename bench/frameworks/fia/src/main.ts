import {
  $, Mut, Shallow, batch, mount, Each, selector,
  div, h1, button, table, tbody, tr, td, a, span,
} from "../../../../src/core/mod";
import type { WritableSignal } from "../../../../src/core/mod";

const adjectives = ["pretty", "large", "big", "small", "tall", "short", "long", "handsome", "plain", "quaint", "clean", "elegant", "easy", "angry", "crazy", "helpful", "mushy", "odd", "unsightly", "adorable", "important", "inexpensive", "cheap", "expensive", "fancy"];
const colors = ["red", "yellow", "blue", "green", "pink", "brown", "purple", "brown", "white", "black", "orange"];
const nouns = ["table", "chair", "house", "bbq", "desk", "car", "pony", "cookie", "sandwich", "burger", "pizza", "mouse", "keyboard"];

const random = (max: number): number => Math.round(Math.random() * 1000) % max;
const pick = (list: readonly string[]): string => list[random(list.length)]!;

interface Row {
  readonly id: number;
  readonly label: WritableSignal<string>;
}

let nextId = 1;
const buildData = (count: number): Row[] => {
  const data = new Array<Row>(count);
  for (let i = 0; i < count; i++) {
    data[i] = { id: nextId++, label: $(Mut(`${pick(adjectives)} ${pick(colors)} ${pick(nouns)}`)) };
  }
  return data;
};

const App = () => {
  const rows = $(Shallow<Row[]>([]));
  const selected = $(Mut(0));
  const isSelected = selector(selected);

  const run = () => { rows.value = buildData(1000); };
  const runLots = () => { rows.value = buildData(10000); };
  const add = () => { rows.value = rows.value.concat(buildData(1000)); };
  const update = () => batch(() => {
    const list = rows.value;
    for (let i = 0; i < list.length; i += 10) list[i]!.label.value += " !!!";
  });
  const clear = () => { rows.value = []; };
  const swapRows = () => {
    const list = rows.value.slice();
    if (list.length > 998) {
      const item = list[1]!;
      list[1] = list[998]!;
      list[998] = item;
      rows.value = list;
    }
  };
  const remove = (id: number) => { rows.value = rows.value.filter((r) => r.id !== id); };

  const action = (id: string, text: string, fn: () => void) =>
    div({ class: "col-sm-6 smallpad" }, () => {
      button({ id, class: "btn btn-primary btn-block", type: "button", textContent: text, onclick: fn });
    });

  return div({ class: "container" }, () => {
    div({ class: "jumbotron" }, () => {
      div({ class: "row" }, () => {
        div({ class: "col-md-6" }, () => h1("Fia-keyed"));
        div({ class: "col-md-6" }, () => {
          div({ class: "row" }, () => {
            action("run", "Create 1,000 rows", run);
            action("runlots", "Create 10,000 rows", runLots);
            action("add", "Append 1,000 rows", add);
            action("update", "Update every 10th row", update);
            action("clear", "Clear", clear);
            action("swaprows", "Swap Rows", swapRows);
          });
        });
      });
    });
    table({ class: "table table-hover table-striped test-data" }, () => {
      tbody(() => {
        Each(rows, (row) => {
          const id = row.id;
          tr({ class: $(() => (isSelected(id) ? "danger" : "")) }, () => {
            td({ class: "col-md-1", textContent: String(id) });
            td({ class: "col-md-4" }, () => {
              a({ textContent: row.label, onclick: () => { selected.value = id; } });
            });
            td({ class: "col-md-1" }, () => {
              a({ onclick: () => remove(id) }, () => {
                span({ class: "glyphicon glyphicon-remove", ariaHidden: "true" });
              });
            });
            td({ class: "col-md-6" });
          });
        }, (row) => row.id);
      });
    });
    span({ class: "preloadicon glyphicon glyphicon-remove", ariaHidden: "true" });
  });
};

mount(App, "#main");
