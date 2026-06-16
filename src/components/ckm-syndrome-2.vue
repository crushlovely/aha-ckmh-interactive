<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { syndromeStages } from '../data/syndrome-2-content.js'
// Inline the grouped SVG so we can target each group by its id for
// highlighting, muting, and click handling.
import infographicRaw from '../../_assets/syndrome/infographic-grouped.svg?raw'

/* ─── State ──────────────────────────────────────────────────────────────── */
const activeStageId = ref(0)
const pinnedFactorId = ref(null) // set by click / Enter — persists
const hoverFactorId = ref(null) // set by hover / focus — transient

const stageEl = ref(null) // wrapper that receives the inlined SVG

/* ─── Lookups ────────────────────────────────────────────────────────────── */
const allFactors = syndromeStages.flatMap((stage) =>
  stage.factors.map((factor) => ({ stageId: stage.id, factor })),
)
const factorLookup = new Map(allFactors.map(({ factor }) => [factor.id, factor]))
const factorStageLookup = new Map(allFactors.map(({ stageId, factor }) => [factor.id, stageId]))

const activeStage = computed(() => syndromeStages.find((s) => s.id === activeStageId.value))
const hasFactors = computed(() => activeStage.value.factors.length > 0)

// Hover preview wins while it lasts, otherwise the pinned selection shows.
const activeFactorId = computed(() => hoverFactorId.value ?? pinnedFactorId.value)
const activeFactor = computed(() =>
  activeFactorId.value ? factorLookup.get(activeFactorId.value) : null,
)

/* ─── DOM references into the inlined SVG ────────────────────────────────── */
const stageNodes = new Map() // stageId -> <g>
const arrowNodes = new Map() // stageId -> <g>
const factorNodes = new Map() // factorId -> <g>

/* ─── Actions ────────────────────────────────────────────────────────────── */
function goToStage(id) {
  if (id === activeStageId.value) {
    clearFactor()
    return
  }
  activeStageId.value = id
  clearFactor()
}

function prevStage() {
  if (activeStageId.value > 0) goToStage(activeStageId.value - 1)
}

function nextStage() {
  if (activeStageId.value < syndromeStages.length - 1) goToStage(activeStageId.value + 1)
}

function toggleFactor(id) {
  pinnedFactorId.value = pinnedFactorId.value === id ? null : id
}

function clearFactor() {
  pinnedFactorId.value = null
  hoverFactorId.value = null
}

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
      el.addEventListener('click', () => goToStage(stage.id))
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          goToStage(stage.id)
        }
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
    el.addEventListener('click', (e) => {
      // Only revealed stages' factors capture clicks (pointer-events in CSS),
      // so this fires for the current stage and any previous stage.
      e.stopPropagation()
      toggleFactor(factor.id)
    })
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        e.stopPropagation()
        toggleFactor(factor.id)
      } else if (e.key === 'Escape') {
        clearFactor()
      }
    })
    el.addEventListener('mouseenter', () => {
      if (stageId <= activeStageId.value) hoverFactorId.value = factor.id
    })
    el.addEventListener('mouseleave', () => {
      if (hoverFactorId.value === factor.id) hoverFactorId.value = null
    })
    el.addEventListener('focus', () => {
      if (stageId <= activeStageId.value) hoverFactorId.value = factor.id
    })
    el.addEventListener('blur', () => {
      if (hoverFactorId.value === factor.id) hoverFactorId.value = null
    })
  })

  applyState()
}

