<script setup>
import { ref, computed, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { syndromeStages } from '../data/syndrome-2-content.js'
// The full grouped infographic is inlined once; we crop the viewBox to a single
// stage group at a time so each scroll section shows just that stage.
import infographicRaw from '../../_assets/syndrome/infographic-grouped.svg?raw'

const stages = syndromeStages // scene order = stage order (5 scenes)

/* ─── Scroll-driven active stage ─────────────────────────────────────────── */
const activeIndex = ref(0)

const rootEl = ref(null) // scroll-height provider (.syndrome4)
const stageEl = ref(null) // wrapper that receives the inlined SVG

/* ─── SVG refs / measured crops ──────────────────────────────────────────── */
const FULL_VIEWBOX = [0, 0, 1914, 811]
let svg = null
let arrowHeadingEl = null // the always-present arrow header group
const stageNodes = new Map() // stageId -> <g>
const stageViewBoxes = new Map() // stageId -> [x, y, w, h]

// Stage groups carry no transforms, so getBBox() is already in root user units.
function measureStages() {
  stages.forEach((stage) => {
    const g = svg.querySelector('#' + CSS.escape(stage.groupId))
    if (!g) return
    stageNodes.set(stage.id, g)
    g.classList.add('s4-stage')
    try {
      const b = g.getBBox()
      const pad = Math.max(b.width, b.height) * 0.08
      stageViewBoxes.set(stage.id, [b.x - pad, b.y - pad, b.width + pad * 2, b.height + pad * 2])
    } catch {
      stageViewBoxes.set(stage.id, FULL_VIEWBOX.slice())
    }
  })
}

function setupSvg() {
  svg = stageEl.value?.querySelector('svg')
  if (!svg) return
  svg.removeAttribute('width')
  svg.removeAttribute('height')
  svg.setAttribute('role', 'presentation')
  svg.setAttribute('focusable', 'false')
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet')
  arrowHeadingEl = svg.querySelector('#arrow-heading')
  arrowHeadingEl?.classList.add('s4-arrow')
  measureStages()
}

/* ─── viewBox tween (camera pan/zoom between stages) ─────────────────────── */
let vbRAF = null
let currentVB = FULL_VIEWBOX.slice()
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const prefersReducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

function applyVB(vb) {
  if (svg) svg.setAttribute('viewBox', vb.join(' '))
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

// Show only the active stage's group and frame the camera on it.
function applyActiveStage(animate = true) {
  const stage = stages[activeIndex.value]
  stageNodes.forEach((g, id) => g.classList.toggle('is-shown', id === stage.id))
  // Stage 0 has no arrow segment, so hide the arrow header on that scene.
  arrowHeadingEl?.classList.toggle('is-hidden', stage.id === 0)
  setViewBox(stageViewBoxes.get(stage.id) ?? FULL_VIEWBOX, animate)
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
    class="syndrome4"
    :style="{ '--scene-count': stages.length }"
    aria-label="CKM syndrome staging model"
  >
    <!-- Sticky visual stage. Scroll height comes from .syndrome4 (scene-count
         × 100svh); this frame stays pinned while the reader scrolls. -->
    <div class="syndrome4__inner">
      <p class="syndrome4__eyebrow">CKM Staging Model</p>
      <p class="syndrome4__progress-label" aria-hidden="true">{{ progressLabel }}</p>

      <!-- Persistent infographic — the viewBox crops to one stage at a time. -->
      <div class="syndrome4__visual" aria-hidden="true">
        <div ref="stageEl" class="syndrome4__svg" v-html="infographicRaw"></div>
      </div>

      <!-- One scene per stage. Only the active scene's copy is shown. -->
      <section
        v-for="(stage, i) in stages"
        :key="stage.id"
        class="syndrome4__scene"
        :class="{ 'is-active': i === activeIndex }"
        :inert="i !== activeIndex ? true : undefined"
      >
        <div class="syndrome4__scene-inner">
          <p class="syndrome4__overline">{{ stage.label }}</p>
          <h2 class="syndrome4__headline">{{ stage.title }}</h2>
          <p class="syndrome4__body">{{ stage.description }}</p>

          <ul v-if="stage.factors.length" class="syndrome4__factors">
            <li v-for="factor in stage.factors" :key="factor.id" class="syndrome4__factor">
              <h3 class="syndrome4__factor-title">{{ factor.label }}</h3>
              <p class="syndrome4__factor-desc">{{ factor.description }}</p>
            </li>
          </ul>

          <button
            v-if="i < stages.length - 1"
            type="button"
            class="syndrome4__cue"
            @click="nextScene"
          >
            Continue ↓
          </button>
        </div>
      </section>

      <!-- Progress nav — placed after scenes so keyboard focus flows copy → nav. -->
      <nav class="syndrome4__nav" aria-label="CKM staging progress">
        <button
          type="button"
          class="syndrome4__nav-arrow"
          :disabled="activeIndex === 0"
          aria-label="Previous stage"
          @click="prevScene"
        >
          ‹
        </button>
        <ol class="syndrome4__dots">
          <li
            v-for="(stage, i) in stages"
            :key="stage.id"
            class="syndrome4__dot"
            :class="{ 'is-current': i === activeIndex, 'is-visited': i < activeIndex }"
          >
            <button
              type="button"
              class="syndrome4__dot-btn"
              :aria-label="`Go to ${stage.label}`"
              :aria-current="i === activeIndex ? 'step' : undefined"
              @click="scrollToScene(i)"
            ></button>
          </li>
        </ol>
        <button
          type="button"
          class="syndrome4__nav-arrow"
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
.syndrome4 {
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
.syndrome4__inner {
  position: sticky;
  top: 0;
  height: 100vh;
  height: 100svh;
  overflow: hidden;
}

.syndrome4__eyebrow {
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

.syndrome4__progress-label {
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
.syndrome4__visual {
  position: absolute;
  top: 0;
  left: 0;
  width: 58%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: clamp(2rem, 6vh, 4rem) clamp(1.5rem, 4vw, 3rem);
}

.syndrome4__svg {
  width: 100%;
  height: 100%;
}

.syndrome4__svg :deep(svg) {
  width: 100%;
  height: 100%;
  display: block;
}

/* Only the active stage's group is shown; others fade out as the camera pans. */
.syndrome4__svg :deep(.s4-stage) {
  opacity: 0;
  transition: opacity 0.5s ease;
}
.syndrome4__svg :deep(.s4-stage.is-shown) {
  opacity: 1;
}

/* Arrow header is hidden on Stage 0 (which has no arrow segment). */
.syndrome4__svg :deep(.s4-arrow) {
  transition: opacity 0.4s ease;
}
.syndrome4__svg :deep(.s4-arrow.is-hidden) {
  opacity: 0;
}

/* ─── Scenes ─────────────────────────────────────────────────────────────── */
.syndrome4__scene {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.syndrome4__scene-inner {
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

.syndrome4__scene.is-active .syndrome4__scene-inner {
  pointer-events: auto;
}

/* Staggered copy reveal on the active scene (mirrors the v9 choreography). */
.syndrome4__scene-inner > * {
  opacity: 0;
  transform: translateY(14px);
  transition:
    opacity 320ms cubic-bezier(0.4, 0, 1, 1),
    transform 320ms cubic-bezier(0.4, 0, 1, 1);
}

.syndrome4__scene.is-active .syndrome4__scene-inner > * {
  opacity: 1;
  transform: none;
  transition:
    opacity 600ms cubic-bezier(0.2, 0.65, 0.3, 1),
    transform 600ms cubic-bezier(0.2, 0.65, 0.3, 1);
}

.syndrome4__scene.is-active .syndrome4__scene-inner > *:nth-child(1) {
  transition-delay: 120ms;
}
.syndrome4__scene.is-active .syndrome4__scene-inner > *:nth-child(2) {
  transition-delay: 220ms;
}
.syndrome4__scene.is-active .syndrome4__scene-inner > *:nth-child(3) {
  transition-delay: 320ms;
}
.syndrome4__scene.is-active .syndrome4__scene-inner > *:nth-child(4) {
  transition-delay: 420ms;
}
.syndrome4__scene.is-active .syndrome4__scene-inner > *:nth-child(5) {
  transition-delay: 520ms;
}

.syndrome4__overline {
  margin: 0 0 0.5rem;
  font-family: 'Myriad Pro', 'Helvetica Neue', Arial, sans-serif;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--accent);
}

.syndrome4__headline {
  margin: 0 0 1rem;
  font-size: clamp(1.5rem, 3.2vw, 2.4rem);
  font-weight: 600;
  line-height: 1.12;
  color: var(--ink);
}

.syndrome4__body {
  margin: 0 0 1.5rem;
  font-size: clamp(0.9375rem, 1.2vw, 1.0625rem);
  line-height: 1.6;
  color: var(--ink-muted);
}

/* ─── Factor list ────────────────────────────────────────────────────────── */
.syndrome4__factors {
  margin: 0 0 1.5rem;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 1rem;
}

.syndrome4__factor {
  border-left: 3px solid var(--accent);
  padding-left: 0.875rem;
}

.syndrome4__factor-title {
  margin: 0 0 0.25rem;
  font-size: 1rem;
  font-weight: 600;
  color: var(--ink);
}

.syndrome4__factor-desc {
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.55;
  color: var(--ink-muted);
}

/* ─── Continue cue ───────────────────────────────────────────────────────── */
.syndrome4__cue {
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
.syndrome4__cue:hover,
.syndrome4__cue:focus-visible {
  border-color: var(--accent);
  color: var(--accent);
}
.syndrome4__cue:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

/* ─── Progress nav ───────────────────────────────────────────────────────── */
.syndrome4__nav {
  position: absolute;
  bottom: clamp(0.85rem, 2vh, 1.4rem);
  left: 50%;
  transform: translateX(-50%);
  z-index: 30;
  display: flex;
  align-items: center;
  gap: 8px;
}

.syndrome4__nav-arrow {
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
.syndrome4__nav-arrow:hover:not(:disabled) {
  opacity: 1;
  background: var(--ink-faint);
  color: #fff;
}
.syndrome4__nav-arrow:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
  opacity: 1;
}
.syndrome4__nav-arrow:disabled {
  opacity: 0.2;
  cursor: default;
}

.syndrome4__dots {
  display: flex;
  align-items: center;
  gap: 7px;
  list-style: none;
  margin: 0;
  padding: 0;
}

.syndrome4__dot {
  width: 6px;
  height: 6px;
  transition: transform 350ms cubic-bezier(0.34, 1.56, 0.64, 1);
}

.syndrome4__dot-btn {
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
.syndrome4__dot-btn::before {
  content: '';
  position: absolute;
  inset: -9px;
}
.syndrome4__dot-btn:hover {
  opacity: 1;
  border-color: var(--ink);
}
.syndrome4__dot-btn:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 4px;
  opacity: 1;
}
.syndrome4__dot.is-visited .syndrome4__dot-btn {
  background: var(--ink-faint);
  border-color: var(--ink-faint);
}
.syndrome4__dot.is-current {
  transform: scale(1.5);
}
.syndrome4__dot.is-current .syndrome4__dot-btn {
  background: var(--accent);
  border-color: var(--accent);
  opacity: 1;
}

/* ─── Responsive: stack visual over copy ─────────────────────────────────── */
@media (max-width: 860px) {
  .syndrome4__visual {
    width: 100%;
    height: 46svh;
    top: clamp(2.5rem, 8vh, 4rem);
    padding: 0 1.25rem;
  }

  .syndrome4__scene-inner {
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
  .syndrome4__svg :deep(.s4-stage),
  .syndrome4__scene-inner > *,
  .syndrome4__scene.is-active .syndrome4__scene-inner > * {
    transition: none !important;
  }
}
</style>
