// Keep a strip bound to its player even when the visual order changes.
DoubleWatch.createMixer = (mixer, panels, master) => {
  const tracks = new Map();
  const audible = track => track.state && !track.state.muted && track.state.level > 0;
  // A temporary mute should restore only the channels that were actually audible.
  const restore = new Set();
  function updateMaster() {
    const playing = [...tracks.values()].some(audible);
    const resume = !playing && restore.size > 0;
    master.disabled = !playing && !resume;
    master.title = resume ? "Restore audio" : "Mute all";
    master.setAttribute("aria-label", master.title);
    master.querySelector("span").textContent = master.title;
    master.querySelector("use").setAttribute("href", resume ? "#sound" : "#silent");
  }
  master.onclick = () => {
    const playing = [...tracks.values()].filter(audible);
    if (playing.length) {
      for (const track of playing) {
        restore.add(track);
        track.audio.setMuted(true, { temporary: true });
      }
    } else {
      for (const track of restore) track.audio.setMuted(false, { temporary: true });
      restore.clear();
    }
  };

  for (const [index, panel] of panels.entries()) {
    const strip = document.createElement("div");
    strip.id = "fader-" + index;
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
      const description = silent ? "Muted, saved volume " + track.savedLevel + "%" : value + "%";
      range.setAttribute("aria-valuetext", description);
      range.title = track.name + " · " + description;
      level.textContent = silent ? "Muted" : value + "%";
      mute.querySelector("use").setAttribute("href", silent ? "#silent" : "#sound");
      mute.title = (silent ? "Unmute " : "Mute ") + track.name;
      mute.setAttribute("aria-label", mute.title);
      if (silent && track.savedLevel) mute.title += " at " + track.savedLevel + "%";
      strip.classList.toggle("silent", silent);
    }
    function render(state, savedLevel) {
      track.state = state;
      track.savedLevel = savedLevel ?? 0;
      solo.disabled = mute.disabled = range.disabled = !state;
      const silent = !audible(track);
      if (!silent) restore.clear();
      updateMaster();
      if (!range.matches(":active") || !state) paint(silent ? track.savedLevel : state.level, silent);
      if (!state) {
        level.textContent = "–";
        range.setAttribute("aria-valuetext", "Audio unavailable");
        mute.title = range.title = "Audio unavailable. Use the Twitch player.";
      }
    }
    range.oninput = () => {
      const value = range.valueAsNumber;
      if (value) track.savedLevel = value;
      paint(value, value === 0);
      track.audio.setLevel(value);
    };
    // Let the thumb reach zero while dragging, then show the level unmute restores.
    range.onchange = () => {
      if (!range.valueAsNumber) paint(track.savedLevel, true);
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
      restore.delete(track);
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
