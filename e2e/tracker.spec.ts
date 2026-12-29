import { expect, test } from "@playwright/test";

test("log, compare, filter, reopen and delete measurements in SQLite", async ({ page }) => {
  const tab = (name: string) => page.getByRole("tab", { name, exact: true });
  const button = (name: string | RegExp) => page.getByRole("button", { name });
  const option = (name: string) => page.getByRole("radio", { name, exact: true });
  const input = (name: string) => page.getByRole("textbox", { name });
  const save = async () => {
    await button("Save measurement").click();
    await expect(tab("Home")).toHaveAttribute("aria-selected", "true");
  };
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });

  await page.goto("/");
  await page.getByRole("button", {name:"Skip",exact:true}).click({timeout:60000});
  await expect(button("Log measurement")).toBeVisible({ timeout: 60_000 });
  await button("Log measurement").click();
  await input("Height").fill("165");
  await input("Waist").fill("32");
  await input("Neck").fill("33");
  await expect(page.getByText(/Waist must be greater/)).toBeVisible();
  await option("Female").click();
  await input("Hips").fill("98");
  await input("Waist").fill("75");
  await expect(page.getByText("28.7%", { exact: true })).toBeVisible();
  await save();

  await tab("Log").click();
  await option("BMI, Deurenberg").click();
  await expect(input("Hips")).toHaveCount(0);
  await option("Imperial").click();
  await expect(option("Imperial")).toBeChecked();
  // A saved 165 cm rounds to 5 ft 5 in. Explicitly edit to test exact imperial input.
  await expect(input("Inches")).toHaveValue("5");
  await input("Inches").clear();
  await input("Feet").fill("5");
  await input("Inches").fill("5");
  await input("Weight").fill("135");
  await input("Age").fill("35");
  await save();

  await tab("Log").click();
  await option("Skinfold, Jackson-Pollock 3-site").click();
  await input("Skinfold sum").fill("55");
  await input("Age").fill("35");
  await save();
  await expect(page.getByText("22.8% – 29.6%")).toBeVisible();
  await page.getByRole("tab", { name: "Insights" }).click();
  await page.getByRole("checkbox", { name: "Navy" }).click();
  await page.getByRole("checkbox", { name: "Skinfold" }).click();
  await expect(page.getByRole("checkbox", { name: "BMI" })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Navy" })).not.toBeChecked();

  await tab("History").click();
  await expect(page.getByText("65 in · 135 lb · 35 yr")).toBeVisible();
  await option("BMI, Deurenberg").click();
  await expect(option("BMI, Deurenberg")).toBeChecked();
  await option("Metric").click();
  await expect(page.getByText("165.1 cm · 61.23 kg · 35 yr")).toBeVisible();
  await page.reload();
  await expect(option("Metric")).toBeChecked();
  await expect(option("BMI, Deurenberg")).toBeChecked();
  await tab("Home").click();
  await expect(page.getByRole("button", { name: "Show calories" }).getByText("29.6%", { exact: true })).toBeVisible();
  await tab("History").click();
  await button(/Delete Skinfold entry/).click();
  await button("Cancel").click();
  await expect(page.getByText("3 readings")).toBeVisible();
  await button(/Delete Skinfold entry/).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("2 readings")).toBeVisible();
  await page.reload();
  await expect(page.getByText("2 readings")).toBeVisible();
  await expect(button(/Delete Skinfold entry/)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("elapsed days and method filters keep the plotted series independent", async ({ page }) => {
  const goToDay = (day: number) => page.clock.setFixedTime(new Date(2026, 4, day, 12));
  await goToDay(1);
  await page.goto("/");
  await page.getByRole("button", {name:"Skip",exact:true}).click({timeout:60000});
  await expect(page.getByRole("button", { name: "Log measurement" })).toBeVisible({ timeout: 60_000 });

  for (const day of [1, 9, 11]) {
    for (const method of ["U.S. Navy", "BMI"]) {
      await page.getByRole("tab", { name: "Log", exact: true }).click();
      await page.getByRole("radio", { name: new RegExp("^" + method) }).click();
      await goToDay(day);
      await page.getByRole("textbox", { name: "Height" }).fill("180");
      if (method === "BMI") {
        await page.getByRole("textbox", { name: "Weight" }).fill(String(80 + day / 2));
        await page.getByRole("textbox", { name: "Age" }).fill("30");
      } else {
        await page.getByRole("textbox", { name: "Waist" }).fill(String(90 - day / 2));
        await page.getByRole("textbox", { name: "Neck" }).fill("40");
      }
      await page.getByRole("button", { name: "Save measurement" }).click();
      await expect(page.getByRole("tab", { name: "Home" })).toHaveAttribute("aria-selected", "true");
    }
  }

  const chart = page.getByLabel(/^Body fat trend for/);
  const lines = chart.locator("svg path[stroke]");
  await expect(page.getByText("Today’s range")).toBeVisible();
  await page.getByRole("tab", { name: "Insights" }).click();
  await expect(lines).toHaveCount(2);
  const ticks = (await chart.locator("svg text").allTextContents())
    .filter(label => label.endsWith("%")).map(label => parseFloat(label));
  // The latest Navy and BMI readings are 14.1% and 22.4%.
  expect(Math.min(...ticks)).toBeLessThanOrEqual(14.1);
  expect(Math.max(...ticks)).toBeGreaterThanOrEqual(22.4);
  const colors = await lines.evaluateAll(paths => paths.map(path => path.getAttribute("stroke")));
  expect(new Set(colors).size).toBe(2);
  await expect(chart.locator("svg circle")).toHaveCount(6);
  await page.getByRole("checkbox", { name: "BMI" }).click();
  await expect(lines).toHaveCount(1);
  await expect(chart.locator("svg circle")).toHaveCount(3);
  await page.getByRole("button", { name: "All time" }).click();
  await page.getByRole("radio", { name: "7 days", exact: true }).click();
  await expect(chart.locator("svg circle")).toHaveCount(2);
  await page.getByRole("radio", { name: "Compare" }).click();
  await page.getByRole("button", { name: "Choose entry B" }).click();
  await page.getByRole("button", { name: /U.S. Navy.*May 9,/ }).click();
  await expect(page.getByText("8 days apart")).toBeVisible();
  await expect(page.getByText("-4.00 cm")).toBeVisible();
  await expect(page.getByText("Different methods")).toHaveCount(0);
});

test("split height keeps drafts and guides follow the current sites", async ({ page }) => {
  await page.goto("/log");
  await page.getByRole("button", {name:"Skip",exact:true}).click({timeout:60000});
  const radio = (name: string) => page.getByRole("radio", { name, exact: true });
  const field = (name: string) => page.getByRole("textbox", { name });
  const help = (name: string) => page.getByRole("button", { name: "How to measure " + name });
  const done = page.getByRole("button", { name: "Done" });
  await field("Height").fill("180.03");
  await radio("Imperial").click();
  await expect(field("Feet")).toHaveValue("5");
  await expect(field("Inches")).toHaveValue("10.9");
  await radio("Metric").click();
  await expect(field("Height")).toHaveValue("180.03");
  await radio("Imperial").click();
  await field("Inches").fill("12");
  await expect(page.getByText("Enter inches from 0 to 11.9.")).toBeVisible();
  await field("Inches").fill("0");
  await radio("Metric").click();
  await expect(field("Height")).toHaveValue("152.4");
  for (const sex of ["Male", "Female"]) {
    await radio(sex).click();
    await radio("U.S. Navy, Tape measurements").click();
    for (const label of ["Height", "Neck", "Waist", ...(sex === "Female" ? ["Hips"] : [])]) {
      await help(label).click();
      await expect(done).toBeVisible();
      await done.click();
    }
    await radio("Skinfold, Jackson-Pollock 3-site").click();
    await help("Skinfold sum").click();
    for (const name of sex === "Male" ? ["Chest", "Abdomen", "Thigh"] : ["Triceps", "Suprailiac", "Thigh"]) {
      await page.getByRole("tab", { name }).click();
      await expect(page.getByRole("heading", { name })).toBeVisible();
    }
    await done.click();
  }
});

test("progress, goals, checklist and comparison survive reopening", async ({ page }) => {
  const tab = (name: string) => page.getByRole("tab", { name, exact: true }).click();
  const button = (name: string) => page.getByRole("button", { name, exact: true }).click();
  const fill = (name: string, text: string) => page.getByRole("textbox", { name }).fill(text);
  await page.goto("/");
  await page.getByRole("button", {name:"Skip",exact:true}).click({timeout:60000});
  await button("Compare");
  await expect(page.getByText(/Log at least 2/)).toBeVisible();
  await tab("Log");
  await fill("Height", "180");
  await fill("Waist", "90");
  await fill("Neck", "40");
  await fill("Weight", "80");
  await page.getByRole("button", { name: /Consistency checklist/ }).click();
  await page.getByRole("checkbox", { name: /Measured in the morning/ }).click();
  await button("Save measurement");
  await expect(page.getByText("14.8", { exact: true })).toBeVisible();
  await button("Goals");
  await fill("Target body fat", "15");
  await fill("Target waist", "80");
  await button("Save goals");
  await button("Goals");
  await expect(page.getByText("Goal 80 cm")).toBeVisible();
  await button("Cancel");
  await tab("Log");
  await page.getByRole("radio", { name: /Skinfold/ }).click();
  await fill("Skinfold sum", "52");
  await fill("Age", "28");
  await fill("Weight", "79");
  await button("Save measurement");
  await button("Goals");
  await expect(page.getByText("Goal 80 cm")).toBeVisible();
  await button("Cancel");
  await page.waitForURL("/");
  await page.reload();
  await button("Goals");
  await expect(page.getByText("Goal 15%")).toBeVisible();
  await button("Cancel");
  await tab("History");
  await expect(page.getByText("1/3 consistent")).toBeVisible();
  await page.getByRole("radio", { name: "Imperial" }).click();
  const history = page.getByText("Saved entries", { exact: true }).locator("../..");
  await expect(history.getByText(/Fat mass .* lb/)).toHaveCount(2);
  await tab("Insights");
  await page.getByRole("radio", { name: "Compare" }).click();
  await expect(page.getByText("Different methods")).toBeVisible();
  await expect(page.getByText("-2.20 lb")).toBeVisible();
  await button("Choose entry A");
  await expect(page.getByText(/Choose a reading/)).toBeVisible();
});

test("appearance follows system, survives reloads and leaves drafts intact", async ({ page }) => {
  const tab = (name: string) => page.getByRole("tab", { name, exact: true }).click();
  const option = (name: string) => page.getByRole("radio", { name, exact: true });
  const scheme = (value: string) => expect(page.locator("html")).toHaveCSS("color-scheme", value);
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/history");
  await page.getByRole("button", {name:"Skip",exact:true}).click({timeout:60000});
  await expect(option("System")).toBeChecked({ timeout: 60000 });
  await scheme("dark");
  await page.emulateMedia({ colorScheme: "light" });
  await scheme("light");
  await tab("Log");
  await page.getByRole("textbox", { name: "Height" }).fill("177");
  await tab("History");
  await option("Dark").click();
  await scheme("dark");
  await tab("Log");
  await expect(page.getByRole("textbox", { name: "Height" })).toHaveValue("177");
  await page.getByRole("button", { name: "How to measure Neck" }).click();
  await expect(page.getByRole("button", { name: "Done" })).toBeVisible();
  await page.getByRole("button", { name: "Done" }).click();
  await tab("History");
  await page.waitForURL("**/history");
  await page.reload();
  await expect(option("Dark")).toBeChecked();
  await scheme("dark");
  await option("Light").click();
  await scheme("light");
  await page.emulateMedia({ colorScheme: "dark" });
  await scheme("light");
  await option("System").click();
  await scheme("dark");
});

test("daily workout, rest correction and goal persist across reloads", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await page.getByRole("button", {name:"Skip",exact:true}).click({timeout:60000});
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
  await click("Workouts");
  await click("Check In Workout");
  await click("Lifting");
  await expect(page.getByText("Workout logged · Lifting")).toBeVisible();
  await click("Calendar");
  await click("Goal 1");
  await expect(page.getByText("1/1 workouts this week")).toBeVisible();
  await click("Log Rest Day");
  await expect(page.getByText("Rest day logged")).toBeVisible();
  await page.reload();
  await click("Workouts");
  await expect(page.getByText("Rest day logged")).toBeVisible();
  await expect(page.getByText("0/1 workouts this week")).toBeVisible();
  await click("Calendar");
  await click("Previous month");
  await click("Next month");
});

