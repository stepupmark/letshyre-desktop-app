import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { QuestionContent } from "./question-content";

const boldIn = (source: string) =>
  [
    ...renderToStaticMarkup(<QuestionContent source={source} />).matchAll(/<strong[^>]*>(.*?)</g),
  ].map(([, text]) => text);

test("a power in a question is never shown as bold", () => {
  for (const source of [
    "2**3**2",
    "x ** 2 + y ** 2",
    "(x)**2 + y**2",
    "f(**a, **b)",
    "a[0]**2 + b**2",
  ])
    expect(boldIn(source)).toEqual([]);
  expect(boldIn("**Note:** pick **one** answer")).toEqual(["Note:", "one"]);
});
