import { parse } from "node-html-parser";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TrainingPlaceRow } from "./TrainingPlaceRow";

const render = (props: Parameters<typeof TrainingPlaceRow>[0]) =>
  parse(renderToStaticMarkup(<TrainingPlaceRow {...props} />));

describe("TrainingPlaceRow", () => {
  it("shows the detail and chips on the line under the name", () => {
    const root = render({
      name: "Ajax Gym",
      detail: "Strength · Free",
      chips: <b>Soon lost</b>,
    });
    const paragraphs = root.querySelectorAll("p");
    expect(paragraphs).toHaveLength(2);
    expect(paragraphs[1].text).toContain("Strength · Free");
    expect(paragraphs[1].text).toContain("Soon lost");
  });

  it("has no second line for a place with no detail and no chips", () => {
    const root = render({ name: "Starlet Motel", tag: "Port Gellhorn" });
    expect(root.querySelectorAll("p")).toHaveLength(1);
    expect(root.text).toContain("Starlet Motel");
    expect(root.text).toContain("Port Gellhorn");
  });

  it("keeps the chips line for a place with chips but no detail", () => {
    const root = render({
      name: "Racetrack",
      chips: <b>Closes in 2 missions</b>,
    });
    expect(root.querySelectorAll("p")[1].text).toBe("Closes in 2 missions");
  });
});
