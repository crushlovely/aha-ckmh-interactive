<script setup>
import { ref, computed, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { syndromeStages } from '../data/syndrome-2-content.js'
// The staging artwork is shown whole; each scene crops the viewBox to a
// progressively wider region, so scrolling zooms out from Stage 0 to the
// full map.
import infographicRaw from '../../_assets/syndrome/stage-5.svg?raw'

const stages = syndromeStages // scene order = stage order (5 scenes)

/* ─── Scroll-driven active stage ─────────────────────────────────────────── */
const activeIndex = ref(0)

const rootEl = ref(null) // scroll-height provider (.syndrome5)
const stageEl = ref(null) // wrapper that receives the inlined SVG

/* ─── Per-stage viewBox crops ─────────────────────────────────────────────────
   [x, y, width, height] in the artwork's 1914×811 coordinate space. Each stage
   reveals progressively more of the map; Stage 4 shows the whole thing. These
   are the tuning knobs — adjust freely to reframe a stage. */
const FULL_VIEWBOX = [0, 0, 1914, 811]
const STAGE_VIEWBOXES = {
  0: [150, 95, 250, 560],
  1: [120, 0, 760, 800],
  2: [110, 0, 1120, 805],
  3: [100, 0, 1500, 808],
  4: FULL_VIEWBOX,
}
const stageViewBox = (n) => STAGE_VIEWBOXES[n] ?? FULL_VIEWBOX

let svg = null

function setupSvg() {
  svg = stageEl.value?.querySelector('svg')
  if (!svg) return
  svg.removeAttribute('width')
  svg.removeAttribute('height')
  svg.setAttribute('role', 'presentation')
  svg.setAttribute('focusable', 'false')
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet')
}

/* ─── viewBox tween (camera pan/zoom between stages) ─────────────────────── */
let vbRAF = null
let currentVB = FULL_VIEWBOX.slice()
// Drives the clip wrapper's aspect-ratio so the crop fits exactly (no leak).
const liveVB = ref(FULL_VIEWBOX.slice())
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const prefersReducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

function applyVB(vb) {
  if (svg) svg.setAttribute('viewBox', vb.join(' '))
  liveVB.value = vb
}

function setViewBox(target, animate) {
  if (vbRAF) cancelAnimationFrame(vbRAF)
  if (!animate || prefersReducedMotion()) {
    currentVB = target.slice()
    applyVB(currentVB)
    return
  }
  const start = currentVB.slice()
  const t0 = performance.now()
  const dur = 650
  const step = (now) => {
    const p = Math.min(1, (now - t0) / dur)
    const e = easeInOutCubic(p)
    const vb = start.map((s, i) => s + (target[i] - s) * e)
    applyVB(vb)
    currentVB = vb
    if (p < 1) vbRAF = requestAnimationFrame(step)
    else currentVB = target.slice()
  }
  vbRAF = requestAnimationFrame(step)
}

function applyActiveStage(animate = true) {
  setViewBox(stageViewBox(activeIndex.value), animate)
}

/* ─── Scroll → scene index ───────────────────────────────────────────────── */
let scrollHandler = null

function currentIndex() {
  if (!rootEl.value) return 0
  const top = rootEl.value.getBoundingClientRect().top + window.scrollY
  const rel = Math.max(0, window.scrollY - top)
  return Math.min(stages.length - 1, Math.floor(rel / window.innerHeight))
}

function onScroll() {
  const i = currentIndex()
  if (i !== activeIndex.value) {
    activeIndex.value = i
    applyActiveStage(true)
  }
}

function scrollToScene(i) {
  if (!rootEl.value) return
  const clamped = Math.max(0, Math.min(stages.length - 1, i))
  const top = rootEl.value.getBoundingClientRect().top + window.scrollY
  window.scrollTo({ top: top + clamped * window.innerHeight, behavior: 'smooth' })
}
const nextScene = () => scrollToScene(activeIndex.value + 1)
const prevScene = () => scrollToScene(activeIndex.value - 1)

const progressLabel = computed(() => `Stage ${activeIndex.value} of ${stages.length - 1}`)

onMounted(() => {
  // Defer to nextTick + RAF so the SVG is rendered and the sticky stage has size.
  nextTick(() =>
    requestAnimationFrame(() => {
      setupSvg()
      activeIndex.value = currentIndex()
      applyActiveStage(false)
      scrollHandler = onScroll
      window.addEventListener('scroll', scrollHandler, { passive: true })
    }),
  )
})

onBeforeUnmount(() => {
  if (scrollHandler) window.removeEventListener('scroll', scrollHandler)
  if (vbRAF) cancelAnimationFrame(vbRAF)
})
</script>

<template>
  <section
    ref="rootEl"
    class="syndrome5"
    :style="{ '--scene-count': stages.length }"
    aria-label="CKM syndrome staging model"
  >
    <!-- Sticky visual stage. Scroll height comes from .syndrome5 (scene-count
         × 100svh); this frame stays pinned while the reader scrolls. -->
    <div class="syndrome5__inner">
      <p class="syndrome5__eyebrow">CKM Staging Model</p>
      <p class="syndrome5__progress-label" aria-hidden="true">{{ progressLabel }}</p>

      <!-- Persistent infographic — the viewBox crops to one stage at a time. -->
      <div class="syndrome5__visual" aria-hidden="true">
        <div
          ref="stageEl"
          class="syndrome5__svg"
          :style="{ '--crop-w': liveVB[2], '--crop-h': liveVB[3] }"
          v-html="infographicRaw"
        ></div>
      </div>

      <!-- One scene per stage. Only the active scene's copy is shown. -->
      <section
        v-for="(stage, i) in stages"
        :key="stage.id"
        class="syndrome5__scene"
        :class="{ 'is-active': i === activeIndex }"
        :inert="i !== activeIndex ? true : undefined"
      >
        <div class="syndrome5__scene-inner">
          <p class="syndrome5__overline">{{ stage.label }}</p>
          <h2 class="syndrome5__headline">{{ stage.title }}</h2>
          <p class="syndrome5__body">{{ stage.description }}</p>

          <ul v-if="stage.factors.length" class="syndrome5__factors">
            <li v-for="factor in stage.factors" :key="factor.id" class="syndrome5__factor">
              <h3 class="syndrome5__factor-title">{{ factor.label }}</h3>
              <p class="syndrome5__factor-desc">{{ factor.description }}</p>
            </li>
          </ul>

          <button
            v-if="i < stages.length - 1"
            type="button"
            class="syndrome5__cue"
            @click="nextScene"
          >
            Continue ↓
          </button>
        </div>
      </section>

      <!-- Progress nav — placed after scenes so keyboard focus flows copy → nav. -->
      <nav class="syndrome5__nav" aria-label="CKM staging progress">
        <button
          type="button"
          class="syndrome5__nav-arrow"
          :disabled="activeIndex === 0"
          aria-label="Previous stage"
          @click="prevScene"
        >
          ‹
        </button>
        <ol class="syndrome5__dots">
          <li
            v-for="(stage, i) in stages"
            :key="stage.id"
            class="syndrome5__dot"
            :class="{ 'is-current': i === activeIndex, 'is-visited': i < activeIndex }"
          >
            <button
              type="button"
              class="syndrome5__dot-btn"
              :aria-label="`Go to ${stage.label}`"
              :aria-current="i === activeIndex ? 'step' : undefined"
              @click="scrollToScene(i)"
            ></button>
          </li>
        </ol>
        <button
          type="button"
          class="syndrome5__nav-arrow"
          :disabled="activeIndex === stages.length - 1"
          aria-label="Next stage"
          @click="nextScene"
        >
          ›
        </button>
      </nav>
    </div>
  </section>
</template>

<style scoped>
/* ─── Design tokens ──────────────────────────────────────────────────────── */
.syndrome5 {
  --accent: #c10e21;
  --ink: #1a1a1a;
  --ink-muted: #4a4a4a;
  --ink-faint: #767676;
  --surface: #fff;
  --border: #e2d9d0;

  color: var(--ink);
  background: var(--surface);

  /* Tall scroll provider; the sticky stage lives inside. */
  position: relative;
  display: block;
  height: calc(var(--scene-count, 5) * 100vh);
  height: calc(var(--scene-count, 5) * 100svh);
}

/* ─── Sticky stage ───────────────────────────────────────────────────────── */
.syndrome5__inner {
  position: sticky;
  top: 0;
  height: 100vh;
  height: 100svh;
  overflow: hidden;
}

.syndrome5__eyebrow {
  position: absolute;
  top: clamp(1rem, 3vh, 2rem);
  left: clamp(1.25rem, 4vw, 2.5rem);
  z-index: 5;
  margin: 0;
  font-family: 'Myriad Pro', 'Helvetica Neue', Arial, sans-serif;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--ink-faint);
}

