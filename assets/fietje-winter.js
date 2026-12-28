(() => {
  const assetDirectory = new URL(".", document.currentScript.src);
  const button = document.querySelector(".peek-button");
  const manual = document.getElementById("cameo-card");
  const floating = document.getElementById("floating-fietje");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const frameSize = 312;
  const canvasSize = 352;
  const hopScale = 285 / 270;
  const hopBottoms = [285, 285, 285, 286, 291, 291, 274, 259, 251, 264, 276, 288, 287, 286, 286, 286];
  const visitKey = "cbw_fietje_winter_hops";
  const visitLimit = 4;
  const firstDelay = 12000;
  const repeatDelay = 210000;
  const clamp = value => Math.max(0, Math.min(1, value));
  const lerp = (from, to, phase) => from + (to - from) * phase;
  const still = (x, sheet = "wave", frame = 0) => ({x, lift: 0, sheet, frame});

  function hop(ms, from, to) {
    const frame = Math.min(15, Math.floor(ms / 80));
    const phase = Math.max(0, Math.min(15, ms / 80 - .5));
    const a = Math.floor(phase);
    const bottom = lerp(hopBottoms[a], hopBottoms[Math.min(15, a + 1)], phase - a);
    return {
      x: lerp(from, to, clamp((ms - 475) / 400)),
      lift: Math.max(0, (286 - bottom) * hopScale),
      sheet: "hop",
      frame
    };
  }

  // The original winter preview moves sideways only while the feet are airborne.
  function poseAt(ms) {
    if (ms < 1280) return hop(ms, 110, 41);
    if (ms < 1700) return still(41, "hop", 15);
    if (ms < 2980) return hop(ms - 1700, 41, 4);
    if (ms < 3260) return still(4, "hop", 15);
    if (ms < 4860) return still(4, "wave", Math.floor((ms - 3260) / 100));
    if (ms < 5400) return still(4);
    if (ms < 6680) return hop(ms - 5400, 4, 43);
    if (ms < 6830) return still(43, "hop", 15);
    if (ms < 8110) return hop(ms - 6830, 43, 110);
    return null;
  }

  async function loadSheet(name) {
    const image = new Image();
    image.src = new URL(`fietje-${name}.webp`, assetDirectory).href;
    await image.decode();
    if (image.naturalWidth !== frameSize * 4 || image.naturalHeight !== frameSize * 4) {
      throw new Error(`Unexpected Fietje sheet size: ${name}`);
    }
    return image;
  }

  let visits = 0;
  try { visits = Math.max(0, Math.min(visitLimit, Number(sessionStorage.getItem(visitKey)) || 0)); } catch {}
  let timer;
  let animation;
  let active;

  function setExpanded(expanded) {
    manual.setAttribute("aria-hidden", String(!expanded));
    button.setAttribute("aria-expanded", String(expanded));
    button.dispatchEvent(new Event("fietje-visibility"));
  }

  function closeVisit() {
    if (!active) return;
    cancelAnimationFrame(animation);
    active.figure.style.transform = "translateX(110%)";
    if (active.stage === manual) setExpanded(false);
    else floating.hidden = true;
    active = null;
  }

  function render(pose, sheets) {
    const {canvas, context, figure, shadow} = active;
    figure.style.transform = `translateX(${pose.x}%)`;
    canvas.style.transform = `translateY(${-100 * pose.lift / canvasSize}%)`;
    const flight = clamp(pose.lift / 38);
    shadow.style.transform = `scale(${1 - .32 * flight})`;
    shadow.style.opacity = String(.13 - .075 * flight);

    const key = `${pose.sheet}-${pose.frame}`;
    if (active.lastFrame === key) return;
    const sx = (pose.frame % 4) * frameSize;
    const sy = Math.floor(pose.frame / 4) * frameSize;
    const size = pose.sheet === "hop" ? frameSize * hopScale : frameSize;
    const x = (canvasSize - size) / 2;
    const y = pose.sheet === "hop" ? 315 - hopBottoms[pose.frame] * hopScale : x;
    context.clearRect(0, 0, canvasSize, canvasSize);
    context.drawImage(sheets[pose.sheet], sx, sy, frameSize, frameSize, x, y, size, size);
    active.lastFrame = key;
  }

  function startVisit(stage, sheets) {
    const canvas = stage.querySelector("canvas");
    const context = canvas.getContext("2d");
    if (!context) return false;
    closeVisit();
    active = {stage, canvas, context, figure: stage.querySelector(".fietje-figure"), shadow: stage.querySelector(".fietje-shadow")};
    if (stage === manual) setExpanded(true);
    else floating.hidden = false;

    if (reduced.matches) {
      render(still(4), sheets);
      return true;
    }

    let start;
    const tick = now => {
      start ??= now;
      const pose = poseAt(now - start);
      if (!pose) {
        closeVisit();
        return;
      }
      render(pose, sheets);
      animation = requestAnimationFrame(tick);
    };
    render(still(110), sheets);
    animation = requestAnimationFrame(tick);
    return true;
  }

  Promise.all([loadSheet("hop"), loadSheet("wave")]).then(([hop, wave]) => {
    const sheets = {hop, wave};
    function schedule(delay) {
      clearTimeout(timer);
      if (reduced.matches || document.hidden || visits >= visitLimit) return;
      timer = setTimeout(() => {
        if (active || document.hidden) {
          schedule(firstDelay);
          return;
        }
        if (startVisit(floating, sheets)) {
          visits += 1;
          try { sessionStorage.setItem(visitKey, String(visits)); } catch {}
          schedule(repeatDelay);
        }
      }, delay);
    }

    button.addEventListener("click", () => {
      if (active?.stage === manual) closeVisit();
      else startVisit(manual, sheets);
    });
    function resetVisits() {
      closeVisit();
      schedule(visits ? repeatDelay : firstDelay);
    }
    document.addEventListener("visibilitychange", resetVisits);
    reduced.addEventListener("change", resetVisits);
    button.disabled = false;
    schedule(visits ? repeatDelay : firstDelay);
  }).catch(() => {
    button.hidden = true;
  });
})();
