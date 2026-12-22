const terminal = document.querySelector("#terminal");
const bar = document.querySelector("#bar");
const grip = document.querySelector("#grip");
const restore = document.querySelector("#restore");
const phone = matchMedia("(max-width:760px),(max-height:500px)");
const clamp = (x, min, max) => Math.min(max, Math.max(min, x));

function place(x, y, w, h) {
  if (phone.matches || terminal.classList.contains("max")) return;
  w = clamp(w, 550, innerWidth);
  h = clamp(h, 375, innerHeight);
  Object.assign(terminal.style, {
    width:w+"px", height:h+"px",
    left:clamp(x, 0, innerWidth-w)+"px",
    top:clamp(y, 0, innerHeight-h)+"px"
  });
}

for (const handle of [bar,grip]) {
  handle.onpointerdown = e => {
    if (e.target.closest("button") || e.button !== 0 || phone.matches) return;
    const {x,y,width,height} = terminal.getBoundingClientRect();
    handle.setPointerCapture(e.pointerId);
    handle.onpointermove = event => {
      const dx = event.clientX - e.clientX, dy = event.clientY - e.clientY;
      if (handle === bar) place(x+dx, y+dy, width, height);
      else place(x, y, width+dx, height+dy);
    };
  };
  handle.onlostpointercapture = () => { handle.onpointermove = null; };
}

export function adjustWindow(key, resize) {
  const {x,y,width,height} = terminal.getBoundingClientRect();
  const dx = key === "arrowleft" ? -24 : key === "arrowright" ? 24 : 0;
  const dy = key === "arrowup" ? -24 : key === "arrowdown" ? 24 : 0;
  if (resize) place(x,y,width+dx,height+dy);
  else place(x+dx,y+dy,width,height);
}

export function maximize() {
  if (!phone.matches && !terminal.classList.toggle("max") && terminal.style.width) adjustWindow("");
}
export function minimize() {
  terminal.hidden = !terminal.hidden;
  restore.hidden = !terminal.hidden;
  if (terminal.hidden) restore.focus();
  else if (terminal.style.width) adjustWindow("");
}

document.querySelector("#zoom").onclick = maximize;
document.querySelector("#minimize").onclick = restore.onclick = minimize;
bar.ondblclick = e => { if (!e.target.closest("button")) maximize(); };
window.addEventListener("resize", () => {
  if (!terminal.hidden && terminal.style.width) adjustWindow("");
});