/* ─── Push reactive state onto the SVG group elements ────────────────────── */
function applyState() {
  const selectedId = activeFactorId.value
  const selectedStageId = selectedId != null ? factorStageLookup.get(selectedId) : null

  syndromeStages.forEach((stage) => {
    // The current stage and every stage before it stay active (un-muted);
    // only stages ahead of the current one are muted.
    const isCurrent = stage.id === activeStageId.value
    const isMuted = stage.id > activeStageId.value
    const el = stageNodes.get(stage.id)
    if (el) {
      el.classList.toggle('is-active', !isMuted)
      el.classList.toggle('is-current', isCurrent)
      el.classList.toggle('is-muted', isMuted)
      // Dim sibling factors within whichever stage holds the selection.
      el.classList.toggle('has-selection', stage.id === selectedStageId)
      el.setAttribute('aria-pressed', isCurrent ? 'true' : 'false')
    }
    const arrow = arrowNodes.get(stage.id)
    if (arrow) arrow.classList.toggle('is-active', stage.id <= activeStageId.value)
  })

  allFactors.forEach(({ stageId, factor }) => {
    const el = factorNodes.get(factor.id)
    if (!el) return
    // Factors in the current stage and any previous (revealed) stage are clickable.
    const interactive = stageId <= activeStageId.value
    el.classList.toggle('is-interactive', interactive)
    el.classList.toggle('is-selected', factor.id === selectedId)
    el.setAttribute('tabindex', interactive ? '0' : '-1')
    el.setAttribute('aria-hidden', interactive ? 'false' : 'true')
    el.setAttribute('aria-pressed', factor.id === pinnedFactorId.value ? 'true' : 'false')
  })
}

watch([activeStageId, pinnedFactorId, hoverFactorId], applyState)

onMounted(setupSvg)
</script>

<template>
  <section class="syndrome2" aria-labelledby="syndrome2-heading">
    <div class="syndrome2__inner">
      <h2 id="syndrome2-heading" class="syndrome2__page-heading">CKM Syndrome Staging</h2>
      <p class="syndrome2__lede">
        Explore how cardiovascular-kidney-metabolic syndrome progresses. Step through each stage, or
        select a highlighted risk factor on the diagram to learn more.
      </p>

      <!-- Interactive infographic (inlined grouped SVG).
           Group ids drive highlight / mute / click; the SVG itself is
           presentational — semantics live in the group buttons + the
           description panel below. -->
      <div ref="stageEl" class="syndrome2__infographic" v-html="infographicRaw"></div>

      <p v-if="hasFactors" class="syndrome2__hint">
        Select a highlighted risk factor above to learn more about it.
      </p>

      <!-- Stage navigation -->
      <nav class="syndrome2__nav" aria-label="CKM syndrome stages">
        <button
          class="syndrome2__nav-arrow"
          :disabled="activeStageId === 0"
          aria-label="Previous stage"
          @click="prevStage"
        >
          <span aria-hidden="true">←</span>
        </button>

        <div class="syndrome2__nav-stages" role="list">
          <button
            v-for="stage in syndromeStages"
            :key="stage.id"
            role="listitem"
            class="syndrome2__nav-btn"
            :class="{ 'is-active': activeStageId === stage.id }"
            :aria-current="activeStageId === stage.id ? 'step' : undefined"
            @click="goToStage(stage.id)"
          >
            <span class="syndrome2__nav-btn-label">{{ stage.label }}</span>
          </button>
        </div>

        <button
          class="syndrome2__nav-arrow"
          :disabled="activeStageId === syndromeStages.length - 1"
          aria-label="Next stage"
          @click="nextStage"
        >
          <span aria-hidden="true">→</span>
        </button>
      </nav>

      <!-- Description panel — follows the user's progress -->
      <div class="syndrome2__content">
        <div class="syndrome2__stage-info" aria-live="polite" aria-atomic="false">
          <p class="syndrome2__progress">
            Stage {{ activeStageId }} of {{ syndromeStages.length - 1 }}
          </p>
          <h3 class="syndrome2__stage-title">
            <span class="syndrome2__stage-label">{{ activeStage.label }}</span>
            {{ activeStage.title }}
          </h3>
          <p class="syndrome2__stage-desc">{{ activeStage.description }}</p>
        </div>

        <Transition name="syndrome2-detail">
          <div
            v-if="activeFactor"
            class="syndrome2__factor-detail"
            role="region"
            :aria-label="`Details: ${activeFactor.label}`"
          >
            <h4 class="syndrome2__factor-title">{{ activeFactor.label }}</h4>
            <p class="syndrome2__factor-desc">{{ activeFactor.description }}</p>
          </div>
          <div v-else-if="hasFactors" class="syndrome2__factor-detail is-placeholder">
            <p class="syndrome2__factor-desc">
              This stage has {{ activeStage.factors.length }} risk factors. Select one on the
              diagram to read about it.
            </p>
          </div>
        </Transition>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* ─── Design tokens (shared with the original syndrome component) ────────── */
