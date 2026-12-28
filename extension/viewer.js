(() => {
  const { channel, pairFromURL, viewerURL } = DoubleWatch;
  const pair = pairFromURL(location.href);
  if (!pair || window !== top) return;

  // This route is reserved for the viewer. Stop before Browse starts, avoiding
  // a background Twitch app, extra media and keyboard handlers beneath the players.
  window.stop();
  const root = document.documentElement;
  root.lang = "en";
  root.dataset.doubleWatch = "";
  root.innerHTML = `
    <head><meta name="viewport" content="width=device-width, initial-scale=1"></head>
    <body>
      <svg width="0" height="0" aria-hidden="true" style="position:absolute">
        <symbol id="columns" viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="16" rx="3"/><path d="M12 4v16"/></symbol>
        <symbol id="rows" viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="16" rx="3"/><path d="M2 12h20"/></symbol>
        <symbol id="exchange" viewBox="0 0 24 24"><path d="M4 8h16l-4-4M20 16H4l4 4"/></symbol>
        <symbol id="faders" viewBox="0 0 24 24"><path d="M7 3v3m0 5v10M17 3v10m0 5v3"/><circle cx="7" cy="8.5" r="2.5"/><circle cx="17" cy="15.5" r="2.5"/></symbol>
        <symbol id="expand" viewBox="0 0 24 24"><path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/></symbol>
        <symbol id="shrink" viewBox="0 0 24 24"><path d="M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4"/></symbol>
        <symbol id="message" viewBox="0 0 24 24"><path d="M6 4h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-6l-5 3v-3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z"/><path d="M8 9h8m-8 4h5"/></symbol>
        <symbol id="edit" viewBox="0 0 24 24"><path d="m3 21 5-1L21 7l-4-4L4 16zM14 6l4 4"/></symbol>
        <symbol id="external" viewBox="0 0 24 24"><path d="M6 18 18 6M7 6h11v11"/></symbol>
        <symbol id="leave" viewBox="0 0 24 24"><path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5m5-13 5 5-5 5m5-5H9"/></symbol>
        <symbol id="retry" viewBox="0 0 24 24"><path d="M20 9a8 8 0 1 0 0 6m0-12v6h-6"/></symbol>
        <symbol id="sound" viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3zM16 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/></symbol>
        <symbol id="silent" viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5"/></symbol>
      </svg>
      <header>
        <h1>
          <svg id="mark" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="0 0 128 128">
            <rect x="3" y="12" width="122" height="104" rx="26" fill="#77ebd2"/>
            <path d="M66 12h33a26 26 0 0 1 26 26v52a26 26 0 0 1-26 26H66z" fill="#bba5ff"/>
            <path fill="#181727" d="M24 42q0-6 5-3l29 21q5 4 0 8L29 89q-5 3-5-3zm51 0q0-6 5-3l29 21q5 4 0 8L80 89q-5 3-5-3z"/>
          </svg>
          <span>Double Watch</span>
        </h1>
        <div class="tools">
          <div class="layout" role="group" aria-label="Layout">
            <button id="side" aria-label="Side by side" title="Side by side">
              <svg aria-hidden="true"><use href="#columns"/></svg><span>Side by side</span>
            </button>
            <button id="stack" aria-label="Stacked" title="Stacked">
              <svg aria-hidden="true"><use href="#rows"/></svg><span>Stacked</span>
            </button>
          </div>
          <button id="equal" title="Reset to equal sizes" aria-label="Reset to equal sizes">50 / 50</button>
          <button id="swap" title="Swap streams" aria-label="Swap streams">
            <svg aria-hidden="true"><use href="#exchange"/></svg><span>Swap</span>
          </button>
        </div>
        <div class="actions">
          <button id="mute-all" disabled aria-label="Mute all">
            <svg aria-hidden="true"><use href="#silent"/></svg><span>Mute all</span>
          </button>
          <button id="mixer-toggle" aria-controls="fader-0 fader-1" aria-expanded="true" disabled>
            <svg aria-hidden="true"><use href="#faders"/></svg><span>Hide mixer</span>
          </button>
          <button id="favorites-toggle">Favorites</button>
          <button id="fullscreen" title="Fullscreen" aria-label="Fullscreen">
            <svg aria-hidden="true"><use href="#expand"/></svg>
          </button>
          <button id="exit-split" popovertarget="exit-options" title="Choose one stream to keep watching on Twitch">
            <svg aria-hidden="true"><use href="#leave"/></svg>Exit split
          </button>
        </div>
      </header>
      <div id="exit-options" popover aria-labelledby="exit-label">
        <h2 id="exit-label">Keep watching on Twitch</h2>
        <p>Choose one channel to open in this tab.</p>
        <a rel="noreferrer"><strong></strong><svg aria-hidden="true"><use href="#leave"/></svg></a>
        <a rel="noreferrer"><strong></strong><svg aria-hidden="true"><use href="#leave"/></svg></a>
      </div>
      <div id="workspace">
      <main>
        <div id="mixer" role="group" aria-label="Stream audio">
          <div id="divider" tabindex="0" role="separator" aria-label="Resize streams"></div>
        </div>
      </main>
      <aside id="favorites" aria-label="Favorite channels" hidden></aside>
      </div>
      <template>
        <section>
          <div class="channel">
            <a target="_blank" rel="noopener noreferrer"><span class="portrait"></span><strong></strong><svg aria-hidden="true"><use href="#external"/></svg></a>
            <button type="button" class="favorite-star"></button>
            <button class="edit" title="Change channel" aria-label="Change channel"><svg aria-hidden="true"><use href="#edit"/></svg></button>
            <button class="reload" title="Reload player" aria-label="Reload player"><svg aria-hidden="true"><use href="#retry"/></svg></button>
            <button class="chat-toggle"><svg aria-hidden="true"><use href="#message"/></svg>Chat</button>
          </div>
          <form hidden>
            <input aria-label="Twitch channel" placeholder="Search channels or paste a Twitch link" spellcheck="false" autocomplete="off">
            <button class="apply" type="submit">Watch</button>
            <button class="cancel" type="button">Cancel</button>
          </form>
          <div class="media"></div>
        </section>
      </template>
    </body>`;
  const $ = selector => document.querySelector(selector);
  const favicon = document.createElement("link");
  favicon.rel = "icon";
  favicon.href = "data:image/svg+xml," + encodeURIComponent($("#mark").outerHTML);
  document.head.append(favicon);

  const main = $("main");
  const divider = $("#divider");
  const exitOptions = $("#exit-options");
  // Use visual order here, even after swapping or replacing a player.
  exitOptions.onbeforetoggle = event => {
    if (event.newState !== "open") return;
    exitOptions.querySelectorAll("a").forEach((link, i) => {
      link.href = "https://www.twitch.tv/" + pair[i];
      link.querySelector("strong").textContent = pair[i];
      link.style.setProperty("--accent", panels[i].id === "stream-0" ? "var(--mint)" : "var(--lilac)");
      link.querySelector(".dw-avatar")?.remove();
      link.prepend(DoubleWatch.avatar(pair[i]));
    });
  };
  const storage = chrome.storage.local;
  const panels = pair.map((_, i) => {
    const panel = $("template").content.firstElementChild.cloneNode(true);
    main.append(panel);
    panel.id = "stream-" + i;
    return panel;
  });
  const settings = {
    layout: "side", side: 0.5, stack: 0.5,
    chats: [false, false], chatSizes: [{}, {}]
  };
  const rail = $("#mixer");
  const mixer = DoubleWatch.createMixer(rail, panels, $("#mute-all"));
  const mixerToggle = $("#mixer-toggle");
  function showMixer(visible) {
    main.classList.toggle("mixer-hidden", !visible);
    mixerToggle.setAttribute("aria-expanded", visible);
    mixerToggle.title = visible ? "Hide mixer" : "Show mixer";
    mixerToggle.setAttribute("aria-label", mixerToggle.title);
    mixerToggle.querySelector("span").textContent = mixerToggle.title;
  }
  mixerToggle.onclick = () => {
    const visible = main.classList.contains("mixer-hidden");
    showMixer(visible);
    resize();
    // A resize or swap in another viewer should not overwrite this preference.
    storage.set({ mixerVisible: visible });
  };
  const favorites = DoubleWatch.favorites({
    pair: () => pair,
    choose: (i, name) => {
      const updated = [...pair];
      updated[i] = name;
      setPair(updated);
    }
  });

  function frame(name, chat) {
    const iframe = document.createElement("iframe");
    const parent = location.hostname;
    iframe.className = chat ? "chat" : "player";
    iframe.title = name + (chat ? " chat" : " stream");
    if (chat) {
      iframe.src = `https://www.twitch.tv/embed/${name}/chat?parent=${parent}&darkpopout`;
    } else {
      iframe.allow = "autoplay; fullscreen; picture-in-picture";
      iframe.src = `https://player.twitch.tv/?channel=${name}&parent=${parent}&autoplay=true&muted=true`;
    }
    return iframe;
  }

  function showChat(i) {
    const panel = panels[i];
    const visible = settings.chats[i];
    const button = panel.querySelector(".chat-toggle");
    button.setAttribute("aria-pressed", visible);
    button.title = (visible ? "Hide " : "Show ") + pair[i] + " chat";
    panel.querySelector(".chat")?.remove();
    panel.querySelector(".grip")?.remove();
    if (visible) {
      const grip = document.createElement("div");
      grip.className = "grip";
      grip.tabIndex = 0;
      grip.setAttribute("role", "separator");
      grip.setAttribute("aria-label", "Resize " + pair[i] + " chat");
      panel.querySelector(".media").append(grip, frame(pair[i], true));
      bindDivider(grip, {
        vertical: chatBeside,
        change: delta => {
          const sizes = settings.chatSizes[panels.indexOf(panel)];
          const { dimension, minimum, maximum, size } = measureChat(panel);
          if (delta === null) delete sizes[dimension];
          else sizes[dimension] = Math.max(minimum, Math.min(maximum, size - delta));
          sizeChat(panel);
        }
      });
    }
  }

  function load(i) {
    const panel = panels[i];
    const name = pair[i];
    panel.setAttribute("aria-label", name);
    panel.querySelector("a").href = "https://www.twitch.tv/" + name;
    panel.querySelector("strong").textContent = name;
    panel.querySelector(".portrait").replaceChildren(DoubleWatch.avatar(name));
    panel.querySelector(".media").replaceChildren(frame(name, false));
    mixer.connect(panel, name);
    showChat(i);
  }

  function save() {
    favorites.sync();
    document.title = pair.join(" + ") + " | Double Watch";
    if (location.href !== viewerURL(pair)) history.replaceState(null, "", viewerURL(pair));
    storage.set({ ...settings, pair });
  }

  function setPair(names) {
    if (exitOptions.matches(":popover-open")) exitOptions.hidePopover();
    // Reorder with CSS. Removing and reinserting an iframe would restart playback.
    if (names[0] === pair[1] || names[1] === pair[0]) {
      pair.reverse();
      panels.reverse();
      settings.chats.reverse();
      settings.chatSizes.reverse();
    }
    for (const [i, panel] of panels.entries()) {
      panel.classList.toggle("first", i === 0);
      if (pair[i] !== names[i]) {
        pair[i] = names[i];
        load(i);
      }
    }
    resize();
    save();
  }

  for (const panel of panels) {
    const row = panel.querySelector(".channel");
    const edit = panel.querySelector(".edit");
    const form = panel.querySelector("form");
    const input = form.querySelector("input");
    const index = () => panels.indexOf(panel);
    favorites.star(panel.querySelector(".favorite-star"), () => pair[index()]);
    const search = DoubleWatch.search(input, {
      exclude: () => pair[1 - index()],
      pick: () => form.requestSubmit()
    });
    const cancel = () => {
      search.close();
      form.hidden = true;
      row.hidden = false;
      input.setCustomValidity("");
      edit.focus();
    };
    edit.onclick = () => {
      row.hidden = true;
      form.hidden = false;
      input.value = pair[index()];
      input.select();
    };
    panel.querySelector(".cancel").onclick = cancel;
    input.onkeydown = event => { if (event.key === "Escape" && !event.defaultPrevented) cancel(); };
    input.oninput = () => input.setCustomValidity("");
    form.onsubmit = event => {
      event.preventDefault();
      const names = [...pair];
      names[index()] = channel(input.value);
      if (!names[index()] || names[0] === names[1]) {
        input.setCustomValidity(!names[index()] ? "Enter a Twitch channel." : "Choose two different channels.");
        return input.reportValidity();
      }
      cancel();
      setPair(names);
    };
    panel.querySelector(".reload").onclick = () => {
      panel.querySelector(".player").replaceWith(frame(pair[index()], false));
      mixer.connect(panel, pair[index()]);
    };
    panel.querySelector(".chat-toggle").onclick = () => {
      const i = index();
      settings.chats[i] = !settings.chats[i];
      showChat(i);
      resize();
      save();
    };
  }

  const chatBeside = () => stacked && matchMedia("(min-width: 720px)").matches;
  function measureChat(panel) {
    const beside = chatBeside();
    const dimension = beside ? "width" : "height";
    const media = panel.querySelector(".media");
    const space = media.getBoundingClientRect()[dimension] - 12;
    const size = media.querySelector(".chat").getBoundingClientRect()[dimension];
    return { dimension, size, minimum: beside ? 280 : 210, maximum: space - (beside ? 400 : 300) };
  }

  function sizeChat(panel) {
    const grip = panel.querySelector(".grip");
    if (!grip) return;
    const chat = panel.querySelector(".chat");
    const dimension = chatBeside() ? "width" : "height";
    const preference = settings.chatSizes[panels.indexOf(panel)][dimension];
    grip.setAttribute("aria-orientation", chatBeside() ? "vertical" : "horizontal");
    chat.classList.toggle("custom", !!preference);
    if (preference) chat.style.setProperty("--size", preference + "px");
    else chat.style.removeProperty("--size");
    const { minimum, maximum, size } = measureChat(panel);
    grip.setAttribute("aria-valuemin", minimum);
    grip.setAttribute("aria-valuemax", Math.round(maximum));
    grip.setAttribute("aria-valuenow", Math.round(size));
    grip.setAttribute("aria-valuetext", Math.round(size) + " pixels");
  }

  // Measure the actual available space. Keep the requested ratio across window
  // resizes even if one of the players temporarily hits Twitch's minimum size.
  let stacked, available, minimum;
  function resize() {
    const sideWidth = parseFloat(getComputedStyle(main).getPropertyValue("--mixer-width"));
    const narrow = main.clientWidth < 2 * 400 + sideWidth;
    stacked = settings.layout === "stack" || narrow;
    main.classList.toggle("stack", stacked);
    mixer.arrange(panels[0], stacked);
    $("#side").disabled = narrow;
    $("#side").title = narrow ? "Widen the window to put streams side by side" : "Side by side";
    $("#side").setAttribute("aria-pressed", !stacked);
    $("#stack").setAttribute("aria-pressed", stacked);
    divider.setAttribute("aria-orientation", stacked ? "horizontal" : "vertical");
    divider.setAttribute("aria-controls", panels[0].id);
    available = stacked ? main.clientHeight - rail.offsetHeight : main.clientWidth - rail.offsetWidth;
    minimum = stacked ? parseFloat(getComputedStyle(panels[0]).minHeight) : 400;
    draw();
  }

  const clamp = value => Math.max(minimum, Math.min(available - minimum, value));
  const axis = () => stacked ? "stack" : "side";
  function draw() {
    const size = clamp(available * settings[axis()]);
    const percent = Math.round(size / available * 100);
    main.style.setProperty("--first", size + "px");
    divider.setAttribute("aria-valuemin", Math.round(minimum / available * 100));
    divider.setAttribute("aria-valuemax", Math.round((available - minimum) / available * 100));
    divider.setAttribute("aria-valuenow", percent);
    divider.setAttribute("aria-valuetext", percent + "% for " + pair[0]);
    $("#equal").textContent = percent + " / " + (100 - percent);
    panels.forEach(sizeChat);
  }

  function adjust(value) {
    settings[axis()] = clamp(value) / available;
    draw();
  }
  function equalize() {
    settings[axis()] = 0.5;
    draw();
  }
  function bindDivider(handle, { vertical, change }) {
    handle.title = "Drag or use arrow keys to resize. Double-click to reset.";
    handle.onpointerdown = event => {
      if (event.button !== 0 || !event.isPrimary) return;
      handle.setPointerCapture(event.pointerId);
      main.classList.add("dragging");
      main.style.cursor = vertical() ? "col-resize" : "row-resize";
    };
    handle.onpointermove = event => {
      if (!handle.hasPointerCapture(event.pointerId)) return;
      const rect = handle.getBoundingClientRect();
      const delta = vertical() ? event.clientX - rect.left - rect.width / 2
        : event.clientY - rect.top - rect.height / 2;
      change(delta);
    };
    handle.onlostpointercapture = () => {
      main.classList.remove("dragging");
      main.style.cursor = "";
      save();
    };
    handle.ondblclick = () => {
      change(null);
      save();
    };
    handle.onkeydown = event => {
      const keys = vertical() ? ["ArrowLeft", "ArrowRight"] : ["ArrowUp", "ArrowDown"];
      if (event.key === "Enter") return handle.ondblclick();
      if (!keys.includes(event.key)) return;
      event.preventDefault();
      const step = handle === divider ? available * 0.05 : 24;
      change(event.key === keys[0] ? -step : step);
      save();
    };
  }
  bindDivider(divider, {
    vertical: () => !stacked,
    change: delta => {
      if (delta === null) return equalize();
      adjust(clamp(settings[axis()] * available) + delta);
    }
  });
  for (const layout of ["side", "stack"]) {
    $("#" + layout).onclick = () => {
      settings.layout = layout;
      resize();
      save();
    };
  }
  $("#equal").onclick = () => {
    equalize();
    save();
  };
  $("#swap").onclick = () => setPair([pair[1], pair[0]]);
  const full = $("#fullscreen");
  full.onclick = () => document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen();
  document.onfullscreenchange = () => {
    const active = Boolean(document.fullscreenElement);
    full.title = active ? "Exit fullscreen" : "Fullscreen";
    full.setAttribute("aria-label", full.title);
    full.querySelector("use").setAttribute("href", active ? "#shrink" : "#expand");
  };

  storage.get({ ...settings, mixerVisible: true }).then(({ mixerVisible, ...saved }) => {
    Object.assign(settings, saved);
    showMixer(mixerVisible);
    mixerToggle.disabled = false;
    for (let i = 0; i < 2; i++) {
      panels[i].classList.toggle("first", i === 0);
      load(i);
    }
    resize();
    save();
    new ResizeObserver(resize).observe(main);
    const menus = new MutationObserver(resize);
    for (const list of main.querySelectorAll(".dw-results")) {
      menus.observe(list, { attributes: true, attributeFilter: ["hidden"] });
    }
    chrome.runtime.onMessage.addListener((message, sender, reply) => {
      const names = pairFromURL(message.url);
      if (sender.id !== chrome.runtime.id || !names) return;
      settings.layout = message.layout === "stack" ? "stack" : "side";
      setPair(names);
      reply(true);
    });
    window.onhashchange = () => {
      const names = pairFromURL(location.href);
      if (names) setPair(names);
      else location.reload();
    };
  });
})();
