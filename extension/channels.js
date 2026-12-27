// Shared by the toolbar and the isolated content script. Never use raw input as a URL.
globalThis.DoubleWatch = (() => {
  const base = "https://www.twitch.tv/directory?double-watch=1";
  const routes = new Set([
    "activate", "bits", "broadcast", "browse", "clip", "clips", "collections", "communities",
    "creatorcamp", "dashboard", "directory", "downloads", "drops", "embed", "friends",
    "inventory", "jobs", "login", "logout", "messages", "moderator", "p", "popout", "products",
    "search", "settings", "signup", "store", "subscriptions", "team", "turbo", "videos", "wallet"
  ]);
  function channel(value) {
    if (typeof value !== "string") return "";
    const text = value.trim();
    const link = /^(?:https?:\/\/)?(?:(?:www|m)\.)?twitch\.tv\/([a-z0-9_]+)\/?(?:[?#].*)?$/i.exec(text);
    const name = (link ? link[1] : text.replace(/^@/, "")).toLowerCase();
    return /^[a-z0-9_]{1,25}$/.test(name) && !routes.has(name) ? name : "";
  }
  function pairFromURL(url) {
    if (!url?.startsWith(base + "#")) return null;
    const names = url.slice(base.length + 1).split("/");
    if (names.length !== 2 || names[0] === names[1]) return null;
    return names.every(name => name && channel(name) === name) ? names : null;
  }
  return { channel, pairFromURL, viewerURL: pair => base + "#" + pair.join("/") };
})();
