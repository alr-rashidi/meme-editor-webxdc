// Pure Vanilla JS Text Overlay Editor
(() => {
  const $ = (id) => document.getElementById(id);
  const stage = $("stage");
  const preview = $("preview");
  const panel = $("panel");
  const fileInput = $("file");
  const addTextBtn = $("add-text");
  const removeTextBtn = $("remove-text");
  const downloadBtn = $("download");
  const sendChatBtn = $("send-chat");
  const progressEl = $("progress");
  const progressBar = $("progress-bar");
  const progressLabel = $("progress-label");

  let gifBytes = null;
  let isGif = false;
  let imgNaturalW = 800;
  let imgNaturalH = 500;
  let layers = [];
  let selected = null;
  let lastName = "output";

  // Check WebXDC availability
  if (window.webxdc && typeof window.webxdc.sendToChat === "function") {
    sendChatBtn.hidden = false;
  } else {
    downloadBtn.hidden = false;
  }

  // All panel input control IDs
  const ctrls = [
    "t-text",
    "t-font",
    "t-weight",
    "t-size",
    "t-color",
    "t-bg",
    "t-bg-alpha",
    "t-pad",
    "t-radius",
    "t-fullbg",
    "t-sx",
    "t-sy",
    "t-sb",
    "t-sc",
  ];

  // Helper to convert hex & alpha to rgba string
  function hexToRgba(hex, a) {
    if (!hex || hex[0] !== "#") return `rgba(0,0,0,${a})`;
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }

  // Helper to extract x, y coordinates from Pointer or Touch events
  function getEventCoords(e) {
    if (e.touches && e.touches.length > 0) {
      return { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
    if (e.changedTouches && e.changedTouches.length > 0) {
      return { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY };
    }
    return { x: e.clientX, y: e.clientY };
  }

  // Initial stage setup
  function fitStage() {
    if (!imgNaturalW || !imgNaturalH) return;
    const parent = stage.parentElement;
    const maxW = Math.min(800, parent ? parent.clientWidth - 32 : 720);
    const maxH = window.innerHeight * 0.7;
    const ratio = imgNaturalW / imgNaturalH;
    let w = maxW;
    let h = w / ratio;
    if (h > maxH) {
      h = maxH;
      w = h * ratio;
    }
    stage.style.width = Math.max(280, w) + "px";
    stage.style.height = Math.max(200, h) + "px";
  }

  window.addEventListener("resize", () => {
    fitStage();
    layers.forEach(positionLayer);
  });

  // Load Image / GIF
  fileInput.addEventListener("change", async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    preview.src = url;
    isGif = /gif/i.test(f.type) || /\.gif$/i.test(f.name);
    if (isGif) {
      try {
        gifBytes = new Uint8Array(await f.arrayBuffer());
      } catch (err) {
        console.warn("Could not read GIF arrayBuffer", err);
        gifBytes = null;
      }
    } else {
      gifBytes = null;
    }
    preview.onload = () => {
      imgNaturalW = preview.naturalWidth || 800;
      imgNaturalH = preview.naturalHeight || 500;
      fitStage();
      addTextBtn.disabled = false;
      downloadBtn.disabled = false;
      sendChatBtn.disabled = false;
      layers.forEach(positionLayer);
    };
  });

  // ---- Text Layer Creation & Management ----
  function createLayer(presetText) {
    const bgEl = document.createElement("div");
    bgEl.className = "bg-strip";
    bgEl.style.display = "none";
    stage.appendChild(bgEl);

    const el = document.createElement("div");
    el.className = "text-layer";
    stage.appendChild(el);

    // Initial layer properties default state
    const defaultProps = {
      "t-text": presetText || "New Text",
      "t-font": "sans-serif",
      "t-weight": "bold",
      "t-size": "32",
      "t-color": "#000000",
      "t-bg": "#ffffff",
      "t-bg-alpha": "1",
      "t-pad": "10",
      "t-radius": "6",
      "t-fullbg": false,
      "t-sx": "0",
      "t-sy": "0",
      "t-sb": "0",
      "t-sc": "#000000",
    };

    const layer = {
      el,
      bgEl,
      xPct: 0.5,
      yPct: 0.3 + (layers.length % 5) * 0.12,
      props: defaultProps,
    };

    layers.push(layer);

    // Attach click and drag events
    attachDrag(layer);

    // Select this layer immediately, which populates the panel controls!
    select(layer);
    return layer;
  }

  // SELECT LAYER: Populates panel inputs with selected text's properties
  function select(layer) {
    if (!layer) return;
    selected = layer;

    // Show active panel state
    panel.classList.remove("hide");

    // Highlight selected DOM element on stage
    layers.forEach((l) => l.el.classList.toggle("selected", l === layer));

    // Fill all panel input values with the selected layer's specific properties
    if (layer.props) {
      ctrls.forEach((id) => {
        const input = $(id);
        if (!input) return;
        const val = layer.props[id];
        if (input.type === "checkbox") {
          input.checked = !!val;
        } else {
          input.value = val !== undefined ? val : "";
        }
      });

      // Update opacity label if present
      if ($("bg-alpha-val")) {
        $("bg-alpha-val").textContent = layer.props["t-bg-alpha"] || "0.5";
      }
    }

    applyStyle(layer);
    positionLayer(layer);
  }

  // Apply style to a layer based on its props
  function applyStyle(targetLayer) {
    const layer = targetLayer || selected;
    if (!layer || !layer.props) return;

    const p = layer.props;
    const el = layer.el;
    const bgEl = layer.bgEl;

    el.textContent = p["t-text"] || "";
    el.style.fontFamily = p["t-font"] || "sans-serif";
    el.style.fontWeight = p["t-weight"] || "normal";
    el.style.fontSize = (p["t-size"] || 32) + "px";
    el.style.color = p["t-color"] || "#ffffff";

    const bg = hexToRgba(
      p["t-bg"] || "#000000",
      parseFloat(p["t-bg-alpha"] ?? 0.5),
    );
    const pad = (p["t-pad"] ?? 10) + "px";
    const radius = (p["t-radius"] ?? 6) + "px";
    const fullBg = !!p["t-fullbg"];

    el.style.padding = pad;
    if (fullBg) {
      el.style.backgroundColor = "transparent";
      el.style.borderRadius = "0";
      bgEl.style.display = "block";
      bgEl.style.backgroundColor = bg;
      bgEl.style.borderRadius = radius;
    } else {
      el.style.backgroundColor = bg;
      el.style.borderRadius = radius;
      bgEl.style.display = "none";
    }

    const sx = p["t-sx"] ?? 2;
    const sy = p["t-sy"] ?? 2;
    const sb = p["t-sb"] ?? 4;
    const sc = p["t-sc"] || "#000000";
    el.style.textShadow = `${sx}px ${sy}px ${sb}px ${sc}`;
  }

  // Position layer on stage
  function positionLayer(layer) {
    if (!layer || !layer.el) return;
    layer.el.style.left = layer.xPct * 100 + "%";
    layer.el.style.top = layer.yPct * 100 + "%";

    // Full width strip aligns horizontally with stage, vertically with layer
    if (layer.bgEl) {
      layer.bgEl.style.left = "50%";
      layer.bgEl.style.top = layer.yPct * 100 + "%";
      const h = layer.el.offsetHeight || 40;
      layer.bgEl.style.height = h + "px";
    }
  }

  // Attach control input change listeners
  ctrls.forEach((id) => {
    const input = $(id);
    if (!input) return;
    const ev = input.type === "checkbox" ? "change" : "input";
    input.addEventListener(ev, () => {
      if (selected && selected.props) {
        // Save panel value into selected layer's props
        selected.props[id] =
          input.type === "checkbox" ? input.checked : input.value;
        if (id === "t-bg-alpha" && $("bg-alpha-val")) {
          $("bg-alpha-val").textContent = input.value;
        }
      }
      applyStyle(selected);
      if (selected) positionLayer(selected);
    });
  });

  // Attach Drag & Click-to-Select listener on text layers
  function attachDrag(layer) {
    const el = layer.el;
    let sx, sy, startX, startY;
    let isDragging = false;

    // Extracted Handler: Drag Start
    function handleDragStart(e) {
      select(layer);
      isDragging = true;

      if (e.pointerId !== undefined && el.setPointerCapture) {
        el.setPointerCapture(e.pointerId);
      }

      const coords = getEventCoords(e);
      const r = stage.getBoundingClientRect();
      sx = coords.x;
      sy = coords.y;
      startX = layer.xPct * r.width;
      startY = layer.yPct * r.height;

      if (e.cancelable) e.preventDefault();
    }

    // Extracted Handler: Drag Move
    function handleDragMove(e) {
      const hasPointer = e.pointerId !== undefined && el.hasPointerCapture && el.hasPointerCapture(e.pointerId);
      if (!isDragging && !hasPointer) return;

      const r = stage.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;

      const coords = getEventCoords(e);
      const nx = Math.max(0, Math.min(r.width, startX + (coords.x - sx)));
      const ny = Math.max(0, Math.min(r.height, startY + (coords.y - sy)));
      layer.xPct = nx / r.width;
      layer.yPct = ny / r.height;
      positionLayer(layer);

      if (e.cancelable) e.preventDefault();
    }

    // Extracted Handler: Drag End
    function handleDragEnd(e) {
      isDragging = false;
      if (e.pointerId !== undefined && el.hasPointerCapture && el.hasPointerCapture(e.pointerId)) {
        el.releasePointerCapture(e.pointerId);
      }
    }

    // Bind Pointer Events
    el.addEventListener("pointerdown", handleDragStart);
    el.addEventListener("pointermove", handleDragMove);
    el.addEventListener("pointerup", handleDragEnd);

    // Bind Touch Events
    el.addEventListener("touchstart", handleDragStart, { passive: false });
    el.addEventListener("touchmove", handleDragMove, { passive: false });
    el.addEventListener("touchend", handleDragEnd);
    el.addEventListener("touchcancel", handleDragEnd);

    // Double-click to edit text content directly
    el.addEventListener("dblclick", () => {
      select(layer);
      const input = $("t-text");
      if (input) input.focus();
    });
  }

  // Buttons actions
  addTextBtn.addEventListener("click", () => createLayer());

  removeTextBtn.addEventListener("click", () => {
    if (!selected) return;
    selected.el.remove();
    if (selected.bgEl) selected.bgEl.remove();
    layers = layers.filter((l) => l !== selected);
    selected = layers[layers.length - 1] || null;
    if (selected) {
      select(selected);
    } else {
      panel.classList.add("hide");
    }
  });

  // Quick positioning buttons
  document.querySelectorAll(".pbtn").forEach((b) =>
    b.addEventListener("click", () => {
      if (!selected) return;
      const r = stage.getBoundingClientRect();
      const h = selected.el.offsetHeight || 30;
      const margin = 12;
      const yTop = (h / 2 + margin) / r.height;
      const yBot = (r.height - h / 2 - margin) / r.height;
      const pos = b.dataset.pos;
      if (pos === "tc") {
        selected.yPct = yTop;
        selected.xPct = 0.5;
      } else if (pos === "mc") {
        selected.yPct = 0.5;
        selected.xPct = 0.5;
      } else if (pos === "bc") {
        selected.yPct = yBot;
        selected.xPct = 0.5;
      }
      positionLayer(selected);
    }),
  );

  // D-Pad navigation
  document.querySelectorAll(".d[data-dir]").forEach((b) =>
    b.addEventListener("click", () => {
      if (!selected) return;
      const r = stage.getBoundingClientRect();
      const dx = { left: -10, right: 10, up: 0, down: 0 }[b.dataset.dir] || 0;
      const dy = { left: 0, right: 0, up: -10, down: 10 }[b.dataset.dir] || 0;
      selected.xPct = Math.max(0, Math.min(1, selected.xPct + dx / r.width));
      selected.yPct = Math.max(0, Math.min(1, selected.yPct + dy / r.height));
      positionLayer(selected);
    }),
  );

  // Extracted Handler: Deselect when clicking/touching empty space on stage
  function handleStageDeselect(e) {
    if (e.target === stage || e.target === preview) {
      selected = null;
      layers.forEach((l) => l.el.classList.remove("selected"));
      panel.classList.add("hide");
    }
  }

  // Deselect on pointer and touch
  stage.addEventListener("pointerdown", handleStageDeselect);
  stage.addEventListener("touchstart", handleStageDeselect, { passive: true });

  // Number input mouse wheel adjustments
  document.querySelectorAll('input[type="number"]').forEach((inp) => {
    inp.addEventListener(
      "wheel",
      (e) => {
        if (document.activeElement !== inp) inp.focus();
        e.preventDefault();
        const step = parseFloat(inp.step) || 1;
        const min = inp.min !== "" ? parseFloat(inp.min) : -Infinity;
        const max = inp.max !== "" ? parseFloat(inp.max) : Infinity;
        const cur = parseFloat(inp.value) || 0;
        const dir = e.deltaY < 0 ? 1 : -1;
        const next = Math.min(max, Math.max(min, cur + dir * step));
        inp.value = next;
        inp.dispatchEvent(new Event("input", { bubbles: true }));
      },
      { passive: false },
    );
  });

  // ---- Canvas Export Functions ----
  function roundRectPath(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawLayersOnCanvas(ctx, W, H, scale) {
    layers.forEach((layer) => {
      const p = layer.props;
      if (!p) return;

      const font = p["t-font"] || "sans-serif";
      const weight = p["t-weight"] || "normal";
      const size = parseFloat(p["t-size"] || 32) * scale;
      const color = p["t-color"] || "#000000";
      const bg = hexToRgba(
        p["t-bg"] || "#ffffff",
        parseFloat(p["t-bg-alpha"] ?? 1),
      );
      const pad = parseFloat(p["t-pad"] ?? 10) * scale;
      const radius = parseFloat(p["t-radius"] ?? 6) * scale;
      const fullBg = !!p["t-fullbg"];
      const text = p["t-text"] || "";
      const sx = parseFloat(p["t-sx"] ?? 2) * scale;
      const sy = parseFloat(p["t-sy"] ?? 2) * scale;
      const sb = parseFloat(p["t-sb"] ?? 4) * scale;
      const sc = p["t-sc"] || "#000000";

      ctx.font = `${weight} ${size}px ${font}`;
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";

      const lines = text.split("\n");
      const lineH = size * 1.3;
      const textH = lineH * lines.length;
      const textW = Math.max(...lines.map((l) => ctx.measureText(l).width), 20);

      const cx = layer.xPct * W;
      const cy = layer.yPct * H;
      const boxW = textW + pad * 2;
      const boxH = textH + pad * 2;

      // Background
      ctx.fillStyle = bg;
      if (fullBg) {
        ctx.fillRect(0, cy - boxH / 2, W, boxH);
      } else {
        const bx = cx - boxW / 2;
        const by = cy - boxH / 2;
        roundRectPath(ctx, bx, by, boxW, boxH, radius);
        ctx.fill();
      }

      // Shadow + Text rendering
      ctx.save();
      ctx.shadowColor = sc;
      ctx.shadowOffsetX = sx;
      ctx.shadowOffsetY = sy;
      ctx.shadowBlur = sb;
      ctx.fillStyle = color;
      lines.forEach((ln, i) => {
        const y = cy - textH / 2 + lineH / 2 + i * lineH;
        ctx.fillText(ln, cx, y);
      });
      ctx.restore();
    });
  }

  function renderStill() {
    return new Promise((resolve) => {
      const W = imgNaturalW || preview.naturalWidth || 800;
      const H = imgNaturalH || preview.naturalHeight || 500;
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(preview, 0, 0, W, H);
      const stageRect = stage.getBoundingClientRect();
      const scale = stageRect.width > 0 ? W / stageRect.width : 1;
      drawLayersOnCanvas(ctx, W, H, scale);
      canvas.toBlob((b) => resolve(b), "image/png");
    });
  }

  /** Clear a rectangular region of an RGBA buffer to transparent */
  function clearRect(buf, W, H, x, y, w, h) {
    const x0 = Math.max(0, x | 0);
    const y0 = Math.max(0, y | 0);
    const x1 = Math.min(W, (x | 0) + (w | 0));
    const y1 = Math.min(H, (y | 0) + (h | 0));
    for (let row = y0; row < y1; row++) {
      let i = (row * W + x0) * 4;
      for (let col = x0; col < x1; col++) {
        buf[i] = 0;
        buf[i + 1] = 0;
        buf[i + 2] = 0;
        buf[i + 3] = 0;
        i += 4;
      }
    }
  }

  /**
   * Composite a frame (GifReader wrote only the sub-rect) onto the full
   * canvas buffer. Pixels with alpha === 0 are left unchanged (transparency).
   */
  function blitFrame(dest, src, W, H, fx, fy, fw, fh) {
    const x0 = Math.max(0, fx | 0);
    const y0 = Math.max(0, fy | 0);
    const x1 = Math.min(W, (fx | 0) + (fw | 0));
    const y1 = Math.min(H, (fy | 0) + (fh | 0));
    for (let row = y0; row < y1; row++) {
      let i = (row * W + x0) * 4;
      for (let col = x0; col < x1; col++) {
        if (src[i + 3] > 0) {
          dest[i] = src[i];
          dest[i + 1] = src[i + 1];
          dest[i + 2] = src[i + 2];
          dest[i + 3] = src[i + 3];
        }
        i += 4;
      }
    }
  }

  /**
   * Build a power-of-2 palette (max 256) from a list of RGBA frame buffers
   * using a popularity histogram on 15-bit RGB, then nearest-color mapping.
   * Returns { palette: number[] (0xRRGGBB), indexFrames: Uint8Array[] }
   */
  function quantizeFrames(rgbaFrames, W, H) {
    const hist = new Map(); // key: 15-bit color, value: count
    const step = Math.max(1, Math.floor((W * H) / 8000)); // subsample for speed

    for (const rgba of rgbaFrames) {
      for (let i = 0; i < rgba.length; i += 4 * step) {
        if (rgba[i + 3] < 128) continue; // skip near-transparent
        const r5 = rgba[i] >> 3;
        const g5 = rgba[i + 1] >> 3;
        const b5 = rgba[i + 2] >> 3;
        const key = (r5 << 10) | (g5 << 5) | b5;
        hist.set(key, (hist.get(key) || 0) + 1);
      }
    }

    // Sort by frequency, take up to 256
    const sorted = [...hist.entries()].sort((a, b) => b[1] - a[1]);
    let n = Math.min(256, Math.max(2, sorted.length));
    // Palette length must be power of 2 for omggif
    let pow = 1;
    while (pow < n) pow <<= 1;
    n = Math.min(256, pow);

    const palette = new Array(n).fill(0);
    const keyToIndex = new Map();
    for (let i = 0; i < Math.min(n, sorted.length); i++) {
      const key = sorted[i][0];
      const r = ((key >> 10) & 31) << 3;
      const g = ((key >> 5) & 31) << 3;
      const b = (key & 31) << 3;
      palette[i] = (r << 16) | (g << 8) | b;
      keyToIndex.set(key, i);
    }
    // Fill remaining slots with black if needed
    for (let i = sorted.length; i < n; i++) palette[i] = 0;

    // Precompute nearest-index lookup for all 15-bit colors we might see
    const nearest = new Map();
    function findNearest(r, g, b) {
      const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      if (nearest.has(key)) return nearest.get(key);
      if (keyToIndex.has(key)) {
        nearest.set(key, keyToIndex.get(key));
        return keyToIndex.get(key);
      }
      let best = 0;
      let bestD = Infinity;
      for (let i = 0; i < n; i++) {
        const p = palette[i];
        const pr = (p >> 16) & 255;
        const pg = (p >> 8) & 255;
        const pb = p & 255;
        const d =
          (r - pr) * (r - pr) + (g - pg) * (g - pg) + (b - pb) * (b - pb);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      nearest.set(key, best);
      return best;
    }

    const indexFrames = rgbaFrames.map((rgba) => {
      const indexed = new Uint8Array(W * H);
      for (let p = 0, i = 0; p < W * H; p++, i += 4) {
        if (rgba[i + 3] < 128) {
          indexed[p] = 0; // will be transparent index if used
        } else {
          indexed[p] = findNearest(rgba[i], rgba[i + 1], rgba[i + 2]);
        }
      }
      return indexed;
    });

    return { palette, indexFrames };
  }

  /**
   * Render animated GIF with text overlays on every frame.
   * Pure omggif (no Web Workers) — reliable in webxdc / file:// contexts.
   */
  function renderGif() {
    return new Promise((resolve, reject) => {
      if (
        !gifBytes ||
        typeof GifReader === "undefined" ||
        typeof GifWriter === "undefined"
      ) {
        reject(new Error("GIF library (omggif) not available"));
        return;
      }

      let reader;
      try {
        reader = new GifReader(gifBytes);
      } catch (err) {
        reject(err);
        return;
      }

      const W = reader.width;
      const H = reader.height;
      const numFrames = reader.numFrames();
      if (numFrames < 1) {
        reject(new Error("GIF has no frames"));
        return;
      }

      const stageRect = stage.getBoundingClientRect();
      const scale = stageRect.width > 0 ? W / stageRect.width : 1;

      progressEl.hidden = false;
      progressBar.style.width = "0%";
      progressLabel.textContent = "Decoding frames…";

      const canvasBuf = new Uint8ClampedArray(W * H * 4);
      let restoreBuf = null;
      const framePixels = new Uint8ClampedArray(W * H * 4);

      const frameCanvas = document.createElement("canvas");
      frameCanvas.width = W;
      frameCanvas.height = H;
      const frameCtx = frameCanvas.getContext("2d", {
        willReadFrequently: true,
      });

      const rgbaFrames = [];
      const delays = []; // in 1/100 s (GIF units)
      const disposals = [];

      let frameIndex = 0;
      let prevDisposal = 0;
      let prevInfo = null;

      function decodeNext() {
        try {
          if (frameIndex >= numFrames) {
            // All frames decoded → quantize + encode
            progressLabel.textContent = "Quantizing colors…";
            progressBar.style.width = "60%";
            setTimeout(encodeAll, 0);
            return;
          }

          const info = reader.frameInfo(frameIndex);
          const delay = Math.max(2, info.delay || 10); // GIF delay unit = 1/100 s

          if (frameIndex > 0 && prevInfo) {
            if (prevDisposal === 2) {
              clearRect(
                canvasBuf,
                W,
                H,
                prevInfo.x,
                prevInfo.y,
                prevInfo.width,
                prevInfo.height,
              );
            } else if (prevDisposal === 3 && restoreBuf) {
              canvasBuf.set(restoreBuf);
            }
          }

          if ((info.disposal | 0) === 3) {
            restoreBuf = new Uint8ClampedArray(canvasBuf);
          }

          framePixels.fill(0);
          reader.decodeAndBlitFrameRGBA(frameIndex, framePixels);
          blitFrame(
            canvasBuf,
            framePixels,
            W,
            H,
            info.x,
            info.y,
            info.width,
            info.height,
          );

          // Draw composite + text
          frameCtx.putImageData(
            new ImageData(new Uint8ClampedArray(canvasBuf), W, H),
            0,
            0,
          );
          drawLayersOnCanvas(frameCtx, W, H, scale);

          // Snapshot the final RGBA for this frame
          const snap = frameCtx.getImageData(0, 0, W, H).data;
          rgbaFrames.push(new Uint8ClampedArray(snap));
          delays.push(delay);
          disposals.push(info.disposal | 0);

          const pct = Math.round(((frameIndex + 1) / numFrames) * 55);
          progressBar.style.width = pct + "%";
          progressLabel.textContent = `Decoding… ${frameIndex + 1}/${numFrames}`;

          prevDisposal = info.disposal | 0;
          prevInfo = info;
          frameIndex++;
          setTimeout(decodeNext, 0);
        } catch (err) {
          progressEl.hidden = true;
          reject(err);
        }
      }

      function encodeAll() {
        try {
          const { palette, indexFrames } = quantizeFrames(rgbaFrames, W, H);

          progressLabel.textContent = "Encoding GIF…";
          progressBar.style.width = "70%";

          // Estimate buffer size: generous headroom
          const estSize = Math.max(
            1024 * 256,
            W * H * numFrames + palette.length * 3 + 2048,
          );
          let buf = new Uint8Array(estSize);

          const loopCount = reader.loopCount();
          // omggif: loop 0 = infinite; null = no netscape block
          const loopOpt = loopCount === null ? 0 : loopCount;

          let writer = new GifWriter(buf, W, H, {
            palette,
            loop: loopOpt,
          });

          for (let i = 0; i < numFrames; i++) {
            // Grow buffer if needed
            const pos = writer.getOutputBufferPosition();
            if (pos > buf.length * 0.85) {
              const bigger = new Uint8Array(buf.length * 2);
              bigger.set(buf);
              buf = bigger;
              writer.setOutputBuffer(buf);
              writer.setOutputBufferPosition(pos);
            }

            writer.addFrame(0, 0, W, H, indexFrames[i], {
              delay: delays[i],
              disposal: 1, // keep (frames are already fully composited)
            });

            const pct = 70 + Math.round(((i + 1) / numFrames) * 28);
            progressBar.style.width = pct + "%";
            progressLabel.textContent = `Encoding… ${i + 1}/${numFrames}`;
          }

          const len = writer.end();
          const out = buf.slice(0, len);
          const blob = new Blob([out], { type: "image/gif" });

          progressBar.style.width = "100%";
          progressLabel.textContent = "Done";
          progressEl.hidden = true;
          resolve(blob);
        } catch (err) {
          progressEl.hidden = true;
          reject(err);
        }
      }

      decodeNext();
    });
  }

  async function buildBlob() {
    if (!preview.src) return null;

    // Prefer GIF output whenever the source was a GIF
    if (isGif) {
      if (!gifBytes) {
        throw new Error(
          "GIF data could not be read. Please select the file again.",
        );
      }
      const blob = await renderGif();
      lastName = "output.gif";
      return blob;
    }

    const blob = await renderStill();
    lastName = "output.png";
    return blob;
  }

  function triggerDownload(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  downloadBtn.addEventListener("click", async () => {
    downloadBtn.disabled = true;
    try {
      const blob = await buildBlob();
      if (blob) {
        triggerDownload(blob, lastName);
      }
    } catch (err) {
      console.error(err);
      alert("Error in creating image: " + err.message);
    } finally {
      downloadBtn.disabled = false;
      progressEl.hidden = true;
    }
  });

  sendChatBtn.addEventListener("click", async () => {
    if (!window.webxdc || !window.webxdc.sendToChat) return;
    sendChatBtn.disabled = true;
    try {
      const blob = await buildBlob();
      if (!blob) return;
      await window.webxdc.sendToChat({ file: { name: lastName, blob } });
    } catch (err) {
      console.error(err);
      alert("Error in sharing: " + err.message);
    } finally {
      sendChatBtn.disabled = false;
      progressEl.hidden = true;
    }
  });

  // Create initial demo text layer on launch so user can immediately test!
  preview.onload = () => {
    imgNaturalW = preview.naturalWidth || 800;
    imgNaturalH = preview.naturalHeight || 500;
    fitStage();
  };

  // Trigger preview.onload if image is already cached/loaded
  if (preview.complete && preview.naturalWidth) {
    preview.onload();
  }

  fitStage();
})();
