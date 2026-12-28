import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const extension = fileURLToPath(new URL("../extension", import.meta.url));
const executablePath = process.env.BROWSER_PATH || undefined;
const twitch = "https://www.twitch.tv";
const directory = twitch + "/directory";
const viewerUrl = directory + "?double-watch=1#alpha/beta";
const avatar = "https://static-cdn.jtvnw.net/jtv_user_pictures/test.png";
const pixel = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");

// Runs in each cross-origin player. Echo real command shapes back as state
// updates so tests exercise the extension's message listener in both directions.
function mockPlayer() {
  const namespace = "twitch-embed-player-proxy";
  const params = { volume: 0.5, muted: true };
  window.commands = [];
  window.nativeChange = change => {
    Object.assign(params, change);
    parent.postMessage({ namespace, eventName: "UPDATE_STATE", params }, "https://www.twitch.tv");
  };
  window.onmessage = ({ data }) => {
    if (data?.namespace !== namespace || ![10, 11].includes(data.eventName)) return;
    window.commands.push([data.eventName, data.params]);
    window.nativeChange({ [data.eventName === 10 ? "muted" : "volume"]: data.params });
  };
  window.nativeChange();
}

// Chrome can close a successful popup on keydown before Playwright sends keyup.
async function submitAndClose(popup, field) {
  const closed = popup.waitForEvent("close");
  await Promise.all([closed, popup.press(field, "Enter").catch(error => {
    if (!popup.isClosed() || !error.message.includes("has been closed")) throw error;
  })]);
}

