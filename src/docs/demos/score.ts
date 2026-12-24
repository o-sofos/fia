import { $, Mut, button, div, output, small, strong } from "fia";

export default function Score() {
  const points = $(Mut(0));
  const toGo = $(() => 5 - (points.value % 5));
  const level = $(() => Math.floor(points.value / 5));

  return div({ class: "score" }, () => {
    button({ onclick: () => points.value++ }, () => {
      small("Add a point");
      strong(points);
    });
    output(() => {
      small("To go");
      strong(toGo);
    });
    output(() => {
      small("Level");
      strong(level);
    });
  });
}
