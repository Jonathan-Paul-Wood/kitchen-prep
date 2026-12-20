const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  try {
    const page = await browser.newPage({
      viewport: { width: 1360, height: 900 },
    });
    page.setDefaultTimeout(5000);
    page.on("pageerror", (err) => console.log(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") console.log(msg.text().slice(0, 240));
    });
    page.on("dialog", (dia) => dia.accept());
    const btn = (name) =>
      page.getByRole("button", { name, exact: true }).first().click();
    const see = (text) =>
      page.getByText(text, { exact: true }).first().waitFor();
    const shot = async (name) =>
      page.screenshot({ path: "/tests/results/" + name + ".png" });
    await page.goto("http://127.0.0.1:8080");
    await page.getByLabel("Username").fill("testcook");
    await page.getByLabel("Password").fill("testkitchen123");
    if (await page.getByLabel("Your name").count()) {
      await shot("login");
      await page.getByLabel("Your name").fill("Ellis");
      await btn("Create kitchen");
    } else await btn("Sign in");
    await see("Recipe inspiration");
    await shot("dashboard");
    await btn("Recipe book");
    await btn("Lemon quinoa bowl");
    await see("Instructions");
    await btn("Plan meal");
    await btn("Save meal");
    await btn("Build list");
    await btn("Save list");
    await see("Complete list");
    const count = await page.getByRole("checkbox").count();
    for (let i = 0; i < count; i++) {
      let wait = page.waitForResponse((r) => r.url().endsWith("/state"));
      await page.getByRole("checkbox").nth(i).click();
      await wait;
      await page.getByRole("checkbox").nth(i).isChecked();
    }
    await btn("Complete list");
    await see("Add item");
    await btn("Meal planner");
    await page.getByText("Lemon quinoa bowl", { exact: true }).first().click();
    await btn("Prepare meal");
    await page.getByLabel(/Total prepared/).fill("600");
    await btn("Move to fridge");
    await see("100% left");
    await page.getByText("Lemon quinoa bowl", { exact: true }).first().click();
    await btn("Log portions");
    await btn("Use grams");
    await page.getByLabel("Grams", { exact: true }).fill("200");
    await btn("Log consumption");
    await see("Export daily totals");
    await page.setViewportSize({ width: 390, height: 844 });
    await shot("mobile");
    await btn("More");
    await btn("Recipe book");
    await btn("Add recipe");
    await page.locator(".tiptap").fill("Mix everything.");
    await shot("editor");
    await page.keyboard.press("Escape");
    await page.getByTitle("Switch theme").click();
    await shot("recipe-book");
    await btn("Import recipe");
    await page
      .locator("input[type=file]")
      .setInputFiles({
        name: "example.html",
        mimeType: "text/html",
        buffer: Buffer.from(
          '<script type="application/ld+json">{"@type":"Recipe","name":"Berry cup","recipeIngredient":["100 g Blueberries"],"recipeInstructions":"Serve chilled."}</script>',
        ),
      });
    await btn("Review recipe");
    await btn("Save recipe");
    await see("Berry cup");
    await see("Serve chilled.");
    await page.setViewportSize({width:1360,height:900});
    for (const amount of [99,2,3,4]) {
      await btn("Build list");
      await page.getByLabel("Estimate $").fill(String(amount));
      await btn("Save list");
      await see("Complete list");
      await btn("Blueberries");
      await see("Confirmed prices");
    }
    await btn("Build list");
    if(await page.getByLabel("Estimate $").inputValue() !== "3") throw Error("Incorrect price average");
    await page.keyboard.press("Escape");
    console.log("browser flow passed");
  } catch (e) {
    console.log(e.message);
    for (const p of browser.contexts()[0].pages())
      console.log((await p.locator("body").innerText()).slice(-550));
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
