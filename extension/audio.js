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
    const { volume, muted } = data.params ?? {};
    // The first loading events can arrive before Twitch knows its audio state.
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