test("Home toggles, quick workout and Insights filters", async ({ page }) => {
  const button = (name: string | RegExp) => page.getByRole("button", { name, exact: true });
  const radio = (name: string) => page.getByRole("radio", { name, exact: true });
  await page.goto("/");
  await page.getByRole("button", {name:"Skip",exact:true}).click({timeout:60000});
  await button("Show calories").click();
  await expect(radio("Calories")).toBeChecked();
  await radio("Body Fat").click();
  await expect(button("Show calories")).toBeVisible();
  await button("Check In").click();
  await expect(button("Checked in ✓")).toBeVisible();
  await button("Weight").click();
  await expect(button("Metric: Weight")).toBeVisible();
  await button("Metric: Weight").click();
  await radio("Calories").click();
  await expect(button("Metric: Calories")).toBeVisible();
  for (const period of ["Week", "Month", "Year", "7 Days"]) {
    await radio(period).click();
    await expect(radio(period)).toBeChecked();
  }
});

test("awards are earned once and survive a reload", async ({ page }) => {
  const button = (name: string) => page.getByRole("button", {name,exact:true});
  await page.goto("/");
  await page.getByRole("button", {name:"Skip",exact:true}).click({timeout:60000});
  await expect(button("Check In")).toBeVisible({timeout:60000});
  await button("Check In").click();
  await expect(page.getByText("Badge Unlocked: Day One!")).toBeVisible();
  await expect(page.getByText("Level 1 · 75 XP")).toBeVisible();
  await page.reload();
  await button("Awards").click();
  await expect(page.getByText("175 XP to level 2 · 1 of 9 unlocked")).toBeVisible();
  await expect(page.getByText(/^Unlocked .*50 XP/)).toHaveCount(1);
  await expect(page.getByText("Badge Unlocked: Day One!")).toHaveCount(0);
});
