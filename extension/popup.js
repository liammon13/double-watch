const { channel, pairFromURL, viewerURL } = DoubleWatch;
const form = document.querySelector("form");
const inputs = [form.querySelector("#first"), form.querySelector("#second")];
const error = form.querySelector("#error");
const submit = form.querySelector("button");

function clearError() {
  error.textContent = "";
  for (const input of inputs) input.removeAttribute("aria-invalid");
}
function invalid(index, message) {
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
  const previous = saved.pair || [];
  const pair = viewer || (current ? [current, previous.find(name => name !== current)] : previous);
  inputs.forEach((input, i) => { input.value = channel(pair[i]); });
  const online = form.querySelector("#online");
  online.checked = saved.online !== false;
  online.onchange = () => chrome.storage.local.set({ online: online.checked });
  inputs.forEach((input, i) => DoubleWatch.search(input, {
    exclude: () => channel(inputs[1 - i].value),
    pick: () => {
      clearError();
      if (!inputs[1 - i].value) inputs[1 - i].focus();
    }
  }));
  form.elements.layout.value = saved.layout === "stack" ? "stack" : "side";
  if (viewer) {
    submit.querySelector("span").textContent = "Update streams";
    form.querySelector(".hint").textContent = "Only changed channels will reload.";
  } else if (current) {
    submit.querySelector("span").textContent = "Watch both in this tab";
  }

  form.addEventListener("input", clearError);
  form.addEventListener("submit", async event => {
    event.preventDefault();
    clearError();
    const names = inputs.map(input => channel(input.value));
    const missing = names.indexOf("");
    if (missing !== -1) return invalid(missing, "Enter a Twitch username or a channel link.");
    if (names[0] === names[1]) return invalid(1, "Choose two different channels.");
    submit.disabled = true;
    const layout = form.elements.layout.value;
    const url = viewerURL(names);
    try {
      if (viewer) {
        await chrome.tabs.sendMessage(tab.id, { url, layout });
      } else {
        await chrome.storage.local.set({ layout });
        // Reuse a channel tab so a third copy won't keep playing in the background.
        if (current) await chrome.tabs.update(tab.id, { url });
        else await chrome.tabs.create({ url });
      }
      window.close();
    } catch {
      error.textContent = "Couldn’t open Double Watch. Refresh the tab and try again.";
      submit.disabled = false;
    }
  });
  form.inert = false;
  (inputs.find(input => !input.value) || inputs[1]).select();
}

setup().catch(() => { error.textContent = "Reopen Double Watch to try again."; });
