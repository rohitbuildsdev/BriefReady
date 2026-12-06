import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("proposal workflow: evidence, draft, edit, checklist, priority and no automatic persistence", async ({ page }, info) => {
  await page.goto("/");
  const input = page.getByRole("textbox", {name:"Project request"});
  await page.getByRole("button", {name:"Analyse request"}).click();
  await expect(page.getByRole("alert")).toContainText("Enter a project request");
  const source = "Build a modern website quickly.";
  await input.fill(source);
  await page.getByRole("button", {name:"Analyse request"}).click();
  await expect(page.getByRole("heading", {name:"Review requirements."})).toBeVisible();
  await expect(page.locator(".source-reference")).toHaveText(source);
  await expect(page.getByRole("radio")).toHaveCount(0);
  await page.getByRole("button", {name:/^Unclear \(/}).click();
  await expect(page.locator(".review-item").filter({hasText:"modern"}).first()).toBeVisible();
  await page.getByRole("button", {name:/^Missing \(/}).click();
  await expect(page.locator(".review-item blockquote")).toHaveCount(0);
  await page.getByRole("button", {name:"Review draft"}).first().click();
  await expect(page.getByRole("heading", {name:"Project brief."})).toBeVisible();
  await page.getByRole("button", {name:"Edit section"}).click();
  await page.getByRole("textbox", {name:"Section text"}).fill("Human-reviewed draft.");
  await expect(page.getByRole("button", {name:"Copy brief"})).toBeDisabled();
  await page.getByRole("button", {name:"Save section"}).click();
  const pick = async(id:string,name:string) => {
    if(info.project.name === "mobile") await page.getByRole("combobox", {name:"Brief section"}).selectOption(id);
    else await page.getByRole("navigation", {name:"Brief sections"}).getByRole("button", {name,exact:true}).click();
  };
  await pick("deliverables","Deliverables checklist");
  await page.getByRole("checkbox", {name:"Mark reviewed"}).first().check();
  await expect(page.getByRole("checkbox", {name:"Mark reviewed"}).first()).toBeChecked();
  await pick("questions","Client clarification questions");
  await page.getByLabel("Priority",{exact:true}).first().selectOption("Low");
  await expect(page.locator(".structured-item").first()).toContainText("[Low priority]");
  await pick("original","Original request");
  await expect(page.locator(".paper-body")).toHaveText(source);
  await expect(page.getByRole("button", {name:"Edit section"})).toHaveCount(0);
  await page.reload();
  await expect(input).toHaveValue("");
});

test("request page accessibility", async ({page})=>{
  await page.goto("/");
  const results=await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
  expect(results.violations.map(v=>v.id)).toEqual([]);
});