.syndrome5__progress-label {
  position: absolute;
  top: clamp(1rem, 3vh, 2rem);
  right: clamp(1.25rem, 4vw, 2.5rem);
  z-index: 5;
  margin: 0;
  font-family: 'Myriad Pro', 'Helvetica Neue', Arial, sans-serif;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--accent);
}

/* ─── Persistent visual ──────────────────────────────────────────────────── */
.syndrome5__visual {
  position: absolute;
  top: 0;
  left: 0;
  width: 58%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: clamp(2rem, 6vh, 4rem) clamp(1.5rem, 4vw, 3rem);
  container-type: size;
}

/* The wrapper takes the active crop's aspect ratio (--crop-w / --crop-h, set
   inline from the live viewBox) and is contained within the visual area, so the
   cropped viewBox fills it exactly and no surrounding artwork leaks in. */
.syndrome5__svg {
  --crop-w: 1914;
  --crop-h: 811;
  aspect-ratio: var(--crop-w) / var(--crop-h);
  width: min(100cqw, calc(100cqh * var(--crop-w) / var(--crop-h)));
  height: auto;
  overflow: hidden;
}

.syndrome5__svg :deep(svg) {
  width: 100%;
  height: 100%;
  display: block;
}

/* ─── Scenes ─────────────────────────────────────────────────────────────── */
.syndrome5__scene {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.syndrome5__scene-inner {
  position: absolute;
  top: 50%;
  right: clamp(1.25rem, 5vw, 4rem);
  transform: translateY(-50%);
  width: min(38%, 30rem);
  max-height: 82svh;
  overflow-y: auto;
  scrollbar-width: thin;
  pointer-events: none;
}

.syndrome5__scene.is-active .syndrome5__scene-inner {
  pointer-events: auto;
}

/* Staggered copy reveal on the active scene (mirrors the v9 choreography). */
.syndrome5__scene-inner > * {
  opacity: 0;
  transform: translateY(14px);
  transition:
    opacity 320ms cubic-bezier(0.4, 0, 1, 1),
    transform 320ms cubic-bezier(0.4, 0, 1, 1);
}

.syndrome5__scene.is-active .syndrome5__scene-inner > * {
  opacity: 1;
  transform: none;
  transition:
    opacity 600ms cubic-bezier(0.2, 0.65, 0.3, 1),
    transform 600ms cubic-bezier(0.2, 0.65, 0.3, 1);
}

.syndrome5__scene.is-active .syndrome5__scene-inner > *:nth-child(1) {
  transition-delay: 120ms;
}
.syndrome5__scene.is-active .syndrome5__scene-inner > *:nth-child(2) {
  transition-delay: 220ms;
}
.syndrome5__scene.is-active .syndrome5__scene-inner > *:nth-child(3) {
  transition-delay: 320ms;
}
.syndrome5__scene.is-active .syndrome5__scene-inner > *:nth-child(4) {
  transition-delay: 420ms;
}
.syndrome5__scene.is-active .syndrome5__scene-inner > *:nth-child(5) {
  transition-delay: 520ms;
}

.syndrome5__overline {
  margin: 0 0 0.5rem;
  font-family: 'Myriad Pro', 'Helvetica Neue', Arial, sans-serif;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--accent);
}

