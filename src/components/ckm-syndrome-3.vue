<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { syndromeStages } from '../data/syndrome-2-content.js'
// Inline the grouped SVG so we can target each group by its id for
// highlighting, muting, and click handling.
import infographicRaw from '../../_assets/syndrome/infographic-grouped.svg?raw'

/* ─── State ──────────────────────────────────────────────────────────────── */
// The diagram is driven purely by hover / focus. With nothing hovered it rests
// in its plain state: every stage un-muted and no window shown.
const hoverFactorId = ref(null) // factor under hover / focus
const hoverStageId = ref(null) // stage under hover / focus

const stageEl = ref(null) // wrapper that receives the inlined SVG

/* ─── Lookups ────────────────────────────────────────────────────────────── */
const allFactors = syndromeStages.flatMap((stage) =>
  stage.factors.map((factor) => ({ stageId: stage.id, factor })),
)
const factorLookup = new Map(allFactors.map(({ factor }) => [factor.id, factor]))
const factorStageLookup = new Map(allFactors.map(({ stageId, factor }) => [factor.id, stageId]))

// A factor under hover/focus shows its detail; otherwise the window shows a stage.
const activeFactor = computed(() =>
  hoverFactorId.value ? factorLookup.get(hoverFactorId.value) : null,
)

// The stage the window belongs to: a hovered factor's stage, or the hovered
// stage. `null` at rest — no window, and the diagram stays fully un-muted.
const windowStageId = computed(() =>
  activeFactor.value ? factorStageLookup.get(hoverFactorId.value) : hoverStageId.value,
)
const activeStage = computed(() =>
  windowStageId.value != null ? syndromeStages.find((s) => s.id === windowStageId.value) : null,
)

/* ─── Floating-window placement ──────────────────────────────────────────────
   Each stage's text window floats over the illustration at a different
   horizontal position. Stages 0–2 sit to the right of their portion of the
   diagram; stages 3–4 sit to the left. `offset` is the inset from that side. */
const stagePositions = {
  0: { side: 'left', offset: '27%' },
  1: { side: 'left', offset: '38%' },
  2: { side: 'left', offset: '62%' },
  3: { side: 'right', offset: '45%' },
  4: { side: 'right', offset: '30%' },
}

const activePosition = computed(() => stagePositions[windowStageId.value] ?? stagePositions[0])
const windowStyle = computed(() => {
  const { side, offset } = activePosition.value
  return side === 'right' ? { right: offset } : { left: offset }
})
const windowSideClass = computed(() => `is-${activePosition.value.side}`)

// Re-key the window so swapping stage or factor re-runs the enter transition.
const windowKey = computed(() =>
  activeFactor.value ? `f:${hoverFactorId.value}` : `s:${windowStageId.value}`,
)

/* ─── DOM references into the inlined SVG ────────────────────────────────── */
const stageNodes = new Map() // stageId -> <g>
const arrowNodes = new Map() // stageId -> <g>
const factorNodes = new Map() // factorId -> <g>

