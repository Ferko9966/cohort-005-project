import { renderToStaticMarkup } from "react-dom/server";
import { createRoutesStub } from "react-router";
import { describe, expect, it } from "vitest";
import { LessonNote } from "./lesson-note";

function render(note: { body: string; updatedAt: string } | null) {
  const Stub = createRoutesStub([
    { path: "/", Component: () => <LessonNote note={note} /> },
  ]);
  return renderToStaticMarkup(<Stub initialEntries={["/"]} />);
}

function summaryOf(html: string) {
  return /<summary.*<\/summary>/s.exec(html)?.[0];
}

describe("the Note on the lesson page", () => {
  it("starts closed, so it does not push the lesson text down", () => {
    const html = render(null);

    expect(html).toMatch(/<details(?![^>]*\sopen)/);
    expect(summaryOf(html)).toContain("Add a note");
  });

  it("previews a saved Note while closed, and holds it for editing", () => {
    const html = render({
      body: "Rewatch at 4:20",
      updatedAt: "2026-10-06T12:00:00.000Z",
    });

    expect(summaryOf(html)).toContain("Your note");
    expect(summaryOf(html)).toContain("Rewatch at 4:20");
    expect(html).toMatch(/<textarea[^>]*>Rewatch at 4:20<\/textarea>/);
    expect(html).toContain("Last edited");
  });
});