.syndrome2 {
  --accent: #c10e21;
  --accent-hover: #9c0c1a;
  --ink: #1a1a1a;
  --ink-muted: #4a4a4a;
  --ink-faint: #767676;
  --surface: #fff;
  --surface-raised: #f9f4ef;
  --border: #e2d9d0;

  font-family: 'Chronicle Display', 'Georgia', 'Times New Roman', serif;
  color: var(--ink);
  background: var(--surface);
  padding: 3rem 0 5rem;
}

/* ─── Layout ─────────────────────────────────────────────────────────────── */
.syndrome2__inner {
  max-width: 1400px;
  margin: 0 auto;
  padding: 0 2rem;
}

.syndrome2__page-heading {
  font-size: clamp(1.5rem, 3vw, 2.25rem);
  font-weight: 600;
  margin: 0 0 0.5rem;
  color: var(--ink);
}

.syndrome2__lede {
  margin: 0 0 2rem;
  max-width: 60ch;
  font-size: clamp(0.9375rem, 1.2vw, 1.0625rem);
  line-height: 1.6;
  color: var(--ink-muted);
}

/* ─── Infographic + inlined SVG ──────────────────────────────────────────── */
.syndrome2__infographic {
  width: 100%;
  border-radius: 8px;
  overflow: hidden;
  background: #fff;
}

/* v-html content is outside scoped styling, so pierce with :deep() */
.syndrome2__infographic :deep(svg) {
  width: 100%;
  height: auto;
  display: block;
}

/* Stage groups: active = full color, others muted */
.syndrome2__infographic :deep(.svg-stage) {
  cursor: pointer;
  transition:
    opacity 0.45s ease,
    filter 0.45s ease;
}

.syndrome2__infographic :deep(.svg-stage.is-muted) {
  opacity: 0.2;
  filter: grayscale(0.55);
}

.syndrome2__infographic :deep(.svg-stage.is-muted:hover),
.syndrome2__infographic :deep(.svg-stage.is-muted:focus-visible) {
  opacity: 0.4;
  filter: grayscale(0);
}

.syndrome2__infographic :deep(.svg-stage.is-active) {
  opacity: 1;
  outline: none !important;
}
.syndrome2__infographic :deep(.svg-stage:active) {
  outline: none !important;
}

.syndrome2__infographic :deep(.svg-stage:focus-visible) {
  outline: 3px solid var(--accent);
  outline-offset: 3px;
}

/* Arrow-heading segment for the active stage */
.syndrome2__infographic :deep(.svg-arrow-seg) {
  opacity: 0.4;
  transition: opacity 0.45s ease;
}

.syndrome2__infographic :deep(.svg-arrow-seg.is-active) {
  opacity: 1;
}

/* Factor groups within revealed (current + previous) stages.
   Muted/future factors ignore the pointer so the click falls through to
   their stage group, which navigates to that stage. */
.syndrome2__infographic :deep(.svg-factor) {
  pointer-events: none;
  transition:
    opacity 0.3s ease,
    filter 0.3s ease;
}

.syndrome2__infographic :deep(.svg-factor.is-interactive) {
  pointer-events: auto;
  cursor: pointer;
}

.syndrome2__infographic :deep(.svg-stage.has-selection .svg-factor:not(.is-selected)) {
  opacity: 0.4;
}

.syndrome2__infographic :deep(.svg-factor.is-selected) {
  filter: drop-shadow(0 0 7px rgba(193, 14, 33, 0.7));
}

.syndrome2__infographic :deep(.svg-factor.is-interactive:hover) {
  filter: drop-shadow(0 0 5px rgba(193, 14, 33, 0.5));
}

.syndrome2__infographic :deep(.svg-factor:focus-visible) {
  outline: 3px solid var(--accent);
  outline-offset: 2px;
}

/* ─── Hint ───────────────────────────────────────────────────────────────── */
.syndrome2__hint {
  margin: 0.75rem 0 0;
  font-family: 'Myriad Pro', 'Helvetica Neue', Arial, sans-serif;
  font-size: 0.8125rem;
  letter-spacing: 0.02em;
  color: var(--ink-faint);
}