/* ─── Wire up the inlined SVG once it's in the DOM ───────────────────────── */
function setupSvg() {
  const root = stageEl.value
  const svg = root?.querySelector('svg')
  if (!svg) return

  // Let CSS control sizing; the viewBox keeps it scalable.
  svg.removeAttribute('width')
  svg.removeAttribute('height')
  svg.setAttribute('role', 'presentation')
  svg.setAttribute('focusable', 'false')

  syndromeStages.forEach((stage) => {
    const el = svg.querySelector('#' + CSS.escape(stage.groupId))
    if (el) {
      stageNodes.set(stage.id, el)
      el.classList.add('svg-stage')
      el.setAttribute('role', 'button')
      el.setAttribute('tabindex', '0')
      el.setAttribute('aria-label', `${stage.label}: ${stage.title}`)
      // Hovering / focusing a stage reveals it (and everything before it) and
      // shows its window. There is no click-to-activate — hover / focus only.
      el.addEventListener('mouseenter', () => {
        hoverStageId.value = stage.id
      })
      el.addEventListener('mouseleave', () => {
        if (hoverStageId.value === stage.id) hoverStageId.value = null
      })
      el.addEventListener('focus', () => {
        hoverStageId.value = stage.id
      })
      el.addEventListener('blur', () => {
        if (hoverStageId.value === stage.id) hoverStageId.value = null
      })
    }
    if (stage.arrowId) {
      const arrow = svg.querySelector('#' + CSS.escape(stage.arrowId))
      if (arrow) {
        arrowNodes.set(stage.id, arrow)
        arrow.classList.add('svg-arrow-seg')
      }
    }
  })

  allFactors.forEach(({ stageId, factor }) => {
    const el = svg.querySelector('#' + CSS.escape(factor.id))
    if (!el) return
    factorNodes.set(factor.id, el)
    el.classList.add('svg-factor')
    el.setAttribute('role', 'button')
    el.setAttribute('aria-label', factor.label)
    // Only revealed stages' factors capture the pointer (pointer-events in CSS).
    el.addEventListener('mouseenter', () => {
      hoverFactorId.value = factor.id
    })
    el.addEventListener('mouseleave', () => {
      if (hoverFactorId.value === factor.id) hoverFactorId.value = null
    })
    el.addEventListener('focus', () => {
      // Keep the factor's stage revealed while it holds keyboard focus.
      hoverStageId.value = stageId
      hoverFactorId.value = factor.id
    })
    el.addEventListener('blur', () => {
      if (hoverFactorId.value === factor.id) hoverFactorId.value = null
    })
  })

  applyState()
}

/* ─── Push reactive state onto the SVG group elements ────────────────────── */
function applyState() {
  const selectedId = hoverFactorId.value
  const selectedStageId = selectedId != null ? factorStageLookup.get(selectedId) : null
  // `null` at rest: nothing hovered → plain SVG, every stage un-muted.
  const currentStageId = hoverStageId.value
  const resting = currentStageId == null

  syndromeStages.forEach((stage) => {
    // At rest every stage is un-muted. Once a stage is hovered, it and every
    // stage before it stay active while stages ahead of it are muted.
    const isCurrent = !resting && stage.id === currentStageId
    const isMuted = !resting && stage.id > currentStageId
    const el = stageNodes.get(stage.id)
    if (el) {
      el.classList.toggle('is-active', !isMuted)
      el.classList.toggle('is-current', isCurrent)
      el.classList.toggle('is-muted', isMuted)
      // Dim sibling factors within whichever stage holds the selection.
      el.classList.toggle('has-selection', stage.id === selectedStageId)
    }
    const arrow = arrowNodes.get(stage.id)
    if (arrow) arrow.classList.toggle('is-active', resting || stage.id <= currentStageId)
  })

  allFactors.forEach(({ stageId, factor }) => {
    const el = factorNodes.get(factor.id)
    if (!el) return
    // At rest every factor responds to hover / focus. Once a stage is hovered,
    // only its factors (and earlier stages') stay interactive.
    const interactive = resting || stageId <= currentStageId
    el.classList.toggle('is-interactive', interactive)
    el.classList.toggle('is-selected', factor.id === selectedId)
    el.setAttribute('tabindex', interactive ? '0' : '-1')
    el.setAttribute('aria-hidden', interactive ? 'false' : 'true')
  })
}

watch([hoverFactorId, hoverStageId], applyState)

onMounted(setupSvg)
</script>

