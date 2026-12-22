import { fonts, presets } from "./presets.js";
import { render } from "./renderer.js";
import { createMedia } from "./media.js";
import { startTree } from "./tree.js";
import { startBackground } from "./background.js";
import { settingsForm } from "./settings.js";
import { maximize, minimize, adjustWindow } from "./window.js";

const $ = id => document.getElementById(id);
const menu = $("menu"), panel = $("panel"), canvas = $("output");
let preset = "original", settings = structuredClone(presets[preset]);
let grid, stopTree, timeout, lastUrl, lastName, panelKey, renderError;
const media = createMedia(canvas, draw, notify, changed, save);

function notify(text, duration = 4200) {
  clearTimeout(timeout);
  $("message").textContent = text;
  $("message").hidden = !text;
  timeout = setTimeout(() => $("message").hidden = true, duration);
}

function clock(seconds) {
  return Math.floor(seconds/60) + ":" + String(Math.floor(seconds%60)).padStart(2,"0");
}

function draw(source) {
  try {
    grid = render(source, settings, canvas);
    renderError = "";
  } catch (error) {
    if (error.message !== renderError) notify(error.message);
    renderError = error.message;
    grid = null;
    return;
  }
  if (media.kind === "video") {
    $("timeline").value = media.time;
    $("time").textContent = clock(media.time) + " / " + clock(media.duration);
  }
  const status = media.recording ? "● Recording" : grid.columns + "×" + grid.rows +
    (media.kind === "image" ? "" : settings.fps ? " · " + settings.fps + " fps" : " · Still");
  if ($("status").textContent !== status) $("status").textContent = status;
}

function changed() {
  const {kind, recording, paused} = media;
  const home = !kind;
  if (kind && !renderError && $("title").textContent !== "ascii-studio / " + media.name) notify("");
  $("tree").hidden = $("prompt").hidden = !home;
  canvas.hidden = $("transport").hidden = home;
  if (home && !stopTree) stopTree = startTree($("tree"));
  if (!home && stopTree) { stopTree(); stopTree = null; }
  if (home) { grid = null; renderError = ""; $("status").textContent = ""; }
  $("title").textContent = home ? "ascii-studio" : "ascii-studio / " + media.name;
  $("play").hidden = kind === "image" || (kind === "video" && !settings.fps) || recording;
  $("play").textContent = !settings.fps ? "Recapture" : paused ? "▶ Play" : "Ⅱ Pause";
  $("camera").hidden = kind !== "camera" || recording;
  $("timeline").hidden = $("time").hidden = kind !== "video";
  $("timeline").max = media.duration || 0;
  $("timeline").disabled = recording;
  $("export").innerHTML = '<kbd>[E]</kbd> ' + (recording ? kind === "camera" ? "Stop & save" : "Cancel" : "Export");
  if (recording) closePanel();
}

function update(error) {
  if (error) return notify(error);
  media.setFPS(settings.fps);
  media.redraw();
  changed();
}

function save(blob, filename) {
  if (!blob) return notify("Unable to save frame. Try fewer columns.");
  if (lastUrl) URL.revokeObjectURL(lastUrl);
  lastUrl = URL.createObjectURL(blob);
  lastName = filename;
  const link = document.createElement("a");
  link.href = lastUrl;
  link.download = lastName;
  link.click();
  showPanel("e");
}

function closePanel() {
  panel.hidden = true;
  panelKey = "";
  menu.replaceChildren();
}

function action(title, fn, active = false) {
  const button = document.createElement("button");
  button.textContent = title;
  button.onclick = fn;
  button.classList.toggle("active", active);
  menu.append(button);
  return button;
}

function info(text) {
  const p = document.createElement("p");
  p.textContent = text;
  menu.append(p);
}

