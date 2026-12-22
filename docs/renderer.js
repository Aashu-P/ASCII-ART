const sample = document.createElement("canvas");
const sampler = sample.getContext("2d", { willReadFrequently: true });
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const clamp = x => Math.max(0, Math.min(1, x));
const rgb = (r, g, b) => (r << 16) | (g << 8) | b;
const trueColor = value => `2;${value >> 16};${value >> 8 & 255};${value & 255}`;

const palette = [
  0x000000, 0xcd0000, 0x00cd00, 0xcdcd00, 0x0000ee, 0xcd00cd, 0x00cdcd, 0xe5e5e5,
  0x7f7f7f, 0xff0000, 0x00ff00, 0xffff00, 0x5c5cff, 0xff00ff, 0x00ffff, 0xffffff,
];
const levels = [0, 95, 135, 175, 215, 255];
for (const r of levels) for (const g of levels) for (const b of levels) palette.push(rgb(r, g, b));
for (let g = 8; g <= 238; g += 10) palette.push(rgb(g, g, g));
const level = v => v < 48 ? 0 : Math.max(1, Math.round((v - 55) / 40));

function ansiIndex(r, g, b) {
  // Only the closest cube point, closest gray and 16 base colors can win.
  let best = 16 + 36 * level(r) + 6 * level(g) + level(b);
  const gray = 232 + Math.max(0, Math.min(23, Math.round(((r + g + b) / 3 - 8) / 10)));
  let min = Infinity;
  for (let i = -2; i < 16; i++) {
    const index = i === -2 ? best : i === -1 ? gray : i;
    const p = palette[index];
    const distance = (r - (p >> 16)) ** 2 + (g - (p >> 8 & 255)) ** 2 + (b - (p & 255)) ** 2;
    if (distance < min) {
      best = index;
      min = distance;
    }
  }
  return best;
}

function sampleFrame(source, columns, rows, s) {
  if (sample.width !== columns) sample.width = columns;
  if (sample.height !== rows) sample.height = rows;
  sampler.imageSmoothingQuality = "medium";
  sampler.fillStyle = s.background_color;
  sampler.fillRect(0, 0, columns, rows);
  sampler.drawImage(source, 0, 0, columns, rows);
  const frame = sampler.getImageData(0, 0, columns, rows);
  const pixels = frame.data;
  const { r, g, b } = s.luminance_weights;
  const sum = r + g + b;
  if (!(sum > 0) || Math.min(r, g, b) < 0) throw new Error("Set at least one positive luminance weight.");
  const tones = new Float32Array(columns * rows);
  const indexed = s.color_mode === "ansi_256";
  const mono = s.color_mode === "monochrome";
  const colors = new Uint32Array(tones.length);
  const luminance = new Float32Array(tones.length);
  for (let i = 0, j = 0; i < tones.length; i++, j += 4) {
    luminance[i] = (pixels[j] * r + pixels[j+1] * g + pixels[j+2] * b) / (255 * sum);
  }
  // Local contrast keeps fine features after the source has been reduced to the character grid.
  for (let i = 0, j = 0; i < tones.length; i++, j += 4) {
    const x = i % columns, luma = luminance[i];
    const neighbors = (luminance[i - (x > 0 ? 1 : 0)] + luminance[i + (x < columns-1 ? 1 : 0)]
      + (luminance[i-columns] ?? luma) + (luminance[i+columns] ?? luma)) / 4;
    const detail = Math.max(-.08, Math.min(.08, (luma - neighbors) * .65));
    const tone = clamp((luma + detail - .5) * s.contrast + .5 + s.brightness / 255) ** (1 / s.gamma);
    tones[i] = s.invert ? 1 - tone : tone;
    // Ink intensity fills in the tonal steps between adjacent characters.
    const light = Math.min(1, .06 + tones[i] * 1.06);
    if (mono) {
      pixels[j] = pixels[j+1] = pixels[j+2] = Math.round(light * 255);
    } else {
      const gain = Math.min(3, light / Math.max(luma, .03));
      for (let k = j; k < j + 3; k++) pixels[k] = pixels[k] * gain;
    }
    if (indexed) {
      const index = ansiIndex(pixels[j], pixels[j+1], pixels[j+2]);
      colors[i] = index;
      pixels[j] = palette[index] >> 16;
      pixels[j+1] = palette[index] >> 8 & 255;
      pixels[j+2] = palette[index] & 255;
    } else colors[i] = rgb(pixels[j], pixels[j+1], pixels[j+2]);
  }
  sampler.putImageData(frame, 0, 0);
  return { tones, colors };
}