async function setup(t) {
  const cdp = /(?:chrome|msedge)\.exe$/i.test(executablePath);
  const context = await chromium.launchPersistentContext("", {
    channel: "chromium", executablePath, headless: true,
    viewport: { width: 1540, height: 980 },
    ignoreDefaultArgs: ["--disable-extensions"],
    args: cdp ? ["--enable-unsafe-extension-debugging"] :
      [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`]
  });
  t.after(() => context.close());
  context.setDefaultTimeout(6000);
  let id;
  const page = context.pages()[0];
  if (cdp) {
    const session = await context.browser().newBrowserCDPSession();
    ({ id } = await session.send("Extensions.loadUnpacked", { path: extension }));
    await session.detach();
  } else {
    await page.goto("chrome://extensions/");
    id = await page.locator("extensions-item").filter({ hasText: "Double Watch" }).getAttribute("id");
  }

  const players = [], searches = [];
  await context.route(/^https?:/, route => {
    const url = new URL(route.request().url());
    if (url.href === avatar) return route.fulfill({
      contentType: "image/png", headers: { "Access-Control-Allow-Origin": "*" }, body: pixel
    });
    if (url.href === "https://7tv.io/v3/gql") {
      const headers = {
        "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST",
        "Access-Control-Allow-Headers": "content-type"
      };
      if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers });
      if (route.request().method() !== "POST") return route.abort();
      const request = route.request().postData();
      searches.push(request);
      const users = ["plumotter", "cloudfinch"].filter(name => request.includes(name.slice(0, 6)))
        .map(username => ({ avatar_url: avatar, connections: [{ platform: "TWITCH", username, display_name: username }] }));
      return route.fulfill({ headers, json: { data: { users } } });
    }
    let body = "<!doctype html><p>Mock Twitch</p>";
    if (url.origin === "https://player.twitch.tv") {
      players.push(url);
      body += `<script>(${mockPlayer})();</script>`;
    } else if (url.origin === twitch) {
      body = `<!doctype html><meta property="og:image" content="${avatar}"><p>Mock Twitch</p>`;
    } else return route.abort();
    return route.fulfill({
      contentType: "text/html",
      headers: { "Content-Security-Policy": "frame-ancestors https://www.twitch.tv" },
      body
    });
  });
  async function openPopup(target = page) {
    const popup = await context.newPage();
    await target.bringToFront();
    await popup.goto(`chrome-extension://${id}/popup.html`);
    await popup.locator("form:not([inert])").waitFor();
    await popup.bringToFront();
    return popup;
  }
  return { context, page, openPopup, players, searches };
}

const player = (viewer, name) => viewer.locator(`iframe[src*="channel=${name}"]`);
const loaded = frame => frame.contentFrame().getByText("Mock Twitch").waitFor();

test("Double Watch on simulated Twitch pages", async t => {
  const { context, page, openPopup, players, searches } = await setup(t);
  await t.test("ordinary Browse and invalid viewer links stay untouched", async () => {
    for (const url of [directory + "?double-watch=1#alpha/bad!", directory]) {
      await page.goto(url);
      assert.equal(await page.locator("p").innerText(), "Mock Twitch");
      assert.equal(await page.locator("iframe").count(), 0);
    }
  });

  const popup = await openPopup();
  await popup.fill("#first", twitch + "/Alpha?ref=home");
  await t.test("popup search offers local and remote profiles before submission", async () => {
    assert.ok(await popup.isChecked("#online"));
    const input = popup.locator("#second");
    const list = popup.getByRole("listbox");
    await input.fill("summ");
    await list.getByRole("option").filter({ hasText: /summit1g/i }).click();
    assert.equal(await input.inputValue(), "summit1g");
    await input.fill("plumot");
    const option = list.getByRole("option").filter({ hasText: /plumotter/i });
    await option.waitFor();
    assert.ok(searches.some(body => body.includes("plumot")));
    await option.locator("img").evaluate(img => img.decode());
    await input.press("ArrowDown");
    await input.press("Enter");
    assert.equal(await input.inputValue(), "plumotter");
    assert.ok(await list.isHidden());
    await popup.locator(".field:has(#second) .dw-avatar img").waitFor();
    assert.equal(context.pages().length, 2);
  });
  await t.test("a full list of suggestions fits the toolbar popup", async () => {
    const width = await popup.locator("body").evaluate(body => body.offsetWidth);
    await popup.setViewportSize({ width, height: 600 });
    await popup.fill("#second", "s");
    const results = popup.getByRole("listbox");
    await results.getByRole("option").nth(3).waitFor();
    const height = await popup.locator("body").evaluate(body => body.scrollHeight);
    assert.ok(height <= 600, `Popup is ${height}px tall`);
    for (const element of [popup.locator("body"), results]) {
      assert.ok(await element.evaluate(el => el.scrollWidth <= el.clientWidth));
    }
    await popup.press("#second", "Escape");
  });
  await t.test("foreign links and duplicate channels are rejected", async () => {
    for (const invalid of ["https://example.org/beta", directory, "@ALPHA"]) {
      await popup.fill("#second", invalid);
      await popup.press("#second", "Enter");
      await popup.locator('#second[aria-invalid="true"]').waitFor();
      assert.equal(context.pages().length, 2);
    }
  });

  await popup.fill("#second", "@beta");
  const created = context.waitForEvent("page");
  await submitAndClose(popup, "#second");
  const viewer = await created;
  const alpha = player(viewer, "alpha");
  const beta = player(viewer, "beta");
  await Promise.all([loaded(alpha), loaded(beta)]);
  assert.equal(viewer.url(), viewerUrl);
  assert.equal(page.url(), directory);
  assert.equal(players.length, 2);
  for (const { searchParams } of players) {
    assert.equal(searchParams.get("parent"), "www.twitch.tv");
    assert.equal(searchParams.get("autoplay"), "true");
    assert.equal(searchParams.get("muted"), "true");
  }

  await t.test("mixer sends each player its own volume, mute and solo commands", async () => {
    const strips = viewer.locator("#mixer .strip");
    const range = strips.first().locator('input[type="range"]');
    const frame = name => viewer.frames().find(f => f.url().includes("channel=" + name));
    const first = frame("alpha"), second = frame("beta");
    async function expectCommands(stream, ...expected) {
      await stream.waitForFunction(n => window.commands.length >= n, expected.length);
      assert.deepEqual(await stream.evaluate(() => window.commands.splice(0)), expected);
    }

    await range.fill("48");
    await expectCommands(first, [11, 0.48], [10, false]);
    await range.fill("0");
    await expectCommands(first, [10, true]);
    await strips.first().locator(".mute").click();
    await expectCommands(first, [10, false]);
    assert.deepEqual(await second.evaluate(() => window.commands), []);
    await strips.last().locator(".solo").click();
    await expectCommands(first, [10, true]);
    await expectCommands(second, [10, false]);

    await first.evaluate(() => window.nativeChange({ volume: 0.73, muted: false }));
    await viewer.waitForFunction(() => document.querySelector('#mixer .strip input[type="range"]').value === "73");
    await viewer.evaluate(() => {
      const data = {
        namespace: "twitch-embed-player-proxy", eventName: "UPDATE_STATE",
        params: { volume: 0.99, muted: false }
      };
      const source = document.querySelector("iframe.player").contentWindow;
      window.dispatchEvent(new MessageEvent("message", { data, source, origin: location.origin }));
      window.dispatchEvent(new MessageEvent("message", { data, source: window, origin: "https://player.twitch.tv" }));
    });
    assert.equal(await range.inputValue(), "73");
    await viewer.click("#swap");
    assert.ok((await strips.last().boundingBox()).y < (await strips.first().boundingBox()).y);
    await range.fill("32");
    await expectCommands(first, [11, 0.32], [10, false]);
    assert.deepEqual(await second.evaluate(() => window.commands), []);
    await viewer.click("#swap");
    assert.equal(players.length, 2);
  });

  const divider = viewer.getByRole("separator", { name: "Resize streams" });
  const width = async frame => (await frame.boundingBox()).width;
  await t.test("drag, keyboard resize, equalize, stack and swap keep both players mounted", async () => {
    await viewer.click("#side");
    const before = await width(alpha);
    const box = await divider.boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await viewer.mouse.move(x, y);
    await viewer.mouse.down();
    await viewer.mouse.move(x + 120, y, { steps: 6 });
    await viewer.mouse.up();
    assert.ok(await width(alpha) > before + 80);
    await viewer.click("#equal");
    assert.ok(Math.abs(await width(alpha) - await width(beta)) < 2);
    await divider.press("ArrowRight");
    assert.ok(await width(alpha) > await width(beta));
    await viewer.click("#stack");
    assert.ok((await alpha.boundingBox()).y < (await beta.boundingBox()).y);
    assert.equal(await viewer.getByRole("slider", { name: /alpha/i }).getAttribute("aria-orientation"), "horizontal");
    await viewer.click("#swap");
    assert.ok((await alpha.boundingBox()).y > (await beta.boundingBox()).y);
    assert.equal(players.length, 2);
  });

  await t.test("both chats can open independently and layout survives reload", async () => {
    const toggles = viewer.locator(".chat-toggle");
    const chats = viewer.locator('iframe[src*="/chat?"]');
    await toggles.first().click();
    await loaded(chats.first());
    await toggles.last().click();
    await loaded(chats.last());
    assert.equal(await chats.count(), 2);
    for (const frame of [alpha, beta]) {
      const { width, height } = await frame.boundingBox();
      assert.ok(width >= 400 && height >= 300);
    }
    await toggles.first().click();
    assert.equal(await chats.count(), 1);
    assert.equal(players.length, 2);
    await viewer.reload({ waitUntil: "commit" });
    await Promise.all([loaded(alpha), loaded(beta), loaded(chats.first())]);
    assert.ok((await alpha.boundingBox()).y > (await beta.boundingBox()).y);
  });

  await t.test("changing one channel from the popup only replaces its player", async () => {
    const pop = await openPopup(viewer);
    const change = await pop.inputValue("#first") === "alpha" ? "#second" : "#first";
    assert.equal(await pop.inputValue(change), "beta");
    const before = players.length;
    await pop.fill(change, "omega");
    await submitAndClose(pop, change);
    await loaded(player(viewer, "omega"));
    assert.equal(players.length, before + 1);
    assert.equal(await alpha.count(), 1);
  });

  await t.test("each chat can be resized, reset and kept clear of the second video", async () => {
    const before = players.length;
    const grip = viewer.locator(".grip");
    const chat = viewer.locator(".chat");
    const initial = await width(chat);
    await grip.press("ArrowLeft");
    assert.equal(await width(chat), initial + 24);
    await viewer.click("#side");
    const height = async () => (await chat.boundingBox()).height;
    const original = await height();
    await grip.press("ArrowUp");
    assert.equal(await height(), original + 24);
    await grip.dblclick();
    assert.equal(await height(), original);
    await viewer.click("#stack");
    assert.equal(await width(chat), initial + 24);
    await divider.press("ArrowDown");
    await viewer.setViewportSize({ width: 540, height: 900 });
    await viewer.waitForFunction(() => document.querySelector("#side").disabled);
    await divider.press("ArrowDown");
    const { y, height: h } = await chat.boundingBox();
    const lower = await alpha.boundingBox();
    const upper = await player(viewer, "omega").boundingBox();
    assert.ok(y + h <= lower.y && upper.y + upper.height <= y);
    assert.ok(lower.height >= 300 && upper.height >= 300);
    await viewer.setViewportSize({ width: 1540, height: 980 });
    await viewer.click("#side");
    assert.equal(players.length, before);
  });

  await t.test("inline editing preserves the other stream and rejects duplicates", async () => {
    const panel = viewer.getByRole("region", { name: "omega" });
    const before = players.length;
    await panel.locator(".edit").click();
    const input = panel.getByRole("combobox");
    await input.fill("@Alpha");
    await input.press("Enter");
    assert.ok(await input.evaluate(field => !field.validity.valid));
    await input.fill("https://m.twitch.tv/New_Name/");
    await input.press("Enter");
    await loaded(player(viewer, "new_name"));
    await loaded(viewer.locator('iframe[src*="/embed/new_name/chat"]'));
    assert.equal(await alpha.count(), 1);
    assert.equal(players.length, before + 1);
  });

  await t.test("selecting a search result inline replaces just that channel and its chat", async () => {
    const panel = viewer.getByRole("region", { name: "new_name" });
    const before = players.length;
    await panel.locator(".edit").click();
    const input = panel.getByRole("combobox");
    await input.fill("cloudf");
    await viewer.getByRole("listbox").getByRole("option").filter({ hasText: /cloudfinch/i }).waitFor();
    await input.press("ArrowDown");
    await input.press("Enter");
    await loaded(player(viewer, "cloudfinch"));
    await loaded(viewer.locator('iframe[src*="/embed/cloudfinch/chat"]'));
    assert.equal(players.length, before + 1);
    assert.equal(await alpha.count(), 1);
  });

  await t.test("a channel tab is prefilled and reused", async () => {
    await page.goto(twitch + "/gamma");
    const pop = await openPopup();
    assert.equal(await pop.inputValue("#first"), "gamma");
    await pop.fill("#second", "delta");
    await submitAndClose(pop, "#second");
    await loaded(player(page, "gamma"));
    await loaded(player(page, "delta"));
  });

  await t.test("clicking submit with suggestions open keeps the button under the pointer", async () => {
    const pop = await openPopup(page);
    await pop.fill("#second", "@zackrawrr");
    await pop.getByRole("listbox").getByRole("option", { name: /zackrawrr/i }).waitFor();
    const before = players.length;
    await Promise.all([pop.waitForEvent("close"), pop.locator('button[type="submit"]').click()]);
    await loaded(player(page, "zackrawrr"));
    assert.equal(await player(page, "gamma").count(), 1);
    assert.equal(players.length, before + 1);
  });

  await t.test("links stay out of 7TV and local suggestions still work with online search off", async () => {
    const pop = await openPopup(page);
    const before = searches.length;
    await pop.fill("#first", twitch + "/somechannel?ref=example");
    await pop.waitForTimeout(360);
    assert.equal(searches.length, before);
    await pop.uncheck("#online");
    await pop.fill("#first", "summ");
    await pop.getByRole("option", { name: /summit1g/i }).waitFor();
    await pop.waitForTimeout(360);
    assert.equal(searches.length, before);
    await pop.close();
    const reopened = await openPopup(page);
    assert.equal(await reopened.isChecked("#online"), false);
    await reopened.close();
  });
});

test("leaving split view keeps the saved pair", async t => {
  const { context, page, openPopup, players } = await setup(t);
  async function openPair() {
    await page.goto(viewerUrl, { waitUntil: "commit" });
    await Promise.all([loaded(player(page, "alpha")), loaded(player(page, "beta"))]);
  }
  async function checkExit(login, saved) {
    await page.waitForURL(twitch + "/" + login);
    assert.equal(await page.locator("iframe").count(), 0);
    assert.equal(context.pages().length, 1);
    const pop = await openPopup();
    assert.equal(await pop.inputValue("#first"), login);
    assert.equal(await pop.inputValue("#second"), saved.find(name => name !== login));
    assert.deepEqual(await pop.evaluate(async () => (await chrome.storage.local.get("pair")).pair), saved);
    // On a normal Twitch channel, a single field must still be rejected.
    await pop.fill("#second", "");
    await pop.press("#second", "Enter");
    await pop.locator('#second[aria-invalid="true"]').waitFor();
    assert.equal(page.url(), twitch + "/" + login);
    await pop.close();
  }

  await t.test("Exit split follows visual order and Escape leaves both players running", async () => {
    await openPair();
    const frames = page.frames().filter(f => f.url().startsWith("https://player.twitch.tv/"));
    const menu = page.locator("#exit-options:popover-open");
    const links = menu.locator("a");
    async function showChoices(names) {
      await page.click("#exit-split");
      await menu.waitFor();
      assert.deepEqual(await links.evaluateAll(items => items.map(a => a.href)), names.map(name => twitch + "/" + name));
      for (const [i, name] of names.entries()) assert.match(await links.nth(i).innerText(), new RegExp(name, "i"));
    }
    await showChoices(["alpha", "beta"]);
    await page.keyboard.press("Escape");
    await menu.waitFor({ state: "hidden" });
    assert.equal(page.url(), viewerUrl);
    await page.click("#swap");
    await page.setViewportSize({ width: 400, height: 900 });
    await page.locator("#side:disabled").waitFor({ state: "attached" });
    assert.ok(await page.locator("header").evaluate(header =>
      header.scrollWidth <= header.clientWidth && header.getBoundingClientRect().right <= innerWidth));
    assert.ok((await player(page, "beta").boundingBox()).y < (await player(page, "alpha").boundingBox()).y);
    await showChoices(["beta", "alpha"]);
    assert.ok(frames.every(frame => !frame.isDetached()));
    assert.equal(players.length, 2);
    await links.last().click();
    await checkExit("alpha", ["beta", "alpha"]);
  });

  for (const [slot, keep] of [["first", "beta"], ["second", "alpha"]]) {
    await t.test(`clearing the ${slot} field offers single-channel playback only inside a viewer`, async () => {
      await openPair();
      const pop = await openPopup();
      await pop.fill("#" + slot, "bad!name");
      await pop.press("#" + slot, "Enter");
      await pop.locator(`#${slot}[aria-invalid="true"]`).waitFor();
      assert.equal(page.url(), viewerUrl);
      await pop.click(`.field:has(#${slot}) .clear-channel`);
      const button = pop.getByRole("button", { name: "Watch " + keep + " only", exact: true });
      await Promise.all([pop.waitForEvent("close"), button.click()]);
      await checkExit(keep, ["alpha", "beta"]);
    });
  }
});

test("favorites in a fresh browser profile", async t => {
  const { context, page, openPopup, players } = await setup(t);
  const checks = [];
  const statusURL = "https://api.ivr.fi/v2/twitch/user?*";
  await context.route(statusURL, route => {
    const headers = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET" };
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    const names = new URL(route.request().url()).searchParams.get("login").split(",");
    checks.push(...names);
    const json = names.filter(name => name !== "unknown").map(login => ({
      login, displayName: login, logo: avatar,
      stream: login === "alpha" ? { type: "live", game: { displayName: "World of Warcraft" }, viewersCount: 1234 } : null
    }));
    return route.fulfill({ headers, json });
  });
  const row = (surface, login) => surface.locator(`#favorites .favorite-row[data-login="${login}"]`);
  async function assign(surface, login, slot) {
    if (!await surface.isVisible("#favorites")) await surface.click("#favorites-toggle");
    await row(surface, login).locator(`.assign[data-slot="${slot}"]`).click();
  }
  await page.goto(directory);

  await t.test("both popup stars recognize the same channel without a live lookup", async () => {
    const pop = await openPopup();
    const stars = pop.locator(".field .favorite-star");
    await pop.fill("#first", twitch + "/Alpha");
    await stars.first().click();
    await pop.fill("#second", "@ALPHA");
    await pop.locator('.field:has(#second) .favorite-star[aria-pressed="true"]').waitFor();
    for (const login of ["beta", "unknown"]) {
      await pop.fill("#second", login);
      await stars.last().click();
      await pop.locator('.field:has(#second) .favorite-star[aria-pressed="true"]').waitFor();
    }
    assert.deepEqual(checks, []);
    await pop.close();
  });

  const popup = await openPopup();
  await t.test("reopening favorites distinguishes live, offline and unlisted channels", async () => {
    await popup.click("#favorites-toggle");
    assert.ok(await popup.isChecked("#live-details"));
    await row(popup, "alpha").getByText(/World of Warcraft/).waitFor();
    const rows = popup.locator("#favorites .favorite-row");
    assert.equal(await rows.count(), 3);
    assert.equal(await rows.first().getAttribute("data-login"), "alpha");
    assert.deepEqual(checks.toSorted(), ["alpha", "beta", "unknown"]);
    assert.match(await row(popup, "alpha").innerText(), /1[,\s]?234|1\.2k/i);
    assert.match(await row(popup, "beta").innerText(), /offline/i);
    assert.match(await row(popup, "unknown").innerText(), /unavailable/i);
  });

  await t.test("a failed refresh never labels a channel offline and a retry recovers", async () => {
    await context.route(statusURL, route => route.abort(), { times: 1 });
    await popup.click(".fav-refresh");
    await row(popup, "alpha").getByText(/unavailable/i).waitFor();
    assert.match(await row(popup, "beta").innerText(), /unavailable/i);
    await popup.click(".fav-refresh");
    await row(popup, "alpha").getByText(/World of Warcraft/).waitFor();
  });

  await t.test("assigning favorites in the popup fills each slot without submitting", async () => {
    await assign(popup, "alpha", 0);
    assert.ok(await row(popup, "alpha").locator('.assign[data-slot="1"]').isDisabled());
    await assign(popup, "beta", 1);
    if (await popup.isVisible("#favorites")) await popup.click("#favorites-toggle");
    assert.equal(await popup.inputValue("#first"), "alpha");
    assert.equal(await popup.inputValue("#second"), "beta");
    assert.equal(players.length, 0);
  });

  const created = context.waitForEvent("page");
  await submitAndClose(popup, "#second");
  const viewer = await created;
  await Promise.all([loaded(player(viewer, "alpha")), loaded(player(viewer, "beta"))]);
  await t.test("viewer stars persist and an assignment replaces only the selected stream", async () => {
    const beta = viewer.getByRole("region", { name: "beta" });
    await beta.locator('.favorite-star[aria-pressed="true"]').click();
    await beta.locator('.favorite-star[aria-pressed="false"]').waitFor();
    await viewer.click("#favorites-toggle");
    await row(viewer, "alpha").getByText(/World of Warcraft/).waitFor();
    assert.equal(await row(viewer, "beta").count(), 0);
    await assign(viewer, "unknown", 1);
    await loaded(player(viewer, "unknown"));
    assert.ok(viewer.url().endsWith("#alpha/unknown"));
    assert.equal(players.length, 3);
  });

  await t.test("row removal and disabling live checks both survive reopening", async () => {
    const pop = await openPopup(viewer);
    await pop.click("#favorites-toggle");
    await row(pop, "alpha").getByText(/World of Warcraft/).waitFor();
    assert.equal(await row(pop, "beta").count(), 0);
    await pop.uncheck("#live-details");
    await row(pop, "unknown").locator(".favorite-star").click();
    await row(pop, "unknown").waitFor({ state: "detached" });
    await pop.close();
    const before = checks.length;
    const reopened = await openPopup(viewer);
    await reopened.click("#favorites-toggle");
    await row(reopened, "alpha").waitFor();
    assert.equal(await reopened.isChecked("#live-details"), false);
    assert.equal(await reopened.locator(".favorite-row").count(), 1);
    assert.equal(checks.length, before);
    await reopened.close();
  });

  await t.test("swap and clear keep the active channel, saved profiles and stars in sync", async () => {
    await page.goto(twitch + "/gamma");
    const pop = await openPopup();
    const first = pop.locator(".field:has(#first)");
    const second = pop.locator(".field:has(#second)");
    const values = () => pop.locator("#first, #second").evaluateAll(fields => fields.map(field => field.value));
    const stars = () => pop.locator(".field .favorite-star").evaluateAll(buttons => buttons.map(b => b.ariaPressed));
    assert.deepEqual(await values(), ["gamma", "alpha"]);
    await first.locator(".dw-avatar img").waitFor();
    await second.locator(".dw-avatar img").waitFor();
    assert.deepEqual(await stars(), ["false", "true"]);
    await pop.click("#swap-fields");
    assert.deepEqual(await values(), ["alpha", "gamma"]);
    assert.deepEqual(await stars(), ["true", "false"]);
    await first.locator(".clear-channel").click();
    assert.deepEqual(await values(), ["", "gamma"]);
    assert.ok(await pop.locator("#first:focus").count());
    assert.equal(await first.locator(".dw-avatar img").count(), 0);
    assert.ok(await first.locator(".favorite-star").isDisabled());
    await assign(pop, "alpha", 0);
    await pop.click("#favorites-toggle");
    await first.locator(".dw-avatar img").waitFor();
    assert.deepEqual(await values(), ["alpha", "gamma"]);
    assert.deepEqual(await stars(), ["true", "false"]);
  });
});
