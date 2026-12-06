import { expect, it, vi } from "vitest";
import { screen, fireEvent, waitFor } from "@testing-library/react";
it("labels the primary editor and validates empty input", async () => {
  document.body.innerHTML = '<div id="root"></div>';
  await import("../src/main");
  const editor = await screen.findByRole("textbox", {
    name: "Project request",
  });
  fireEvent.click(screen.getByRole("button", { name: "Analyse request" }));
  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toContain(
      "Enter a project request",
    ),
  );
  fireEvent.change(editor, { target: { value: "Build a café site 🌱." } });
  expect(screen.getByText("20 / 10,000")).toBeTruthy();
});
