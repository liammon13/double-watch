// The same keyboard-accessible picker is used in the popup and the viewer.
(() => {
  const { channel } = DoubleWatch;
  const popular = `summit1g xqc sodapoppin pokimane zackrawrr shroud tarik kaiCenat
    jynxzi caseoh_ hasanabi emiru lirik forsen asmonGold nymn erobb221 mizkif
    ludwig loltyler1 moistcr1tikal criticalrole ninjakiwi ninja
    northernlion cohhcarnage esfandtv knekro ibai auronplay rubius
    elmariana thegrefg spreen gaules alanzoka casimito cellbit
    ohnepixel s1mple fl0m anomaly
    disguisedtoast squeezie gotaga kamet0 zerator papaplatte gronkh montanablack88
    eliasn97 handOfBlood xayoo jankos caedrel thebausffs doublelift
    faker riotgames lec lck lcs esl_csgo esl_dota2 dota2ti
    valorant tenz s0m wirtual rocketleague fortnite clix nickeh30
    nickmercs timthetatman tfue cloakzy nadeshot drlupo symfuhny lyndonfps
    imperialhal sweetdreams aceu iiTzTimmy albralelie nicewigg
    pestily lvndmark glorious_e gingy
    quin69 zizaran raxxanterax maximum venruki pikaboo absterge xaryu
    cdew towelliee snutz savix
    otzdarva thehappyhob luality lilaggy speedgaming dougdoug
    piratesoftware cdawgva ironmouse shylily vedal987 filian
    nmplol extraemily maya qtcinderella valkyrae fuslie sykkuno
    hyoon lilypichu quarterjade jasontheween yourrage fanum
    gothamchess gmhikaru chess botezlive annacramling
    b0aty wooxsolo odablock skill4ltu dyrus twitch twitchgaming twitchdev`
    .toLowerCase().split(/\s+/);
  const pictures = new Map();
  const results = new Map();
  let lastPair = [];
  let favorites = [];
  let online = false;
  let nextId = 0;
  // Results take up space in the form. Keep buttons still between pointerdown
  // and click when a click moves focus out of the search field.
  let pressed = false;
  window.addEventListener("pointerdown", () => { pressed = true; }, true);
  for (const event of ["pointerup", "pointercancel"]) {
    window.addEventListener(event, () => { pressed = false; }, true);
  }
  const ready = chrome.storage.local.get({ online: true, pair: [], favorites: [] }).then(saved => {
    online = saved.online;
    lastPair = saved.pair;
    favorites = saved.favorites;
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes.online) online = changes.online.newValue !== false;
    if (changes.pair) lastPair = changes.pair.newValue || [];
    if (changes.favorites) favorites = changes.favorites.newValue || [];
  });

  function photo(src) {
    return typeof src === "string" &&
      /^https:\/\/static-cdn\.jtvnw\.net\/(?:jtv_user_pictures|user-default-pictures-uv)\/[a-z0-9_./-]+$/i.test(src)
      ? src : "";
  }

  // Fetch public preview metadata only for visible names when the directory
  // didn't supply a Twitch avatar. Never inject markup returned by a website.
  async function profile(login) {
    const response = await fetch("https://www.twitch.tv/" + login, {
      credentials: "omit", redirect: "error", referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(4500)
    });
    if (!response.ok || !response.body) return "";
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let head = "";
    try {
      while (head.length < 32768) {
        const { value, done } = await reader.read();
        if (done) break;
        head += decoder.decode(value, {stream: true});
        for (const [tag] of head.matchAll(/<meta\s[^>]*>/gi)) {
          if (!/\b(?:property|name)=["'](?:og|twitter):image["']/i.test(tag)) continue;
          const url = photo(tag.match(/\bcontent=["']([^"']+)["']/i)?.[1]);
          if (url) return url;
        }
        if (/<\/head>/i.test(head)) break;
      }
    } finally {
      reader.cancel().catch(() => {});
    }
    return "";
  }

  function avatar(login, src = "") {
    const el = document.createElement("span");
    el.className = "dw-avatar";
    el.setAttribute("aria-hidden", "true");
    el.textContent = login[0].toUpperCase();
    setTimeout(async () => {
      if (!el.isConnected) return;
      if (pictures.size >= 100) pictures.delete(pictures.keys().next().value);
      if (photo(src)) pictures.set(login, Promise.resolve(src));
      if (!pictures.has(login)) pictures.set(login, profile(login).catch(() => ""));
      const url = await pictures.get(login);
      if (!url || !el.isConnected) return;
      const image = new Image();
      image.alt = "";
      image.crossOrigin = "anonymous";
      image.referrerPolicy = "no-referrer";
      image.src = url;
      try {
        await image.decode();
        if (el.isConnected) el.replaceChildren(image);
      } catch {
        pictures.delete(login);
      }
    }, src ? 0 : 140);
    return el;
  }

  async function lookup(q, signal) {
    if (results.has(q)) return results.get(q);
    const query = "query Find($q:String!){users(query:$q,limit:12){avatar_url connections{platform username display_name}}}";
    const response = await fetch("https://7tv.io/v3/gql", {
      method: "POST", headers: { "Content-Type": "application/json" },
      credentials: "omit", redirect: "error", referrerPolicy: "no-referrer",
      body: JSON.stringify({query, variables: {q}}), signal
    });
    if (!response.ok) throw Error("Directory unavailable");
    const { data } = await response.json();
    const matches = [];
    for (const user of data.users) {
      for (const account of user.connections ?? []) {
        if (account.platform !== "TWITCH") continue;
        const login = channel(account.username);
        if (!login || !login.startsWith(q)) continue;
        const display = account.display_name;
        const name = typeof display === "string" && display.toLowerCase() === login ? display : login;
        matches.push({login, name, src: photo(user.avatar_url)});
      }
    }
    if (results.size >= 40) results.delete(results.keys().next().value);
    results.set(q, matches);
    return matches;
  }

  function search(input, {exclude, pick}) {
    const list = document.createElement("div");
    list.id = "dw-results-" + nextId++;
    list.className = "dw-results";
    list.hidden = true;
    list.setAttribute("role", "listbox");
    list.setAttribute("aria-label", "Channel suggestions");
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-expanded", "false");
    input.setAttribute("aria-controls", list.id);
    (input.closest(".entry") || input.form).after(list);

    let active = -1;
    let items = [];
    let timer, controller;
    function close() {
      clearTimeout(timer);
      controller?.abort();
      active = -1;
      items = [];
      input.removeAttribute("aria-activedescendant");
      input.setAttribute("aria-expanded", "false");
      list.hidden = true;
      list.replaceChildren();
    }
    function choose(index) {
      input.value = items[index].login;
      input.setCustomValidity("");
      close();
      pick();
    }
    function highlight(index) {
      active = index;
      for (const [i, row] of [...list.children].entries()) row.setAttribute("aria-selected", i === index);
      if (index < 0) return input.removeAttribute("aria-activedescendant");
      const row = list.children[index];
      input.setAttribute("aria-activedescendant", row.id);
      row.scrollIntoView({block: "nearest"});
    }
    function display(query, remote = [], message = "") {
      const current = items[active]?.login;
      const other = exclude();
      const names = new Map();
      for (const login of [...favorites, ...lastPair, ...popular]) {
        if (login.startsWith(query)) names.set(login, {login, name: login});
      }
      for (const item of remote) names.set(item.login, item);
      names.delete(other);
      items = [...names.values()].sort((a,b) => Number(b.login === query) - Number(a.login === query)).slice(0, 6);
      list.replaceChildren();
      for (const [i, item] of items.entries()) {
        const row = document.createElement("div");
        row.id = list.id + "-" + i;
        row.setAttribute("role", "option");
        const label = document.createElement("strong");
        label.textContent = item.name;
        const hint = document.createElement("span");
        hint.textContent = favorites.includes(item.login) ? "Favorite" : lastPair.includes(item.login) ? "Recent" : "↵";
        row.append(avatar(item.login, item.src), label, hint);
        row.onmousedown = e => e.preventDefault();
        row.onclick = () => choose(i);
        list.append(row);
      }
      if (!items.length && message) {
        const note = document.createElement("div");
        note.setAttribute("role","status");
        note.textContent = message;
        list.append(note);
      }
      list.hidden = !list.childElementCount;
      input.setAttribute("aria-expanded", !list.hidden);
      highlight(items.findIndex(item => item.login === current));
    }

    input.addEventListener("input", async () => {
      close();
      const q = input.value.trim().replace(/^@/, "").toLowerCase();
      // Only a short username prefix can be sent. Links and query strings stay local.
      if (!/^[a-z0-9_]{1,25}$/.test(q)) return;
      const request = controller = new AbortController();
      await ready;
      if (request.signal.aborted) return;
      const fetchMore = online && q.length >= 2;
      display(q, [], fetchMore ? "Searching channels…" : "");
      if (!fetchMore) return;
      timer = setTimeout(async () => {
        if (!online || request.signal.aborted) return;
        try {
          const signal = AbortSignal.any([request.signal, AbortSignal.timeout(4500)]);
          const matches = await lookup(q, signal);
          if (!request.signal.aborted && online) display(q, matches, "No suggestions. You can still enter the full username.");
        } catch {
          if (!request.signal.aborted) display(q, [], "Search unavailable. Enter the full username.");
        }
      }, 240);
    });
    input.addEventListener("blur", () => {
      if (!pressed) return close();
      clearTimeout(timer);
      controller?.abort();
      const finish = () => {
        window.removeEventListener("pointerup", finish, true);
        window.removeEventListener("pointercancel", finish, true);
        setTimeout(() => { if (document.activeElement !== input) close(); }, 0);
      };
      window.addEventListener("pointerup", finish, true);
      window.addEventListener("pointercancel", finish, true);
    });
    input.addEventListener("keydown", event => {
      if (list.hidden || event.isComposing) return;
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      } else if (items.length && ["ArrowUp", "ArrowDown"].includes(event.key)) {
        event.preventDefault();
        const move = event.key === "ArrowDown" ? 1 : -1;
        highlight(active < 0 && move < 0 ? items.length - 1 : (active + move + items.length) % items.length);
      } else if (event.key === "Enter" && active >= 0) {
        event.preventDefault();
        choose(active);
      }
    });
    return { close };
  }
  Object.assign(DoubleWatch, {avatar, search});
})();
