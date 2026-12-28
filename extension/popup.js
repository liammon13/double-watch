const { channel, pairFromURL, viewerURL } = DoubleWatch;
const form = document.querySelector("form");
const inputs = [form.querySelector("#first"), form.querySelector("#second")];
const error = form.querySelector("#error");
const submit = form.querySelector("button[type=submit]");
const swap = document.querySelector("#swap-fields");
const layout = form.elements.layout;
let favorites;

function updatePositions() {
  const positions = layout.value === "stack" ? ["Top", "Bottom"] : ["Left", "Right"];
  form.querySelectorAll(".position").forEach((label, index) => {
    label.textContent = positions[index] + " channel";
  });
}

// Keep a search icon while typing. Resolve a profile only for a chosen name,
// a prefilled channel or text the user has finished entering.
function showChannel(input, selected) {
  const entry = input.closest(".entry");
  const identity = entry.querySelector(".identity");
  const login = selected ? channel(input.value) : "";
  if (identity.dataset.login !== login) {
    identity.dataset.login = login;
    identity.querySelector(".dw-avatar")?.remove();
    if (login) identity.append(DoubleWatch.avatar(login));
  }
  entry.querySelector(".clear-channel").hidden = !input.value;
  swap.disabled = inputs.every(field => !field.value);
}

function clearError() {
  error.textContent = "";
  for (const input of inputs) input.removeAttribute("aria-invalid");
}
function invalid(index, message) {
  favorites.close();
  error.textContent = message;
  inputs[index].setAttribute("aria-invalid", "true");
  inputs[index].focus();
  inputs[index].select();
}

async function setup() {
  const [[tab], saved] = await Promise.all([
    chrome.tabs.query({ active: true, currentWindow: true }),
    chrome.storage.local.get(["pair", "layout", "online"])
  ]);
  const viewer = pairFromURL(tab?.url);
  const current = channel(tab?.url);
  // Only an empty field means "watch one". A malformed entry must still
  // show the validation message instead of unexpectedly ending split view.
  function singleChannel() {
    if (!viewer) return "";
    const blank = inputs.findIndex(input => !input.value.trim());
    return blank === -1 ? "" : channel(inputs[1 - blank].value);
  }
  function updateAction() {
    const name = singleChannel();
    submit.classList.toggle("long-name", name.length > 18);
    submit.querySelector("span").textContent = name ? "Watch " + name + " only" : "Update streams";
    form.querySelector(".hint").textContent = name
      ? "Opens Twitch in this tab and ends split view."
      : "Clear one channel to leave split view.";
  }
  const previous = saved.pair || [];
  const pair = viewer || (current ? [current, previous.find(name => name !== current)] : previous);
  inputs.forEach((input, i) => {
    input.value = channel(pair[i]);
    showChannel(input, true);
  });
  document.querySelector("#version").textContent = "v" + chrome.runtime.getManifest().version;
  favorites = DoubleWatch.favorites({
    pair: () => inputs.map(input => channel(input.value)),
    choose: (i, login) => {
      inputs[i].value = login;
      showChannel(inputs[i], true);
      if (viewer) updateAction();
      clearError();
    }
  });
  inputs.forEach((input, i) => {
    favorites.star(input.parentElement.querySelector(".favorite-star"), () => channel(input.value));
    input.addEventListener("input", () => {
      showChannel(input, false);
      favorites.sync();
    });
    input.addEventListener("blur", () => showChannel(input, true));
    input.parentElement.querySelector(".clear-channel").onclick = () => {
      input.value = "";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.focus();
    };
  });
  swap.onclick = () => {
    const [first, second] = inputs;
    [first.value, second.value] = [second.value, first.value];
    inputs.forEach(input => showChannel(input, true));
    if (viewer) updateAction();
    favorites.sync();
    clearError();
    inputs.find(input => !input.value)?.focus();
  };
  const online = form.querySelector("#online");
  online.checked = saved.online !== false;
  online.onchange = () => chrome.storage.local.set({ online: online.checked });
  inputs.forEach((input, i) => DoubleWatch.search(input, {
    exclude: () => channel(inputs[1 - i].value),
    pick: () => {
      clearError();
      showChannel(input, true);
      if (viewer) updateAction();
      favorites.sync();
      if (!inputs[1 - i].value) inputs[1 - i].focus();
    }
  }));
  layout.value = saved.layout === "stack" ? "stack" : "side";
  for (const option of layout) option.onchange = updatePositions;
  updatePositions();
  if (viewer) {
    updateAction();
    form.addEventListener("input", updateAction);
  } else if (current) {
    submit.querySelector("span").textContent = "Watch both in this tab";
  }

  form.addEventListener("input", clearError);
  form.addEventListener("submit", async event => {
    event.preventDefault();
    clearError();
    const single = singleChannel();
    const names = inputs.map(input => channel(input.value));
    const missing = names.indexOf("");
    if (!single && missing !== -1) return invalid(missing, "Enter a Twitch username or a channel link.");
    if (names[0] === names[1]) return invalid(1, "Choose two different channels.");
    submit.disabled = true;
    const layout = form.elements.layout.value;
    const url = single ? "https://www.twitch.tv/" + single : viewerURL(names);
    try {
      if (single) {
        await chrome.tabs.update(tab.id, { url });
      } else if (viewer) {
        const updated = await chrome.tabs.sendMessage(tab.id, { url, layout }).catch(() => false);
        if (!updated) {
          // A tab left open during an extension update still has the old content script.
          await chrome.storage.local.set({ layout });
          if (url !== tab.url) await chrome.tabs.update(tab.id, { url });
          await chrome.tabs.reload(tab.id);
        }
      } else {
        await chrome.storage.local.set({ layout });
        // Reuse a channel tab so a third copy won't keep playing in the background.
        if (current) await chrome.tabs.update(tab.id, { url });
        else await chrome.tabs.create({ url });
      }
      window.close();
    } catch {
      error.textContent = "Couldn’t open the stream. Refresh the tab and try again.";
      submit.disabled = false;
    }
  });
  form.inert = false;
  (inputs.find(input => !input.value) || inputs[1]).select();
}

setup().catch(() => { error.textContent = "Reopen Double Watch to try again."; });
