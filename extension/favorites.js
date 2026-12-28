// Shared by the toolbar picker and the viewer. Only an open list checks status.
DoubleWatch.favorites = ({pair, choose}) => {
  const panel = document.getElementById("favorites");
  const toggle = document.getElementById("favorites-toggle");
  const setup = document.getElementById("setup");
  const store = chrome.storage.local;
  const starIcon = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m12 3 2.9 5.9 6.5 1-4.7 4.5 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5-4.7-4.5 6.5-1z"/></svg>';
  function showToggle(open) {
    const back = open && setup;
    const icon = back ? '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20 12H4m7-7-7 7 7 7"/></svg>' : starIcon;
    const label = back ? "Back" : "Favorites";
    toggle.innerHTML = icon + "<span>" + label + "</span>";
    toggle.setAttribute("aria-label", back ? "Back to channels" : label);
    toggle.setAttribute("aria-expanded", open);
  }
  showToggle(false);
  toggle.setAttribute("aria-controls", panel.id);
  panel.innerHTML = `
    <div class="fav-tools">
      <strong>Favorites</strong>
      <span class="fav-count" aria-live="polite"></span>
      <button type="button" class="fav-refresh" aria-label="Refresh live status" title="Refresh live status">
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20 9a8 8 0 1 0 0 6m0-12v6h-6"/></svg>
      </button>
    </div>
    <div class="fav-slots"></div>
    <div class="fav-list" role="list" aria-label="Saved streamers"></div>
    <p class="fav-empty">No favorites yet. Select the star next to a channel name to save it here.</p>
    <div class="fav-foot">
      <label title="Send favorite usernames to IVR to see live games and viewer counts">
        <input id="live-details" type="checkbox" role="switch"> Live details via IVR
      </label>
      <span class="fav-info"></span>
    </div>`;
  const list = panel.querySelector(".fav-list");
  const slots = panel.querySelector(".fav-slots");
  const info = panel.querySelector(".fav-info");
  const count = panel.querySelector(".fav-count");
  const empty = panel.querySelector(".fav-empty");
  const refresh = panel.querySelector(".fav-refresh");
  const live = panel.querySelector("#live-details");
  const stars = new Map();
  const data = new Map();
  const compact = new Intl.NumberFormat("en", {notation:"compact", maximumFractionDigits:1});
  let names = [];
  let interval, request;
  let previousPair = "";
  let write = Promise.resolve();

  const clean = values => [...new Set(values.filter(name => name && DoubleWatch.channel(name) === name))];
  const ready = store.get({favorites: [], liveDetails: true}).then(saved => {
    names = clean(saved.favorites);
    live.checked = saved.liveDetails;
    sync();
  });

  function change(name) {
    if (!name || name !== DoubleWatch.channel(name)) return;
    write = write.then(async () => {
      const current = clean((await store.get({favorites: []})).favorites);
      const next = current.includes(name) ? current.filter(item => item !== name) : [name, ...current];
      await store.set({favorites: next});
    }).catch(() => { info.textContent = "Couldn’t save. Try again."; });
  }

  function paintStar(button, name) {
    const saved = names.includes(name);
    button.disabled = !name;
    button.setAttribute("aria-pressed", saved);
    button.title = !name ? "Enter a channel to favorite it" :
      saved ? "Remove " + name + " from favorites" : "Add " + name + " to favorites";
    button.setAttribute("aria-label", button.title);
  }
  function star(button, login) {
    button.innerHTML = starIcon;
    stars.set(button, login);
    button.onclick = () => change(login());
    paintStar(button, login());
  }

  function sync() {
    for (const [button, login] of stars) paintStar(button, login());
    if (!panel.hidden && previousPair !== pair().join("/")) render();
  }

  function render() {
    if (panel.hidden) return;
    const current = pair();
    previousPair = current.join("/");
    const focused = document.activeElement;
    const focusName = focused.closest(".favorite-row")?.dataset.login;
    const focusSlot = focused.dataset.slot;
    const position = list.scrollTop;
    const sorted = [...names].sort((a,b) => Number(!!data.get(b)?.live) - Number(!!data.get(a)?.live));
    const onAir = sorted.filter(login => data.get(login)?.live).length;
    const showLiveCount = live.checked && !request && names.some(login => data.get(login)?.live != null);
    count.textContent = names.length ? (showLiveCount ? onAir + " live · " : "") + names.length + " saved" : "";
    empty.hidden = !!names.length;
    slots.hidden = !names.length;
    refresh.disabled = !names.length || !live.checked || !!request;
    slots.replaceChildren();
    for (let i = 0; i < 2; i++) {
      const slot = document.createElement("span");
      const label = current[i] || "Choose a channel";
      slot.textContent = (i + 1) + " · " + label;
      slot.title = "Player " + (i + 1) + " · " + label;
      slots.append(slot);
    }
    const rows = document.createDocumentFragment();
    let nextFocus;
    for (const login of sorted) {
      const item = data.get(login);
      const row = document.createElement("div");
      row.setAttribute("role", "listitem");
      row.className = "favorite-row";
      row.dataset.login = login;
      row.innerHTML = `
        <div class="fav-description">
          <div class="fav-name"><strong></strong><span></span></div>
          <div class="fav-game"></div>
        </div>
        <button type="button" class="assign" data-slot="0">1</button>
        <button type="button" class="assign" data-slot="1">2</button>
        <button type="button" class="favorite-star"></button>`;
      row.prepend(DoubleWatch.avatar(login, item?.photo));
      const title = row.querySelector("strong");
      title.textContent = item?.display || login;
      title.title = login;
      const game = row.querySelector(".fav-game");
      if (item?.live) {
        row.classList.add("on-air");
        row.querySelector(".fav-name span").textContent = "LIVE";
        const viewers = item.viewers == null ? "" : " · " + compact.format(item.viewers) + " viewers";
        game.textContent = item.game + viewers;
        game.title = item.game + viewers;
      } else {
        game.textContent = !live.checked ? "Favorite" : item?.live === false ? "Offline" :
          !item && request ? "Checking…" : "Status unavailable";
      }
      for (const button of row.querySelectorAll(".assign")) {
        const i = Number(button.dataset.slot);
        button.title = current[i] === login ? login + " in player " + (i+1) :
          current[1-i] === login ? "Already selected in the other player" : "Watch " + login + " in player " + (i+1);
        button.setAttribute("aria-label", button.title);
        button.setAttribute("aria-pressed", current[i] === login);
        button.disabled = current.includes(login);
        button.onclick = () => {
          choose(i, login);
          sync();
        };
      }
      const remove = row.querySelector(".favorite-star");
      remove.innerHTML = starIcon;
      paintStar(remove, login);
      remove.onclick = () => change(login);
      if (login === focusName) nextFocus = focusSlot ? row.querySelectorAll(".assign")[Number(focusSlot)] : remove;
      rows.append(row);
    }
    list.replaceChildren(rows);
    list.scrollTop = position;
    if (focusName) (nextFocus?.disabled ? toggle : nextFocus || toggle).focus({preventScroll:true});
    info.textContent = !names.length || !live.checked ? "" : request ? "Checking…" :
      names.some(name => data.get(name)?.live == null) ? "Some data unavailable" : "Live first";
  }

  // Missing accounts, unexpected replies and failed requests are never classified as offline.
  function readUser(user) {
    const display = typeof user.displayName === "string" && user.displayName.toLowerCase() === user.login.toLowerCase()
      ? user.displayName : "";
    const stream = user.stream;
    const live = stream === null ? false : stream?.type === "live" ? true : null;
    return {
      display, live, photo: user.logo,
      game: String(stream?.game?.displayName || stream?.game?.name || "Uncategorized").slice(0,120),
      viewers: Number.isSafeInteger(stream?.viewersCount) && stream.viewersCount >= 0 ? stream.viewersCount : null,
      time: Date.now()
    };
  }
  async function check(force = false) {
    await ready;
    if (panel.hidden || !live.checked || document.hidden || !names.length) return;
    const missing = names.filter(login => /^[a-z0-9]/.test(login) &&
      (force || Date.now() - (data.get(login)?.time || 0) > 60000));
    if (!missing.length) return;
    request?.abort();
    const run = request = new AbortController();
    render();
    for (let i = 0; i < missing.length; i += 12) {
      const batch = missing.slice(i, i + 12);
      try {
        const response = await fetch("https://api.ivr.fi/v2/twitch/user?login=" + batch.join(","), {
          credentials: "omit", redirect: "error", referrerPolicy: "no-referrer",
          signal: AbortSignal.any([run.signal, AbortSignal.timeout(7000)])
        });
        if (!response.ok) throw Error("Status unavailable");
        const users = await response.json();
        if (run.signal.aborted) return;
        for (const login of batch) {
          const user = users.find(user => typeof user?.login === "string" && user.login.toLowerCase() === login);
          data.set(login, user ? readUser(user) : {time:Date.now()});
        }
      } catch {
        if (run.signal.aborted) return;
        for (const login of batch) data.set(login, {time:Date.now()});
      }
    }
    if (run === request) {
      request = null;
      render();
    }
  }

  function stop() {
    request?.abort();
    request = null;
    clearInterval(interval);
  }
  function start() {
    stop();
    render();
    if (panel.hidden || !live.checked || document.hidden || !names.length) return;
    check();
    interval = setInterval(() => check(), 90000);
  }
  function close() {
    stop();
    panel.hidden = true;
    list.replaceChildren();
    slots.replaceChildren();
    if (setup) setup.hidden = false;
    showToggle(false);
  }
  toggle.onclick = async () => {
    await ready;
    if (!panel.hidden) return close();
    if (setup) setup.hidden = true;
    panel.hidden = false;
    showToggle(true);
    start();
  };
  document.addEventListener("keydown", event => {
    if (!panel.hidden && event.key === "Escape" && !event.defaultPrevented &&
        event.target.tagName !== "INPUT" && !document.querySelector(":popover-open")) {
      close();
      toggle.focus();
    }
  });
  document.addEventListener("visibilitychange", start);
  refresh.onclick = () => check(true);
  live.onchange = () => store.set({liveDetails: live.checked});
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !(changes.favorites || changes.liveDetails)) return;
    if (changes.favorites) names = clean(changes.favorites.newValue || []);
    if (changes.liveDetails) live.checked = changes.liveDetails.newValue !== false;
    for (const name of data.keys()) if (!live.checked || !names.includes(name)) data.delete(name);
    sync();
    start();
  });
  return { star, sync, close };
};
