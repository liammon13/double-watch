// The Twitch iframe sends player state and accepts commands over the same
// message transport as the embed SDK. Keep its wire format local to this file.
DoubleWatch.connectAudio = (iframe, onState) => {
  const origin = "https://player.twitch.tv";
  const namespace = "twitch-embed-player-proxy";
  const SET_MUTED = 10, SET_VOLUME = 11;
  const player = iframe.contentWindow;
  let state = null;
  let disposed = false;

  function receive(event) {
    if (event.origin !== origin || event.source !== player) return;
    const data = event.data;
    if (data?.namespace !== namespace || data.eventName !== "UPDATE_STATE") return;
    const { volume, muted, playback } = data.params ?? {};
    // Twitch reports temporary levels during Idle and Ready. Even a command
    // sent at Ready can be overwritten before the first Playing update.
    if (!state && playback && playback !== "Playing") return;
    if (playback === "Idle" || playback === "Ready") return;
    if (!Number.isFinite(volume) || volume < 0 || volume > 1 || typeof muted !== "boolean") return;
    const level = Math.round(volume * 100);
    if (state?.level === level && state.muted === muted) return;
    state = { level, muted };
    onState(state);
  }

  function send(eventName, params) {
    if (disposed || !state || iframe.contentWindow !== player) return;
    player.postMessage({ namespace, eventName, params }, origin);
  }

  window.addEventListener("message", receive);
  onState(null);
  return {
    prime(level) {
      // Queue a volume for Twitch's own unmute control without opening audio.
      send(SET_VOLUME, level / 100);
    },
    setLevel(percent) {
      if (!Number.isFinite(percent)) return;
      const level = Math.max(0, Math.min(100, Math.round(percent)));
      // Muting preserves the previous level for one-click unmute.
      if (level > 0) send(SET_VOLUME, level / 100);
      send(SET_MUTED, level === 0);
    },
    setMuted(muted) {
      if (typeof muted === "boolean") send(SET_MUTED, muted);
    },
    dispose() {
      disposed = true;
      window.removeEventListener("message", receive);
    }
  };
};

// Regular Twitch and the viewer share an origin. Only read the site's two
// playback preferences, and only as a fallback for an unfamiliar main channel.
function twitchAudioDefaults() {
  let level, muted = false;
  try {
    const raw = localStorage.getItem("volume");
    const value = Number(raw);
    if (raw?.trim() && value >= 0 && value <= 1) {
      level = value === 0 ? 10 : Math.max(1, Math.round(value * 100));
      muted = value === 0;
    }
    muted ||= JSON.parse(localStorage.getItem("video-muted"))?.default === true;
  } catch { /* Site storage can be disabled or contain an older format. */ }
  return { level, muted };
}

// One connection belongs to one channel, including after a visual swap.
// Only listener actions should change what happens the next time it is first.
DoubleWatch.channelAudio = (iframe, { name, isFirst, canStart, render }) => {
  const key = "audio:" + name;
  const storage = chrome.storage.local;
  const valid = n => Number.isInteger(n) && n > 0 && n <= 100;
  let saved, state, level, pending, disposed = false;

  function remember(muted) {
    const values = { [key]: { level, muted } };
    if (isFirst() && !muted) values.mainVolume = level;
    storage.set(values).catch(() => {}); // Playback still works without storage.
  }

  // Volume and mute are separate commands. Twitch may briefly report its old
  // volume while unmuting. Ignore these echoes when saving native adjustments.
  function expect(muted) {
    const alreadySet = muted ? state.muted : !state.muted && state.level === level;
    pending = alreadySet ? null : { muted, until: performance.now() + 1000 };
  }

  function start() {
    if (disposed || !state || !saved) return;
    const preference = saved[key];
    const known = valid(preference?.level) && typeof preference.muted === "boolean";
    const defaults = known ? preference : (isFirst() ? twitchAudioDefaults() : state);
    const usual = valid(saved.mainVolume) ? saved.mainVolume : 25;
    level = valid(defaults.level) ? defaults.level : usual;
    render(state, level);
    if (isFirst() && !defaults.muted && canStart()) {
      expect(false);
      audio.setLevel(level);
    } else {
      // Starting second must never write a mute to the channel's preference.
      if (!state.muted) {
        expect(true);
        audio.setMuted(true);
      }
      if (state.level !== level) audio.prime(level);
    }
  }

  const audio = DoubleWatch.connectAudio(iframe, next => {
    const previous = state;
    state = next;
    if (!state) return render(null);
    if (!level) return start();
    const silent = state.muted || !state.level;
    if (pending && performance.now() > pending.until) pending = null;
    if (pending) {
      if (silent === pending.muted && (silent || state.level === level)) pending = null;
    } else if (!silent || (!previous.muted && previous.level)) {
      // A change made with Twitch's own controls. Retain the last nonzero
      // volume when the user slides to zero or presses mute.
      if (!silent) level = state.level;
      remember(silent);
    }
    render(state, level);
  });
  storage.get([key, "mainVolume"]).catch(() => ({})).then(values => {
    saved = values;
    start();
  });

  return {
    setLevel(value) {
      if (value) level = value;
      remember(!value);
      expect(!value);
      audio.setLevel(value);
    },
    setMuted(muted, { temporary = false } = {}) {
      if (!level) return;
      if (!temporary) remember(muted);
      expect(muted);
      if (!muted && state.level !== level) audio.setLevel(level);
      else audio.setMuted(muted);
    },
    dispose() {
      disposed = true;
      audio.dispose();
    }
  };
};
