import { fonts } from "./presets.js";

export function settingsForm(menu, settings, update) {
  let group;
  function section(name, open = false) {
    group = document.createElement("details");
    group.open = open;
    const label = document.createElement("summary");
    label.textContent = name;
    group.append(label);
    menu.append(group);
  }

  function field(name, key, type, target = settings) {
    const row = document.createElement("label");
    row.append(name);
    const choices = typeof type === "object" && !Array.isArray(type);
    const input = document.createElement(choices ? "select" : "input");
    input.setAttribute("aria-label", name);
    input.id = "setting-" + key;
    row.htmlFor = input.id;
    row.append(input);
    group.append(row);
    let slider;
    if (choices) {
      for (const [value, label] of Object.entries(type)) input.add(new Option(label, value));
    } else if (Array.isArray(type)) {
      const [min, max, step] = type;
      Object.assign(input, { type:"number", min, max, step });
      slider = input.cloneNode();
      slider.removeAttribute("id");
      slider.type = "range";
      slider.setAttribute("aria-label", name + " slider");
      slider.value = target[key];
      slider.oninput = () => {
        input.value = slider.value;
        input.oninput();
      };
      row.append(slider);
    } else {
      input.type = type;
      if (type === "text") input.maxLength = 256;
    }
    function sync() {
      if (type === "checkbox") input.checked = target[key];
      else input.value = target[key];
      if (slider) slider.value = target[key];
    }
    sync();
    input.oninput = () => {
      input.setCustomValidity("");
      if (!input.validity.valid) return;
      const value = slider ? input.valueAsNumber : type === "checkbox" ? input.checked : input.value;
      if (slider && !Number.isFinite(value)) return;
      let error = "";
      if (key === "character_ramp" && Array.from(value).length < 2)
        error = "Enter at least two characters. Spaces count.";
      if (target === settings.luminance_weights && !Object.values({...target, [key]:value}).some(n => n > 0))
        error = "Keep at least one weight above zero.";
      if (type === "text" && /[\x00-\x1f\x7f-\x9f]/.test(value)) error = "Use printable characters.";
      if (error) { input.setCustomValidity(error); return; }
      target[key] = value;
      if (slider) slider.value = value;
      if (key === "enabled") {
        target.method = value ? "sobel" : "none";
        if (value && !target.blend_weight) {
          target.blend_weight = .7;
          syncBlend();
        }
      }
      update();
    };
    input.onblur = () => {
      if (!input.validity.valid) update(input.validationMessage);
      input.setCustomValidity("");
      sync();
    };
    return sync;
  }

  section("Resolution & playback", true);
  field("Columns", "resolution_columns", [8,512,1]);
  field("Vertical scaling", "aspect_ratio_correction", [.1,1.5,.01]);
  field("FPS (0 = still)", "fps", [0,60,1]);
  section("Tone & luminance");
  field("Contrast", "contrast", [0,3,.01]);
  field("Brightness", "brightness", [-255,255,1]);
  field("Gamma", "gamma", [.1,4,.01]);
  for (const [k,name] of Object.entries({r:"Red",g:"Green",b:"Blue"}))
    field(name + " weight", k, [0,1,.0001], settings.luminance_weights);
  section("Characters & color");
  field("Ramp (dense to sparse)", "character_ramp", "text");
  field("Invert", "invert", "checkbox");
  if (settings.color_mode !== "monochrome")
    field("Palette", "color_mode", {rgb:"Full color",ansi_256:"ANSI 256"});
  field("Background", "background_color", "color");
  section("Edges & dithering");
  const edge = settings.edge_detection;
  field("Sobel edges", "enabled", "checkbox", edge);
  const syncBlend = field("Edge blend", "blend_weight", [0,1,.01], edge);
  field("Directional characters", "directional_chars", "text", edge);
  field("Dithering", "dithering", {none:"None",bayer_4x4:"Bayer 4×4",floyd_steinberg:"Floyd–Steinberg"});
  section("Typography");
  field("Font family", "font_family", Object.fromEntries(fonts.map(font => [font, font.split("'")[1]])));
  field("Font size (px)", "font_size_px", [4,40,1]);
  field("Line height", "line_height", [.5,2,.01]);
  field("Letter spacing (px)", "letter_spacing_px", [-1,5,.1]);
}