/* ─── Navigation ─────────────────────────────────────────────────────────── */
.syndrome2__nav {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 1.5rem 0 0;
  padding: 1rem 0;
  border-top: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
}

.syndrome2__nav-stages {
  display: flex;
  flex: 1;
  gap: 0.25rem;
  overflow-x: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
}

.syndrome2__nav-arrow {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: transparent;
  color: var(--ink-muted);
  font-size: 1.125rem;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    color 0.15s ease,
    opacity 0.15s ease;

  &:hover:not(:disabled) {
    border-color: var(--accent);
    color: var(--accent);
  }

  &:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }

  &:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
}

.syndrome2__nav-btn {
  flex-shrink: 0;
  padding: 0.5rem 1rem;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: transparent;
  color: var(--ink-faint);
  font-family: inherit;
  font-size: 0.8125rem;
  font-weight: 500;
  letter-spacing: 0.04em;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    color 0.15s ease,
    background 0.15s ease;

  &:hover {
    border-color: var(--ink-muted);
    color: var(--ink);
  }

  &.is-active {
    border-color: var(--accent);
    background: var(--accent);
    color: #fff;
  }

  &:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
}

/* ─── Content panel ──────────────────────────────────────────────────────── */
.syndrome2__content {
  margin-top: 2rem;
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.5rem;
}

@media (min-width: 768px) {
  .syndrome2__content {
    grid-template-columns: 1fr 1fr;
    align-items: start;
  }
}

.syndrome2__progress {
  margin: 0 0 0.5rem;
  font-family: 'Myriad Pro', 'Helvetica Neue', Arial, sans-serif;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--ink-faint);
}

.syndrome2__stage-title {
  font-size: clamp(1.125rem, 2vw, 1.5rem);
  font-weight: 600;
  margin: 0 0 0.75rem;
  color: var(--ink);
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.syndrome2__stage-label {
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--accent);
  font-family: 'Myriad Pro', 'Helvetica Neue', Arial, sans-serif;
}

.syndrome2__stage-desc {
  margin: 0;
  font-size: clamp(0.9375rem, 1.2vw, 1.0625rem);
  line-height: 1.65;
  color: var(--ink-muted);
}

/* ─── Factor detail ──────────────────────────────────────────────────────── */
.syndrome2__factor-detail {
  background: var(--surface-raised);
  border: 1px solid var(--border);
  border-left: 3px solid var(--accent);
  border-radius: 0 6px 6px 0;
  padding: 1.25rem 1.5rem;
}

.syndrome2__factor-detail.is-placeholder {
  border-left-color: var(--border);
  background: transparent;
}

.syndrome2__factor-title {
  font-size: 1.0625rem;
  font-weight: 600;
  margin: 0 0 0.625rem;
  color: var(--ink);
}

.syndrome2__factor-desc {
  margin: 0;
  font-size: 0.9375rem;
  line-height: 1.65;
  color: var(--ink-muted);
}

/* ─── Transition ─────────────────────────────────────────────────────────── */
.syndrome2-detail-enter-active,
.syndrome2-detail-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

.syndrome2-detail-enter-from,
.syndrome2-detail-leave-to {
  opacity: 0;
  transform: translateY(6px);
}

/* ─── Reduced motion ─────────────────────────────────────────────────────── */
@media (prefers-reduced-motion: reduce) {
  .syndrome2__infographic :deep(.svg-stage),
  .syndrome2__infographic :deep(.svg-arrow-seg),
  .syndrome2__infographic :deep(.svg-factor),
  .syndrome2-detail-enter-active,
  .syndrome2-detail-leave-active {
    transition: none !important;
  }
}

/* ─── Responsive ─────────────────────────────────────────────────────────── */
@media (max-width: 480px) {
  .syndrome2 {
    padding: 2rem 0 3rem;
  }

  .syndrome2__inner {
    padding: 0 1rem;
  }

  .syndrome2__nav-btn {
    padding: 0.5rem 0.625rem;
    font-size: 0.75rem;
  }
}
</style>