<template>
  <section class="syndrome3" aria-label="CKM syndrome staging">
    <div class="syndrome3__inner">
      <!-- Interactive infographic (inlined grouped SVG) with the active
           stage / factor text floating over the illustration.
           Group ids drive highlight / mute / click; the SVG itself is
           presentational — semantics live in the group buttons + the
           floating window. -->
      <div class="syndrome3__stage">
        <div ref="stageEl" class="syndrome3__infographic" v-html="infographicRaw"></div>

        <Transition name="syndrome3-window" mode="out-in">
          <div
            v-if="activeStage"
            :key="windowKey"
            class="syndrome3__window"
            :class="[windowSideClass, activeFactor ? 'is-factor' : 'is-stage']"
            :style="windowStyle"
            role="region"
            aria-live="polite"
            :aria-label="
              activeFactor
                ? `Details: ${activeFactor.label}`
                : `${activeStage.label}: ${activeStage.title}`
            "
          >
            <template v-if="activeFactor">
              <p class="syndrome3__window-eyebrow">{{ activeStage.label }} · Risk factor</p>
              <h4 class="syndrome3__factor-title">{{ activeFactor.label }}</h4>
              <p class="syndrome3__factor-desc">{{ activeFactor.description }}</p>
            </template>
            <template v-else>
              <p class="syndrome3__window-eyebrow">{{ activeStage.label }}</p>
              <h3 class="syndrome3__stage-title">{{ activeStage.title }}</h3>
              <p class="syndrome3__stage-desc">{{ activeStage.description }}</p>
            </template>
          </div>
        </Transition>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* ─── Design tokens (shared with the original syndrome component) ────────── */
.syndrome3 {
  --accent: #c10e21;
  --accent-hover: #9c0c1a;
  --ink: #1a1a1a;
  --ink-muted: #4a4a4a;
  --ink-faint: #767676;
  --surface: #fff;
  --surface-raised: #f9f4ef;
  --border: #e2d9d0;

  color: var(--ink);
  background: var(--surface);
  padding: 3rem 0 5rem;
}

/* ─── Layout ─────────────────────────────────────────────────────────────── */
.syndrome3__inner {
  max-width: 1400px;
  margin: 0 auto;
  padding: 0 2rem;
}

/* ─── Infographic + inlined SVG ──────────────────────────────────────────── */
.syndrome3__infographic {
  width: 100%;
  border-radius: 8px;
  overflow: hidden;
  background: #fff;
}

/* v-html content is outside scoped styling, so pierce with :deep() */
.syndrome3__infographic :deep(svg) {
  width: 100%;
  height: auto;
  display: block;
}

/* Stage groups: active = full color, others muted */
.syndrome3__infographic :deep(.svg-stage) {
  cursor: pointer;
  transition:
    opacity 0.45s ease,
    filter 0.45s ease;
}

.syndrome3__infographic :deep(.svg-stage.is-muted) {
  opacity: 0.2;
  filter: grayscale(0.55);
}

.syndrome3__infographic :deep(.svg-stage.is-muted:hover),
.syndrome3__infographic :deep(.svg-stage.is-muted:focus-visible) {
  opacity: 0.4;
  filter: grayscale(0);
}

.syndrome3__infographic :deep(.svg-stage.is-active) {
  opacity: 1;
  outline: none !important;
}
.syndrome3__infographic :deep(.svg-stage:active) {
  outline: none !important;
}

.syndrome3__infographic :deep(.svg-stage:focus-visible) {
  outline: 3px solid var(--accent);
  outline-offset: 3px;
}

/* Arrow-heading segment for the active stage */
.syndrome3__infographic :deep(.svg-arrow-seg) {
  opacity: 0.4;
  transition: opacity 0.45s ease;
}

.syndrome3__infographic :deep(.svg-arrow-seg.is-active) {
  opacity: 1;
}

/* Factor groups within revealed (current + previous) stages.
   Muted/future factors ignore the pointer so the click falls through to
   their stage group, which navigates to that stage. */
.syndrome3__infographic :deep(.svg-factor) {
  pointer-events: none;
  transition:
    opacity 0.3s ease,
    filter 0.3s ease;
}

.syndrome3__infographic :deep(.svg-factor.is-interactive) {
  pointer-events: auto;
  cursor: pointer;
}

.syndrome3__infographic :deep(.svg-stage.has-selection .svg-factor:not(.is-selected)) {
  opacity: 0.4;
}

