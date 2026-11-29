/* global window, document, getComputedStyle */
import { test } from "@playwright/test";
import { square, youAre, youBadge, twoPlayers, expect } from "./helpers.js";

test("create a room, join by code, X wins the top row, both see it", async ({ browser }) => {
  const [a, b] = await twoPlayers(browser);
  await a.goto("");
  await a.getByRole("button", { name: "Create Match" }).click();
  await a.waitForURL(/\/room\/[A-Z0-9]{5}$/);
  const code = a.url().split("/").pop();

  await b.goto(`room/${code}`);

  // X: 0,1,2 on the top row; O: 3,4 in between.
  await square(a, 1, 1).click();
  await expect(square(b, 1, 1)).toBeDisabled();
  await expect(youAre(a, "X").first()).toBeVisible();
  await expect(youBadge(a)).toHaveCount(1);
  await expect(youAre(b, "X")).toHaveCount(0);
  await square(b, 2, 1).click();
  await expect(youAre(b, "O").first()).toBeVisible();
  await expect(youBadge(b)).toHaveCount(1);
  // Squares disable only once filled, so each click waits until the mover's opponent has seen the last move.
  await expect(square(a, 2, 1)).toBeDisabled();
  await square(a, 1, 2).click();
  await expect(square(b, 1, 2)).toBeDisabled();
  await square(b, 2, 2).click();
  await expect(square(a, 2, 2)).toBeDisabled();
  await square(a, 1, 3).click();

  for (const page of [a, b]) {
    await expect(page.getByLabel(/^Player X score/)).toContainText("1");
    await expect(page.getByText(/wins|won/i).first()).toBeVisible();
  }
});

// Each Room actions button must be wholly in view, hit-test as itself, and meet no button of the fixed bar.
const covered = (page) =>
  page.evaluate(() => {
    window.scrollTo(0, 0);
    const sec = document.querySelector('section[aria-label="Room actions"]');
    const bar = [...document.querySelectorAll("button")]
      .filter((b) => !sec.contains(b) && getComputedStyle(b.closest(".fixed") || document.body).position === "fixed")
      .map((b) => b.getBoundingClientRect());
    const meets = (a, b) => !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
    const bad = [];
    for (const b of sec.querySelectorAll("button")) {
      const r = b.getBoundingClientRect();
      const name = (b.getAttribute("aria-label") || b.textContent).trim();
      const inView = r.top >= 0 && r.left >= 0 && r.bottom <= window.innerHeight && r.right <= window.innerWidth;
      const hit = inView ? document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) : null;
      if (!inView) bad.push(`${name} not in view`);
      else if (hit !== b && !b.contains(hit)) bad.push(`${name} hit ${hit?.closest("button")?.textContent?.trim() || hit?.tagName}`);
      else if (bar.some((q) => meets(r, q))) bad.push(`${name} meets the action bar`);
    }
    if (document.documentElement.scrollWidth > window.innerWidth) bad.push("horizontal scroll");
    return bad;
  });

test("room controls clear the action bar on a laptop screen", async ({ browser }) => {
  const [a, b] = await twoPlayers(browser);
  await a.goto("");
  await a.getByRole("button", { name: "Create Match" }).click();
  await a.waitForURL(/\/room\/[A-Z0-9]{5}$/);
  const group = a.getByRole("group", { name: "Quick reactions" });
  await expect(group).toBeVisible();
  const sizes = [[1366, 768], [1280, 800], [390, 844]];
  const check = async (state) => {
    for (const [width, height] of sizes) {
      await a.setViewportSize({ width, height });
      await expect.poll(() => covered(a), { message: `${state} ${width}x${height}` }).toEqual([]);
    }
  };
  await check("waiting");
  await b.goto(a.url());
  await expect(a.getByRole("button", { name: "Resign" })).toBeVisible();
  await check("active");
});
