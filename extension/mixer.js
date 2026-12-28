// Keep a strip bound to its player even when the visual order changes.
DoubleWatch.createMixer = (mixer, panels) => {
  const tracks = new Map();
  for (const [index, panel] of panels.entries()) {
    const strip = document.createElement("div");
    strip.className = "strip";
    strip.setAttribute("role", "group");
    strip.style.setProperty("--accent", index ? "var(--lilac)" : "var(--mint)");
    strip.innerHTML = `
      <button class="solo"></button>
      <input type="range" min="0" max="100" step="1" value="0">
      <span class="level" aria-hidden="true"></span>
      <button class="mute"><svg aria-hidden="true"><use href="#silent"/></svg></button>`;
    mixer.append(strip);
    const solo = strip.querySelector(".solo");
    const mute = strip.querySelector(".mute");
    const range = strip.querySelector("input");
    const level = strip.querySelector(".level");
    const track = { strip, range, solo };
    tracks.set(panel, track);

    function paint(value, silent) {
      range.value = value;
      range.style.setProperty("--level", value + "%");
      range.setAttribute("aria-valuetext", silent ? "Muted" : value + "%");
      range.title = track.name + " · " + (silent ? "Muted" : value + "%");
      level.textContent = value + "%";
      mute.querySelector("use").setAttribute("href", silent ? "#silent" : "#sound");
      mute.title = (silent ? "Unmute " : "Mute ") + track.name;
      mute.setAttribute("aria-label", mute.title);
      strip.classList.toggle("silent", silent);
    }
    function render(state, savedLevel) {
      track.state = state;
      solo.disabled = mute.disabled = range.disabled = !state;
      const silent = !state || state.muted || !state.level;
      if (!range.matches(":active") || !state) paint(silent ? 0 : state.level, silent);
      if (silent && savedLevel) mute.title = "Unmute " + track.name + " at " + savedLevel + "%";
      if (!state) {
        level.textContent = "–";
        mute.title = range.title = "Audio unavailable. Use the Twitch player.";
      }
    }
    range.oninput = () => {
      const value = range.valueAsNumber;
      paint(value, value === 0);
      track.audio.setLevel(value);
    };
    mute.onclick = () => track.audio.setMuted(!track.state.muted && track.state.level > 0);
    solo.onclick = () => {
      for (const other of tracks.values()) {
        if (other !== track) other.audio.setMuted(true, { temporary: true });
      }
      track.audio.setMuted(false);
    };
    track.render = render;
  }
  return {
    connect(panel, name) {
      const track = tracks.get(panel);
      track.audio?.dispose();
      track.name = name;
      track.solo.replaceChildren(DoubleWatch.avatar(name));
      track.solo.title = "Listen only to " + name;
      track.solo.setAttribute("aria-label", track.solo.title);
      track.strip.setAttribute("aria-label", name + " audio");
      track.range.setAttribute("aria-label", "Volume for " + name);
      track.audio = DoubleWatch.channelAudio(panel.querySelector(".player"), {
        name, render: track.render,
        isFirst: () => panel === panels[0],
        canStart: () => {
          const other = tracks.get(panels[1]).state;
          return !other || other.muted || !other.level;
        }
      });
    },
    arrange(first, stacked) {
      for (const [panel, track] of tracks) {
        track.strip.classList.toggle("first", panel === first);
        track.range.setAttribute("aria-orientation", stacked ? "horizontal" : "vertical");
      }
    }
  };
};