function mapGlyphs(tones, columns, ramp, directions, s) {
  const glyphs = new Array(tones.length);
  const errors = s.dithering === "floyd_steinberg" ? new Float32Array(tones.length) : null;
  const ordered = s.dithering === "bayer_4x4";
  const blend = s.edge_detection.enabled ? s.edge_detection.blend_weight : 0;
  const steps = ramp.length - 1;
  for (let i = 0; i < tones.length; i++) {
    const x = i % columns;
    let density = tones[i];
    if (blend) {
      const top = i < columns ? i : i - columns;
      const bottom = i + columns >= tones.length ? i : i + columns;
      const left = x === 0 ? 0 : -1;
      const right = x === columns - 1 ? 0 : 1;
      const diagonal = tones[bottom + right] - tones[top + left];
      const other = tones[top + right] - tones[bottom + left];
      const gx = diagonal + other + 2 * (tones[i + right] - tones[i + left]);
      const gy = diagonal - other + 2 * (tones[bottom] - tones[top]);
      const strength = Math.min(1, Math.hypot(gx, gy) / 4);
      density = density * (1 - blend) + strength * blend;
      if (strength * blend >= 0.12 && directions.length) {
        // Trace the edge tangent, perpendicular to the Sobel gradient.
        let dir = gx * gy > 0 ? 1 : 3;
        if (Math.abs(gx) > 2.4142 * Math.abs(gy)) dir = 0;
        if (Math.abs(gy) > 2.4142 * Math.abs(gx)) dir = gy < 0 && directions[4] ? 4 : 2;
        glyphs[i] = directions[dir % directions.length];
        continue;
      }
    }
    if (ordered) density += ((bayer[((i / columns & 3) * 4) + (x & 3)] + 0.5) / 16 - 0.5) / steps;
    if (errors) density = clamp(density + errors[i]);
    const quantized = Math.round(clamp(density) * steps);
    glyphs[i] = ramp[steps - quantized];
    if (errors) {
      const error = (density - quantized / steps) / 16;
      if (x + 1 < columns) errors[i + 1] += 7 * error;
      if (i + columns < tones.length) {
        if (x) errors[i + columns - 1] += 3 * error;
        errors[i + columns] += 5 * error;
        if (x + 1 < columns) errors[i + columns + 1] += error;
      }
    }
  }
  return glyphs;
}

function draw(canvas, s, columns, rows, glyphs) {
  const width = s.font_size_px * 0.54;
  const advance = Math.max(1, width + s.letter_spacing_px);
  const height = s.font_size_px * s.line_height;
  const scale = Math.min(2, 4096 / (advance * columns), 4096 / (height * rows));
  const w = 2 * Math.ceil(columns * advance * scale / 2);
  const h = 2 * Math.ceil(rows * height * scale / 2);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  ctx.font = `bold ${s.font_size_px * scale}px ${s.font_family}`;
  ctx.fontKerning = "none";
  const cell = ctx.measureText("M").width;
  const stretch = width * scale / cell;
  const metrics = ctx.measureText("Mg");
  const offset = (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2;
  const dx = w / columns / stretch, dy = h / rows;
  const batch = !s.letter_spacing_px && /^[ -~]+$/.test(s.character_ramp + s.edge_detection.directional_chars);
  ctx.scale(batch ? w / columns / cell : stretch, 1);
  for (let y = 0; y < rows; y++) {
    const baseline = (y + 0.5) * dy + offset;
    if (batch) {
      ctx.fillText(glyphs.slice(y * columns, (y + 1) * columns).join(""), 0, baseline);
    } else {
      ctx.textAlign = "center";
      for (let x = 0; x < columns; x++) {
        const glyph = glyphs[y * columns + x];
        if (glyph !== " ") ctx.fillText(glyph, (x + .5) * dx, baseline);
      }
    }
  }
  // Color all the characters with one composite instead of changing styles for each cell.
  ctx.resetTransform();
  ctx.globalCompositeOperation = "source-in";
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sample, 0, 0, w, h);
  ctx.globalCompositeOperation = "destination-over";
  ctx.fillStyle = s.background_color;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

export function render(source, settings, canvas) {
  const width = source.videoWidth ?? source.naturalWidth ?? source.width;
  const height = source.videoHeight ?? source.naturalHeight ?? source.height;
  if (!width || !height) throw new Error("Waiting for a source frame.");
  const columns = settings.resolution_columns;
  const rows = Math.max(1, Math.round(columns * height / width * settings.aspect_ratio_correction));
  if (!Number.isInteger(columns) || columns < 1 || columns > 512 || !Number.isFinite(rows) ||
      columns * rows > 262144 || rows > 4096) throw new Error("Reduce columns or vertical scaling for this image.");
  const ramp = Array.from(settings.character_ramp);
  const directions = Array.from(settings.edge_detection.directional_chars);
  if (ramp.length < 2) throw new Error("Enter at least two ramp characters.");
  if (/[\x00-\x1f\x7f-\x9f]/.test(settings.character_ramp + settings.edge_detection.directional_chars)) {
    throw new Error("Use printable characters in the ramp and edges.");
  }
  if (!(settings.gamma > 0 && settings.font_size_px > 0 && settings.line_height > 0)) {
    throw new Error("Gamma, font size and line height must be positive.");
  }
  const { tones, colors } = sampleFrame(source, columns, rows, settings);
  const glyphs = mapGlyphs(tones, columns, ramp, directions, settings);
  draw(canvas, settings, columns, rows, glyphs);

  // Serialize only when a user copies or saves the frame. Keep it independent of later edits.
  const indexed = settings.color_mode === "ansi_256";
  const background = trueColor(parseInt(settings.background_color.slice(1), 16));
  return {
    columns, rows,
    get text() {
      const lines = [];
      for (let i = 0; i < glyphs.length; i += columns) lines.push(glyphs.slice(i, i + columns).join(""));
      return lines.join("\n");
    },
    get ansi() {
      let result = "";
      let previous;
      for (let i = 0; i < glyphs.length; i++) {
        if (i % columns === 0) {
          if (i) result += "\x1b[0m\n";
          result += `\x1b[48;${background}m`;
          previous = undefined;
        }
        const color = colors[i];
        if (color !== previous) {
          result += `\x1b[38;${indexed ? "5;" + color : trueColor(color)}m`;
          previous = color;
        }
        result += glyphs[i];
      }
      return result + "\x1b[0m";
    },
  };
}