.syndrome3__infographic :deep(.svg-factor.is-selected) {
  filter: drop-shadow(0 0 7px rgba(193, 14, 33, 0.7));
}

.syndrome3__infographic :deep(.svg-factor.is-interactive:hover) {
  filter: drop-shadow(0 0 5px rgba(193, 14, 33, 0.5));
}

.syndrome3__infographic :deep(.svg-factor:focus-visible) {
  outline: 3px solid var(--accent);
  outline-offset: 2px;
}

/* ─── Floating windows over the illustration ─────────────────────────────── */
.syndrome3__stage {
  position: relative;
}

.syndrome3__window {
  position: absolute;
  top: 62%;
  transform: translateY(-50%);
  z-index: 2;
  width: 34%;
  max-width: calc(100% - 2rem);
  padding: 1.25rem 1.5rem;
  border-radius: 10px;
  background: var(--surface);
  box-shadow:
    0 1px 2px rgba(0, 0, 0, 0.06),
    0 12px 30px rgba(0, 0, 0, 0.14);
}

/* Stage window — calm, editorial: serif title, neutral surface. */
.syndrome3__window.is-stage {
  border: 1px solid var(--border);
}

/* Factor window — clearly distinct: warm panel with a bold accent edge. */
.syndrome3__window.is-factor {
  background: var(--surface-raised);
  border: 1px solid var(--border);
  border-top: 4px solid var(--accent);
  border-radius: 4px 4px 10px 10px;
}

.syndrome3__window-eyebrow {
  margin: 0 0 0.5rem;
  font-family: 'Myriad Pro', 'Helvetica Neue', Arial, sans-serif;
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--accent);
}

.syndrome3__stage-title {
  font-size: clamp(1.0625rem, 1.6vw, 1.375rem);
  font-weight: 600;
  margin: 0 0 0.625rem;
  line-height: 1.2;
  color: var(--ink);
}

.syndrome3__stage-desc {
  margin: 0;
  font-size: clamp(0.8125rem, 0.95vw, 0.9375rem);
  line-height: 1.6;
  color: var(--ink-muted);
}

.syndrome3__factor-title {
  font-size: clamp(1rem, 1.4vw, 1.1875rem);
  font-weight: 600;
  margin: 0 0 0.5rem;
  line-height: 1.25;
  color: var(--ink);
}

.syndrome3__factor-desc {
  margin: 0;
  font-size: clamp(0.8125rem, 0.95vw, 0.9375rem);
  line-height: 1.6;
  color: var(--ink-muted);
}

/* ─── Window transition (fade only) ──────────────────────────────────────── */
.syndrome3-window-enter-active,
.syndrome3-window-leave-active {
  transition: opacity 0.125s ease;
}

.syndrome3-window-enter-from,
.syndrome3-window-leave-to {
  opacity: 0;
}

/* ─── Reduced motion ─────────────────────────────────────────────────────── */
@media (prefers-reduced-motion: reduce) {
  .syndrome3__infographic :deep(.svg-stage),
  .syndrome3__infographic :deep(.svg-arrow-seg),
  .syndrome3__infographic :deep(.svg-factor),
  .syndrome3-window-enter-active,
  .syndrome3-window-leave-active {
    transition: none !important;
  }
}

/* ─── Responsive ─────────────────────────────────────────────────────────────
   On narrow screens absolute overlays get cramped, so the window drops below
   the illustration and spans the full width regardless of stage. */
@media (max-width: 1023px) {
  .syndrome3__window,
  .syndrome3__window.is-left,
  .syndrome3__window.is-right {
    position: static;
    width: 100%;
    max-width: none;
    margin-top: 1.25rem;
    inset: auto;
  }
}

@media (max-width: 480px) {
  .syndrome3 {
    padding: 2rem 0 3rem;
  }

  .syndrome3__inner {
    padding: 0 1rem;
  }
}
</style>
