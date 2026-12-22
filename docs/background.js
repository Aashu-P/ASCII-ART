const pink = "#f697b8", silver = "#c4b7c6", rose = "#d499b0";
const mirror = {"(":")", ")":"(", "/":"\\", "\\":"/"};

export function startBackground(canvas) {
  const ctx = canvas.getContext("2d");
  const terminal = document.getElementById("terminal");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let timer;

  function paint() {
    clearTimeout(timer);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (document.hidden || !w || (!terminal.hidden && terminal.classList.contains("max"))) return;
    if (h <= 500) {
      canvas.width = 0;
      return;
    }
    const scale = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) {
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const t = reduced.matches ? 0 : performance.now() / 1000;
    const phone = w <= 760;
    const side = Math.max(.085*w, (w-1120)/2);
    const band = phone ? 42 : Math.max(.075*h, (h-820)/2);
    const below = phone && !terminal.hidden ? terminal.getBoundingClientRect().bottom : h-band;

    function text(str, x, y, size, color) {
      ctx.font = `${size}px "Fira Code", monospace`;
      ctx.fillStyle = color;
      ctx.fillText(str, Math.round(x), Math.round(y));
    }

    // Stars stay put when the window is moved across the desktop.
    let seed = 131;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < w*h/9200; i++) {
      const x = random()*w, y = random()*h;
      if (phone && !terminal.hidden && y < below) continue;
      ctx.globalAlpha = .48 + .32*Math.sin(t*1.4+i);
      text(".+.*."[i%5], x, y, i%2 ? 13 : 10, i%3 ? silver : pink);
    }
    ctx.globalAlpha = 1;
    if (!phone) {
      const s = Math.min(17, Math.floor(side/7.4));
      const x = Math.round(side/2 - 3.3*s), y = Math.round(.31*h);
      const blink = t%4.6 > 4.35;
      const wag = Math.sin(t*2.5) > 0;
      const face = blink ? "-.-" : t%8 > 6 ? "^.^" : "o.o";
      const kitten = [
        "  /\\_/\\",
        " (="+face+"=)"+(wag ? " (" : "  )"),
        "  /   \\"+(wag ? "   )" : "  ("),
        " (|   |)  )",
        " (u)_(u)-'",
      ];
      kitten.forEach((line, i) => text(line, x, y+i*s, s, i === 1 ? pink : silver));
      if (t%8 > 6) text("<3", x+3*s, y-s*(1+(t%8-6)*.6), s*.9, pink);

      const right = w-side/2-3.3*s, bed = Math.round(.67*h);
      const breath = Math.round(Math.sin(t*2));
      text(" /\\_/\\___", right, bed+breath, s, rose);
      text("(=-.-=)   )", right, bed+s, s, pink);
      text(" u---u~~~'", right, bed+2*s, s, rose);
      for (let i = 0; i < 3; i++) {
        const z = (t*.28 + i/3)%1;
        ctx.globalAlpha = 1-z*.8;
        text(z < .6 ? "z" : "Z", right+(3+2*z)*s, bed-(.8+2.5*z)*s, s*(.7+z*.3), silver);
      }
      ctx.globalAlpha = 1;
      const star = (t%17)/5;
      if (star < 1) {
        ctx.globalAlpha = Math.sin(star*Math.PI);
        text("*---...", w*(.82-star*.42), band*(.25+star*.6), 13, rose);
        ctx.globalAlpha = 1;
      }
    }

    // A kitten chases a ball of yarn back and forth below the terminal.
    const size = Math.min(16, Math.floor(band/3.6));
    const pace = t / Math.max(6, w/95) - .6;
    const left = Math.cos(pace) < 0;
    const step = Math.floor(t*5)%2;
    const cx = w/2 + Math.sin(pace)*(w/2-10*size);
    const ground = Math.round(below+band/2+size*1.25);
    const cat = [
      (step ? " (" : " )")+" ___/\\_/\\",
      (step ? "  )" : " ( ")+"/ (=^.^=)",
      step ? "  '-u--uu-'" : "  'u--u--u'",
    ];
    cat.forEach((line, i) => {
      const row = left ? [...line.padEnd(12)].reverse().map(c => mirror[c] || c).join("") : line;
      text(row, cx-3.6*size, ground+(i-2)*size, size, i===1 ? rose : silver);
    });
    const ball = cx+(left ? -1 : 1)*(6.5+Math.sin(t*2))*size;
    text(left ? "(@)~~" : "~~(@)", ball-1.5*size, ground-Math.abs(Math.sin(t*3))*size*.6, size, pink);
    if (!reduced.matches) timer = setTimeout(paint, 140);
  }

  const observer = new ResizeObserver(paint);
  observer.observe(canvas);
  observer.observe(terminal);
  document.addEventListener("visibilitychange", paint);
  reduced.addEventListener("change", paint);
}
