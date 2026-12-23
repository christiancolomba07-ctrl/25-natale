(() => {
  "use strict";

  const UNLOCK_AT = new Date("2026-12-25T00:00:00+01:00");
  const PREVIEW_CODE = "2512";
  const LETTER_SRC = "./assets/lettera-natale.jpg";
  const GALLERY = {
    folder: "./assets/foto/",
    files: [],
    max: 40,
    stopAfterMisses: 5,
  };

  const lockScreen = document.getElementById("lock-screen");
  const mainContent = document.getElementById("main-content");
  const countdownEl = document.getElementById("countdown");
  const previewBtn = document.getElementById("preview-btn");
  const previewModal = document.getElementById("preview-modal");
  const previewForm = document.getElementById("preview-form");
  const previewCode = document.getElementById("preview-code");
  const previewError = document.getElementById("preview-error");
  const previewCancel = document.getElementById("preview-cancel");
  const letterOpen = document.getElementById("letter-open");
  const letterImage = document.getElementById("letter-image");
  const toggleText = document.getElementById("toggle-text");
  const letterText = document.getElementById("letter-text");
  const galleryEl = document.getElementById("gallery");
  const galleryEmpty = document.getElementById("gallery-empty");
  const lightbox = document.getElementById("lightbox");
  const lbImage = document.getElementById("lb-image");
  const lbClose = document.getElementById("lb-close");
  const lbPrev = document.getElementById("lb-prev");
  const lbNext = document.getElementById("lb-next");
  const lbCounter = document.getElementById("lb-counter");
  const lbStage = document.getElementById("lb-stage");
  const lbZoomIn = document.getElementById("lb-zoom-in");
  const lbZoomOut = document.getElementById("lb-zoom-out");
  const lbZoomReset = document.getElementById("lb-zoom-reset");
  const snowCanvas = document.getElementById("snow");
  const lightsEl = document.getElementById("lights");

  const unitEls = {
    days: countdownEl.querySelector('[data-unit="days"]'),
    hours: countdownEl.querySelector('[data-unit="hours"]'),
    minutes: countdownEl.querySelector('[data-unit="minutes"]'),
    seconds: countdownEl.querySelector('[data-unit="seconds"]'),
  };

  let unlocked = false;
  let countdownTimer = null;
  let galleryItems = [];
  let lbIndex = 0;
  let lbZoom = 1;
  let drag = { active: false, x: 0, y: 0, ox: 0, oy: 0 };

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function isPreviewRequested() {
    const params = new URLSearchParams(window.location.search);
    return params.get("preview") === "1";
  }

  function shouldUnlock() {
    return isPreviewRequested() || Date.now() >= UNLOCK_AT.getTime();
  }

  function renderCountdown() {
    const diff = Math.max(0, UNLOCK_AT.getTime() - Date.now());
    const totalSeconds = Math.floor(diff / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    unitEls.days.textContent = pad(days);
    unitEls.hours.textContent = pad(hours);
    unitEls.minutes.textContent = pad(minutes);
    unitEls.seconds.textContent = pad(seconds);
    return diff <= 0;
  }

  function unlock() {
    if (unlocked) return;
    unlocked = true;
    if (countdownTimer) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }
    lockScreen.classList.add("is-leaving");
    lockScreen.setAttribute("inert", "");
    lockScreen.setAttribute("aria-hidden", "true");
    mainContent.hidden = false;
    window.setTimeout(() => {
      lockScreen.hidden = true;
    }, 900);
  }

  function startLock() {
    if (shouldUnlock()) {
      unlock();
      return;
    }
    renderCountdown();
    countdownTimer = window.setInterval(() => {
      if (renderCountdown() || shouldUnlock()) unlock();
    }, 250);
  }

  function enablePreview() {
    const url = new URL(window.location.href);
    url.searchParams.set("preview", "1");
    window.history.replaceState({}, "", url);
    previewModal.hidden = true;
    unlock();
  }

  function showLetterFallback() {
    if (letterOpen.classList.contains("is-missing")) return;
    letterOpen.classList.add("is-missing");
    letterImage.replaceWith(
      Object.assign(document.createElement("p"), {
        className: "letter-fallback",
        textContent:
          "Aggiungi il file assets/lettera-natale.jpg per mostrare la lettera scritta a mano.",
      })
    );
    letterOpen.setAttribute("aria-disabled", "true");
  }

  function loadLetter() {
    letterImage.addEventListener("error", showLetterFallback);
    if (letterImage.complete && letterImage.naturalWidth === 0) showLetterFallback();
  }

  function probeImage(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(src);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  async function loadGallery() {
    const files =
      GALLERY.files.length > 0
        ? GALLERY.files
        : Array.from({ length: GALLERY.max }, (_, i) => `${String(i + 1).padStart(2, "0")}.jpg`);

    const found = [];
    let misses = 0;
    for (const file of files) {
      const src = await probeImage(GALLERY.folder + file);
      if (src) {
        found.push(src);
        misses = 0;
      } else {
        misses += 1;
        if (GALLERY.files.length === 0 && misses >= GALLERY.stopAfterMisses) break;
      }
    }

    galleryItems = found;
    galleryEl.replaceChildren();

    if (!found.length) {
      galleryEmpty.hidden = false;
      return;
    }

    galleryEmpty.hidden = true;
    found.forEach((src, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("aria-label", `Apri foto ${index + 1}`);
      const img = document.createElement("img");
      img.src = src;
      img.alt = `Ricordo ${index + 1}`;
      img.loading = "lazy";
      button.appendChild(img);
      button.addEventListener("click", () => openLightbox("gallery", index));
      galleryEl.appendChild(button);
    });
  }

  function applyZoom() {
    lbImage.style.transform = `translate(${drag.ox}px, ${drag.oy}px) scale(${lbZoom})`;
  }

  function resetZoom() {
    lbZoom = 1;
    drag = { active: false, x: 0, y: 0, ox: 0, oy: 0 };
    applyZoom();
  }

  function openLightbox(mode, index) {
    const isLetter = mode === "letter";
    lbIndex = index || 0;
    lightbox.dataset.mode = mode;
    lightbox.hidden = false;
    lbPrev.hidden = isLetter || galleryItems.length < 2;
    lbNext.hidden = isLetter || galleryItems.length < 2;
    lbCounter.hidden = isLetter;
    resetZoom();
    if (isLetter) {
      lbImage.src = LETTER_SRC;
      lbImage.alt = "Lettera di Natale";
      lbCounter.textContent = "";
    } else {
      showGallerySlide();
    }
    lbClose.focus();
  }

  function showGallerySlide() {
    const src = galleryItems[lbIndex];
    if (!src) return;
    lbImage.src = src;
    lbImage.alt = `Ricordo ${lbIndex + 1}`;
    lbCounter.textContent = `${lbIndex + 1} / ${galleryItems.length}`;
    resetZoom();
  }

  function closeLightbox() {
    lightbox.hidden = true;
    lbImage.removeAttribute("src");
  }

  function stepGallery(dir) {
    if (lightbox.dataset.mode !== "gallery" || galleryItems.length < 2) return;
    lbIndex = (lbIndex + dir + galleryItems.length) % galleryItems.length;
    showGallerySlide();
  }

  function initLightbox() {
    letterOpen.addEventListener("click", () => {
      if (letterOpen.classList.contains("is-missing")) return;
      openLightbox("letter", 0);
    });
    lbClose.addEventListener("click", closeLightbox);
    lbPrev.addEventListener("click", () => stepGallery(-1));
    lbNext.addEventListener("click", () => stepGallery(1));
    lbZoomIn.addEventListener("click", () => {
      lbZoom = Math.min(4, lbZoom + 0.25);
      applyZoom();
    });
    lbZoomOut.addEventListener("click", () => {
      lbZoom = Math.max(1, lbZoom - 0.25);
      if (lbZoom === 1) resetZoom();
      else applyZoom();
    });
    lbZoomReset.addEventListener("click", resetZoom);
    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) closeLightbox();
    });
    lbStage.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        lbZoom = Math.min(4, Math.max(1, lbZoom + (e.deltaY < 0 ? 0.15 : -0.15)));
        if (lbZoom === 1) resetZoom();
        else applyZoom();
      },
      { passive: false }
    );
    lbStage.addEventListener("pointerdown", (e) => {
      if (lbZoom <= 1) return;
      drag.active = true;
      drag.x = e.clientX;
      drag.y = e.clientY;
      lbStage.setPointerCapture(e.pointerId);
    });
    lbStage.addEventListener("pointermove", (e) => {
      if (!drag.active) return;
      drag.ox += e.clientX - drag.x;
      drag.oy += e.clientY - drag.y;
      drag.x = e.clientX;
      drag.y = e.clientY;
      applyZoom();
    });
    lbStage.addEventListener("pointerup", () => {
      drag.active = false;
    });
    document.addEventListener("keydown", (e) => {
      if (lightbox.hidden) return;
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowLeft") stepGallery(-1);
      if (e.key === "ArrowRight") stepGallery(1);
    });
  }

  function initPreview() {
    previewBtn.addEventListener("click", () => {
      previewError.hidden = true;
      previewModal.hidden = false;
      previewCode.value = "";
      previewCode.focus();
    });
    previewCancel.addEventListener("click", () => {
      previewModal.hidden = true;
    });
    previewForm.addEventListener("submit", (e) => {
      e.preventDefault();
      if (previewCode.value.trim() === PREVIEW_CODE) enablePreview();
      else previewError.hidden = false;
    });
  }

  function initLetterText() {
    toggleText.addEventListener("click", () => {
      const open = letterText.hidden;
      letterText.hidden = !open;
      toggleText.setAttribute("aria-expanded", String(open));
      toggleText.textContent = open ? "Nascondi il testo" : "Leggi in formato testo";
    });
  }

  function initLights() {
    const count = 18;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < count; i += 1) {
      const bulb = document.createElement("span");
      bulb.className = "bulb";
      frag.appendChild(bulb);
    }
    lightsEl.appendChild(frag);
  }

  function initSnow() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = snowCanvas.getContext("2d");
    let flakes = [];
    let width = 0;
    let height = 0;
    let raf = 0;

    function resize() {
      width = snowCanvas.width = window.innerWidth;
      height = snowCanvas.height = window.innerHeight;
      const count = Math.min(80, Math.floor(width / 16));
      flakes = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 2.2 + 0.6,
        s: Math.random() * 0.7 + 0.25,
        o: Math.random() * 0.5 + 0.3,
        drift: Math.random() * 0.6 + 0.2,
      }));
    }

    function draw() {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "#f6edd9";
      flakes.forEach((flake) => {
        ctx.globalAlpha = flake.o;
        ctx.beginPath();
        ctx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
        ctx.fill();
        flake.y += flake.s;
        flake.x += Math.sin(flake.y * 0.01) * flake.drift;
        if (flake.y > height) {
          flake.y = -4;
          flake.x = Math.random() * width;
        }
      });
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(draw);
    }

    resize();
    draw();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) cancelAnimationFrame(raf);
      else draw();
    });
  }

  initLights();
  initSnow();
  initPreview();
  initLetterText();
  initLightbox();
  loadLetter();
  loadGallery();
  startLock();
})();
