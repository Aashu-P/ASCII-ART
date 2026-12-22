export const fonts = [
  "'JetBrains Mono', 'Consolas', monospace",
  "'Fira Code', 'Consolas', monospace",
  "'IBM Plex Mono', 'Consolas', monospace",
  "'Space Mono', 'Courier New', monospace",
  "'Courier New', monospace",
];

const defaults = {
  resolution_columns: 192,
  aspect_ratio_correction: 0.60,
  contrast: 1.10,
  brightness: 0,
  gamma: 1.10,
  luminance_weights: { r: 0.2126, g: 0.7152, b: 0.0722 },
  invert: false,
  edge_detection: { enabled: false, method: "none", blend_weight: 0, directional_chars: "|/-\\" },
  dithering: "none",
  background_color: "#000000",
  font_family: fonts[0],
  font_size_px: 9,
  line_height: 0.90,
  letter_spacing_px: 0,
  fps: 24,
};

export const presets = {
  original: { ...defaults, name: "Original (black & white)", color_mode: "monochrome", character_ramp: "@%#80o*+:.. " },
  colored: { ...defaults, name: "Colored", color_mode: "rgb", character_ramp: "@#8o**++:.. " },
};