.syndrome5__headline {
  margin: 0 0 1rem;
  font-size: clamp(1.5rem, 3.2vw, 2.4rem);
  font-weight: 600;
  line-height: 1.12;
  color: var(--ink);
}

.syndrome5__body {
  margin: 0 0 1.5rem;
  font-size: clamp(0.9375rem, 1.2vw, 1.0625rem);
  line-height: 1.6;
  color: var(--ink-muted);
}

/* ─── Factor list ────────────────────────────────────────────────────────── */
.syndrome5__factors {
  margin: 0 0 1.5rem;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 1rem;
}

.syndrome5__factor {
  border-left: 3px solid var(--accent);
  padding-left: 0.875rem;
}

.syndrome5__factor-title {
  margin: 0 0 0.25rem;
  font-size: 1rem;
  font-weight: 600;
  color: var(--ink);
}

.syndrome5__factor-desc {
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.55;
  color: var(--ink-muted);
}

/* ─── Continue cue ───────────────────────────────────────────────────────── */
.syndrome5__cue {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: transparent;
  color: var(--ink-muted);
  font-family: 'Myriad Pro', 'Helvetica Neue', Arial, sans-serif;
  font-size: 0.8125rem;
  letter-spacing: 0.02em;
  padding: 0.5rem 0.875rem;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    color 0.15s ease;
}
.syndrome5__cue:hover,
.syndrome5__cue:focus-visible {
  border-color: var(--accent);
  color: var(--accent);
}
.syndrome5__cue:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

