const menu = document.querySelector("#menu");
const workspace = document.querySelector("#workspace");
const modeLabel = document.querySelector("#modeLabel");
const progressLabel = document.querySelector("#progressLabel");
const promptTitle = document.querySelector("#promptTitle");
const promptCopy = document.querySelector("#promptCopy");
const outlineLayer = document.querySelector("#outlineLayer");
const traceCanvas = document.querySelector("#traceCanvas");
const ctx = traceCanvas.getContext("2d");
const clearBtn = document.querySelector("#clearBtn");
const backBtn = document.querySelector("#backBtn");
const nextBtn = document.querySelector("#nextBtn");
const wordRow = document.querySelector("#wordRow");
const wordInput = document.querySelector("#wordInput");
const startWordBtn = document.querySelector("#startWordBtn");

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const NUMBERS = "0123456789".split("");

let mode = null;
let items = [];
let index = 0;
let drawing = false;
let currentPath = [];
let paths = [];
let currentWord = "";

function resizeCanvas() {
  const rect = traceCanvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  traceCanvas.width = Math.round(rect.width * dpr);
  traceCanvas.height = Math.round(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  redrawTrace();
}

function redrawTrace() {
  const rect = traceCanvas.getBoundingClientRect();
  ctx.clearRect(0, 0, rect.width, rect.height);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(124, 231, 197, 0.92)";
  ctx.lineWidth = 10;
  for (const path of paths) {
    if (path.length < 2) continue;
    ctx.beginPath();
    ctx.moveTo(path[0].x, path[0].y);
    for (const point of path.slice(1)) ctx.lineTo(point.x, point.y);
    ctx.stroke();
  }
  if (currentPath.length > 1) {
    ctx.beginPath();
    ctx.moveTo(currentPath[0].x, currentPath[0].y);
    for (const point of currentPath.slice(1)) ctx.lineTo(point.x, point.y);
    ctx.stroke();
  }
}

function clearTrace() {
  paths = [];
  currentPath = [];
  redrawTrace();
}

function normalizeWord(value) {
  return value.replace(/\s+/g, " ").trim();
}

function splitWordSequence(value) {
  return normalizeWord(value)
    .split("#")
    .map(part => part.trim())
    .filter(Boolean);
}

function renderOutline(text) {
  const content = text
    .split("")
    .map(char => {
      if (char === " ") {
        return `<div class="letter-gap" aria-hidden="true"></div>`;
      }
      return `<div class="letter-box"><svg viewBox="0 0 180 220" class="letter-svg" aria-hidden="true"><text x="90" y="162" text-anchor="middle" class="letter-text">${char.toUpperCase()}</text></svg></div>`;
    })
    .join("");

  outlineLayer.innerHTML = `
    <foreignObject x="0" y="0" width="1200" height="500">
      <div xmlns="http://www.w3.org/1999/xhtml" class="word-stage">
        ${content}
      </div>
    </foreignObject>
  `;
}

function updateHud() {
  modeLabel.textContent = mode[0].toUpperCase() + mode.slice(1);
  if (mode === "alphabet") {
    progressLabel.textContent = `${items[index].char} / Z`;
    promptTitle.textContent = `Trace ${items[index].char}`;
    promptCopy.textContent = "Trace inside the outline, then press Next or Enter.";
  } else if (mode === "numbers") {
    progressLabel.textContent = `${items[index].char} / 9`;
    promptTitle.textContent = `Trace ${items[index].char}`;
    promptCopy.textContent = "Trace inside the outline, then press Next or Enter.";
  } else {
    const total = items.length;
    const current = items[index];
    progressLabel.textContent = `${index + 1} / ${total}`;
    promptTitle.textContent = "Trace the text";
    promptCopy.textContent = `Segment ${index + 1} of ${total}. Press Next or Enter to move on.`;
    if (current) {
      wordInput.value = current.rawInput;
    }
  }
}

function render() {
  if (!mode || !items.length) return;
  const item = items[index];
  if (mode === "alphabet" || mode === "numbers") {
    renderOutline(item.char);
  } else {
    renderOutline(item.display);
  }
  updateHud();
  clearTrace();
}

function setControlsEnabled(enabled) {
  nextBtn.disabled = !enabled;
  clearBtn.disabled = !enabled;
}

function startMode(nextMode) {
  mode = nextMode;
  menu.hidden = true;
  workspace.hidden = false;
  wordRow.hidden = mode !== "word";
  if (mode === "alphabet") {
    items = ALPHABET.map(char => ({ char }));
    index = 0;
    setControlsEnabled(true);
    render();
    return;
  }
  if (mode === "numbers") {
    items = NUMBERS.map(char => ({ char }));
    index = 0;
    setControlsEnabled(true);
    render();
    return;
  }
  items = [];
  index = 0;
  currentWord = "";
  setControlsEnabled(false);
  wordInput.value = "";
  wordInput.focus();
  progressLabel.textContent = "0 / 0";
  modeLabel.textContent = "Word";
  promptTitle.textContent = "Type a word, sentence, or # sequence";
  promptCopy.textContent = "Use # to split the text into separate screens. Example: cat#dog.";
  outlineLayer.innerHTML = "";
  clearTrace();
}

function finishSession() {
  mode = null;
  items = [];
  index = 0;
  menu.hidden = false;
  workspace.hidden = true;
  clearTrace();
}

function advance() {
  if (!mode || !items.length) return;
  index += 1;
  if (index >= items.length) {
    finishSession();
    return;
  }
  render();
}

function startWordSession() {
  const segments = splitWordSequence(wordInput.value);
  if (!segments.length) return;
  currentWord = wordInput.value;
  items = segments.map(segment => ({ display: segment, rawInput: wordInput.value }));
  index = 0;
  setControlsEnabled(true);
  render();
}

function pointFromEvent(e) {
  const rect = traceCanvas.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

traceCanvas.addEventListener("pointerdown", e => {
  drawing = true;
  traceCanvas.setPointerCapture(e.pointerId);
  currentPath = [pointFromEvent(e)];
});

traceCanvas.addEventListener("pointermove", e => {
  if (!drawing) return;
  currentPath.push(pointFromEvent(e));
  redrawTrace();
});

function endStroke() {
  if (!drawing) return;
  drawing = false;
  if (currentPath.length > 1) paths.push([...currentPath]);
  currentPath = [];
  redrawTrace();
}

traceCanvas.addEventListener("pointerup", endStroke);
traceCanvas.addEventListener("pointercancel", endStroke);
traceCanvas.addEventListener("pointerleave", endStroke);

menu.addEventListener("click", e => {
  const button = e.target.closest("[data-mode]");
  if (!button) return;
  startMode(button.dataset.mode);
});

clearBtn.addEventListener("click", clearTrace);
backBtn.addEventListener("click", finishSession);
nextBtn.addEventListener("click", advance);
startWordBtn.addEventListener("click", startWordSession);
wordInput.addEventListener("keydown", e => {
  if (e.key === "Enter") {
    e.preventDefault();
    startWordSession();
  }
});

window.addEventListener("resize", resizeCanvas);
window.addEventListener("keydown", e => {
  if (e.key === "Escape") finishSession();
  if (e.key.toLowerCase() === "c" && !e.ctrlKey && !e.metaKey && !e.altKey) {
    if (mode) clearTrace();
  }
  if (e.key === "Enter") {
    if (!mode) return;
    if (mode === "word" && !items.length) {
      startWordSession();
      return;
    }
    advance();
  }
});

resizeCanvas();
finishSession();