function showPanel(key) {
  if (media.recording) return;
  notify("");
  panelKey = key;
  panel.hidden = false;
  $("panelTitle").textContent = ({s:"Settings", p:"Presets", e:"Export", c:"Cameras", "?":"Help"})[key];
  menu.replaceChildren();
  menu.scrollTop = 0;
  if (key === "s") {
    action("[P] " + settings.name, () => showPanel("p"), true);
    settingsForm(menu, settings, update);
    action("Reset to preset", () => {
      settings = structuredClone(presets[preset]);
      update();
      showPanel("s");
    });
    action("[U] Upload image or video", () => command("u"));
    action("[C] Camera", () => command("c"));
    if (media.kind) action("Stop & return home", home);
  } else if (key === "p") {
    Object.entries(presets).forEach(([id, item], i) => {
      action("[" + (i+1) + "] " + item.name, () => {
        preset = id;
        settings = structuredClone(item);
        update();
        closePanel();
        notify(item.name + (item.fps ? "" : " · single frame"), 1400);
      }, preset === id);
    });
  } else if (key === "e") {
    action("Copy text", async () => {
      try { await navigator.clipboard.writeText(grid.text); notify("Copied frame"); }
      catch { notify("Clipboard unavailable. Save TXT instead."); }
    });
    for (const ext of ["txt","ansi"]) {
      action("Save " + ext.toUpperCase(), () =>
        save(new Blob([ext === "txt" ? grid.text : grid.ansi], {type:"text/plain;charset=utf-8"}), "ascii." + ext));
    }
    action("Save PNG", () => canvas.toBlob(blob => save(blob,"ascii.png")));
    if (media.kind !== "image") {
      action(media.kind === "camera" ? "Record camera" : "Export full video", () => media.record()).disabled = !settings.fps;
      info(settings.fps ? "Silent recording runs in real time. Keep this tab visible." : "Raise FPS above zero to record.");
    }
    if (lastUrl) {
      const link = document.createElement("a");
      link.href = lastUrl;
      link.download = lastName;
      link.textContent = "Download again · " + lastName;
      menu.append(link);
    }
  } else if (key === "c") {
    action("Stop camera", home);
    media.cameras().then(devices => {
      if (panelKey !== "c") return;
      devices.forEach((d,i) => action(d.label || "Camera " + (i+1), () => {
        closePanel();
        media.camera(d.deviceId);
      }, d.deviceId === media.deviceId));
    });
  } else {
    for (const [shortcut, description] of Object.entries({
      U:"Upload image or video", C:"Open or switch camera", S:"Settings", P:"Presets", E:"Export",
      Space:"Pause, play or recapture", "← →":"Seek two seconds", Esc:"Close menu or return home",
      F:"Maximize or restore", M:"Minimize or restore", "Shift+↔":"Move window (all arrows)",
      "Alt+↔":"Resize window (all arrows)", Tab:"Navigate controls", Enter:"Select", "?":"Help"
    })) {
      const p = document.createElement("p"), k = document.createElement("kbd");
      k.textContent = shortcut;
      p.append(k,description);
      menu.append(p);
    }
    info("Media stays on this device. No audio is played or recorded.");
  }
  menu.querySelector("button")?.focus({preventScroll:true});
}

function home() {
  closePanel();
  media.stop();
  notify("");
  if (lastUrl) URL.revokeObjectURL(lastUrl);
  lastUrl = null;
}

function command(key) {
  if ($("terminal").hidden) {
    if (key === "m") minimize();
    return;
  }
  if (media.recording) {
    if (key === "e" && media.kind === "camera") media.record();
    else if (key === "escape" || key === "e") media.cancelRecording();
    else notify("Recording in progress. Press Esc to cancel.");
    return;
  }
  if (key === "escape") {
    if (panelKey) closePanel();
    else home();
  } else if (key === "u") {
    closePanel();
    $("file").click();
  } else if (key === "c" && media.kind !== "camera") {
    closePanel();
    notify("");
    media.camera();
  } else if (key === "e" && !grid) {
    notify(renderError || "Open a file or camera first.");
  } else if (["s","p","e","?","c"].includes(key)) {
    if (panelKey === key) closePanel();
    else showPanel(key);
  } else if (key === "f") maximize();
  else if (key === "m") minimize();
  else if (key === " ") media.toggle();
  else if (key === "arrowleft" || key === "arrowright") media.seek(key === "arrowleft" ? -2 : 2);
}

document.addEventListener("keydown", e => {
  const key = e.key.toLowerCase();
  if (e.ctrlKey || e.metaKey || e.isComposing) return;
  if (key !== "escape" && e.target.matches("input,select,textarea") && e.target !== $("timeline")) return;
  if (e.target === $("timeline") && key.startsWith("arrow")) return;
  if (key === " " && e.target.matches("button,summary") && e.target.matches(":focus-visible")) return;
  if (key.startsWith("arrow") && (e.shiftKey || e.altKey)) {
    adjustWindow(key, e.altKey);
  } else if (panelKey === "p" && /^[12]$/.test(key)) {
    menu.children[Number(key)-1].click();
  } else if (panelKey && (key === "arrowup" || key === "arrowdown")) {
    const items = [...menu.querySelectorAll("button:enabled,summary,input,select,a")].filter(el => el.offsetWidth);
    if (items.length) items[(items.indexOf(document.activeElement) + (key === "arrowup" ? -1 : 1) + items.length) % items.length].focus();
  } else if (["escape","u","c","s","p","e","?","m","f"," ","arrowleft","arrowright"].includes(key) && !e.altKey) {
    if (!e.repeat || key.startsWith("arrow")) command(key);
  } else return;
  e.preventDefault();
});

for (const button of document.querySelectorAll("[data-key]"))
  button.onclick = () => command(button.dataset.key);
$("back").onclick = closePanel;
$("close").onclick = () => {
  if (!media.kind && !panelKey) { home(); minimize(); }
  else command("escape");
};
$("timeline").oninput = e => media.seek(+e.target.value - media.time);
$("file").onchange = e => {
  if (e.target.files.length) media.open(e.target.files[0]);
  e.target.value = "";
};
document.ondragover = e => { e.preventDefault(); $("terminal").classList.add("dragover"); };
document.ondragleave = () => $("terminal").classList.remove("dragover");
document.ondrop = e => {
  e.preventDefault();
  document.ondragleave();
  if (!media.recording && e.dataTransfer.files.length) {
    if ($("terminal").hidden) minimize();
    closePanel();
    media.open(e.dataTransfer.files[0]);
  }
};

changed();
startBackground($("background"));
for (const font of fonts) {
  document.fonts.load("14px " + font).then(() => media.redraw()).catch(() => {});
}
