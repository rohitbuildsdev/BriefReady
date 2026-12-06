import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";
async function checkA11y(page: Page) {
  const report = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(
    report.violations.map((v) => ({
      rule: v.id,
      nodes: v.nodes.map((n) => n.target),
    })),
  ).toEqual([]);
}
test("request, navigation, approval, edit, copy, export and archive", async ({
  page,
  context,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await checkA11y(page);
  await page.getByRole("button", { name: "Analyse request" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Enter a project request",
  );
  await page.getByRole("button", { name: "Use an example" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Storefront redesign/ })
    .click();
  await expect(page.getByLabel("Project request")).toContainText("Fieldwork");
  await page.getByRole("button", { name: "Analyse request" }).click();
  await expect(page.getByRole("radio")).toHaveCount(4);
  await page.getByText("Other / not decided yet", { exact: true }).click();
  await page.getByLabel(/Custom details/).fill("Support UPI and cards.");
  await page.getByRole("button", { name: "Next question" }).click();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByLabel(/Custom details/)).toHaveValue(
    "Support UPI and cards.",
  );
  await page.getByLabel(/Custom details/).fill("Accept UPI only for launch.");
  await page.reload();
  await expect(page.getByLabel(/Custom details/)).toHaveValue(
    "Accept UPI only for launch.",
  );
  await checkA11y(page);
  await page.getByRole("button", { name: "Review now" }).click();
  await expect(
    page.getByRole("heading", { name: "Discovery summary" }),
  ).toBeVisible();
  await page
    .getByRole("checkbox", { name: /Client confirmed/ })
    .first()
    .check();
  await checkA11y(page);
  await page.getByRole("button", { name: "Generate brief" }).click();
  await expect(
    page.getByRole("heading", { name: "Project brief." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Edit section" }).click();
  await page
    .getByRole("textbox", { name: "Section text" })
    .fill("Edited project direction for Fieldwork.");
  await expect(
    page.getByRole("button", { name: "Copy brief", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Save section" }).click();
  const pick = async (id: string, name: string) => {
    if (info.project.name === "mobile")
      await page
        .getByRole("combobox", { name: "Brief section", exact: true })
        .selectOption(id);
    else
      await page
        .getByRole("navigation", { name: "Brief sections" })
        .getByRole("button", { name, exact: true })
        .click();
  };
  await pick("original", "Original client request");
  await expect(page.getByRole("button", { name: "Edit section" })).toHaveCount(
    0,
  );
  await expect(page.locator(".paper-body")).toContainText(
    "We run an independent clothing brand called Fieldwork.",
  );
  await pick("prompt", "Final execution prompt");
  await expect(page.locator(".paper-body")).toContainText(
    "Edited project direction for Fieldwork.",
  );
  await expect(page.locator(".paper-body")).toContainText("Client confirmed");
  await page.getByRole("button", { name: "Copy section" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    "Accept UPI only for launch.",
  );
  await page.getByRole("button", { name: "Copy brief", exact: true }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    "Original client request",
  );
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).click();
  expect((await downloading).suggestedFilename()).toBe(
    "BriefReady-project-brief.txt",
  );
  await page.getByRole("button", { name: "Save brief", exact: true }).click();
  await checkA11y(page);
  if (info.project.name === "mobile")
    await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("button", { name: /Saved briefs/ }).click();
  await expect(page.getByRole("button", { name: "Open brief" })).toBeVisible();
  await page.getByRole("button", { name: "Open brief" }).click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});
test("local engine load failure can be retried with source intact", async ({
  page,
  context,
}) => {
  await context.route("**/runtime/pyodide.js", (route) => route.abort());
  await page.goto("/");
  await page.getByLabel("Project request").fill("Build a booking website.");
  await page.getByRole("button", { name: "Analyse request" }).click();
  await expect(page.getByRole("alert")).toContainText(/could not/);
  await expect(page.getByLabel("Project request")).toHaveValue(
    "Build a booking website.",
  );
  await context.unroute("**/runtime/pyodide.js");
  await page.getByRole("button", { name: "Analyse request" }).click();
  await expect(page.getByRole("radio")).toHaveCount(4);
});
test("slow worker cancellation and invalid response recovery", async ({
  page,
}) => {
  await page.route("**/discovery-worker.js", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: "onmessage=()=>{}",
    }),
  );
  await page.goto("/");
  await page.getByLabel("Project request").fill("Build a website.");
  await page.getByRole("button", { name: "Analyse request" }).click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Cancelled");
  await page.unroute("**/discovery-worker.js");
  await page.route("**/discovery-worker.js", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: "onmessage=e=>postMessage({id:e.data.id,result:{wrong:true}})",
    }),
  );
  await page.getByRole("button", { name: "Analyse request" }).click();
  await expect(page.getByRole("alert")).toContainText("incomplete result");
});
test("unicode limit warns, rejects overflow and preserves source", async ({
  page,
}) => {
  await page.goto("/");
  const input = page.getByLabel("Project request");
  await input.fill("🌿".repeat(9001));
  await expect(
    page.getByText("Approaching the 10,000-character limit."),
  ).toBeVisible();
  await input.fill("🌿".repeat(10001));
  await page.getByRole("button", { name: "Analyse request" }).click();
  await expect(page.getByRole("alert")).toContainText("over 10,000");
});
test("questionnaire can complete with every decision left open", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByLabel("Project request")
    .fill("Build a website for students with a contact form.");
  await page.getByRole("button", { name: "Analyse request" }).click();
  await expect(page.getByRole("radio")).toHaveCount(4);
  await page.getByText("Other / not decided yet", { exact: true }).click();
  await page
    .getByRole("button", { name: "Review answers", exact: true })
    .click();
  await expect(page.getByText("Open decision", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Generate brief" }).click();
  await expect(
    page.getByRole("heading", { name: "Project brief." }),
  ).toBeVisible();
});
test("generation failure leaves the review and supports retry", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page
    .getByLabel("Project request")
    .fill("Build a website for students with online payments.");
  await page.getByRole("button", { name: "Analyse request" }).click();
  await expect(page.getByRole("radio")).toHaveCount(4);
  await page.getByRole("button", { name: "Review now" }).click();
  await expect(
    page.getByRole("heading", { name: "Discovery summary" }),
  ).toBeVisible();
  await page.reload();
  await context.route("**/runtime/core.py", (route) =>
    route.fulfill({ status: 503, body: "Unavailable" }),
  );
  await page.getByRole("button", { name: "Generate brief" }).click();
  await expect(page.getByRole("alert")).toContainText("could not");
  await expect(
    page.getByRole("heading", { name: "Discovery summary" }),
  ).toBeVisible();
  await context.unroute("**/runtime/core.py");
  await page.getByRole("button", { name: "Generate brief" }).click();
  await expect(
    page.getByRole("heading", { name: "Project brief." }),
  ).toBeVisible();
});