/* ─── Progress nav ───────────────────────────────────────────────────────── */
.syndrome5__nav {
  position: absolute;
  bottom: clamp(0.85rem, 2vh, 1.4rem);
  left: 50%;
  transform: translateX(-50%);
  z-index: 30;
  display: flex;
  align-items: center;
  gap: 8px;
}

.syndrome5__nav-arrow {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 1px solid var(--ink-faint);
  background: transparent;
  color: var(--ink);
  font-size: 1.1rem;
  line-height: 1;
  cursor: pointer;
  opacity: 0.55;
  padding: 0;
  transition:
    opacity 200ms ease,
    background 200ms ease;
}
.syndrome5__nav-arrow:hover:not(:disabled) {
  opacity: 1;
  background: var(--ink-faint);
  color: #fff;
}
.syndrome5__nav-arrow:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
  opacity: 1;
}
.syndrome5__nav-arrow:disabled {
  opacity: 0.2;
  cursor: default;
}

.syndrome5__dots {
  display: flex;
  align-items: center;
  gap: 7px;
  list-style: none;
  margin: 0;
  padding: 0;
}

.syndrome5__dot {
  width: 6px;
  height: 6px;
  transition: transform 350ms cubic-bezier(0.34, 1.56, 0.64, 1);
}

.syndrome5__dot-btn {
  display: block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  border: 1px solid var(--ink-faint);
  background: transparent;
  cursor: pointer;
  padding: 0;
  opacity: 0.55;
  position: relative;
  transition:
    background 350ms ease,
    border-color 350ms ease,
    opacity 350ms ease;
}
.syndrome5__dot-btn::before {
  content: '';
  position: absolute;
  inset: -9px;
}
.syndrome5__dot-btn:hover {
  opacity: 1;
  border-color: var(--ink);
}
.syndrome5__dot-btn:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 4px;
  opacity: 1;
}
.syndrome5__dot.is-visited .syndrome5__dot-btn {
  background: var(--ink-faint);
  border-color: var(--ink-faint);
}
.syndrome5__dot.is-current {
  transform: scale(1.5);
}
.syndrome5__dot.is-current .syndrome5__dot-btn {
  background: var(--accent);
  border-color: var(--accent);
  opacity: 1;
}

/* ─── Responsive: stack visual over copy ─────────────────────────────────── */
@media (max-width: 860px) {
  .syndrome5__visual {
    width: 100%;
    height: 46svh;
    top: clamp(2.5rem, 8vh, 4rem);
    padding: 0 1.25rem;
  }

  .syndrome5__scene-inner {
    top: auto;
    bottom: clamp(3rem, 8vh, 4.5rem);
    right: 50%;
    transform: translateX(50%);
    width: min(92%, 34rem);
    max-height: 44svh;
  }
}

/* ─── Reduced motion ─────────────────────────────────────────────────────── */
@media (prefers-reduced-motion: reduce) {
  .syndrome5__scene-inner > *,
  .syndrome5__scene.is-active .syndrome5__scene-inner > * {
    transition: none !important;
  }
}
</style>
