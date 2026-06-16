<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import { syndromeStages } from '../data/syndrome-content.js'

const activeStageId = ref(0)
const selectedFactor = ref(null)

const activeStage = computed(() => syndromeStages[activeStageId.value])
const hasFactors = computed(() => activeStage.value.factors.length > 0)

function goToStage(id) {
  if (id === activeStageId.value) return
  activeStageId.value = id
  selectedFactor.value = null
}

function selectFactor(factor) {
  selectedFactor.value = factor
}

function clearFactor() {
  selectedFactor.value = null
}

function prevStage() {
  if (activeStageId.value > 0) goToStage(activeStageId.value - 1)
}

function nextStage() {
  if (activeStageId.value < syndromeStages.length - 1) goToStage(activeStageId.value + 1)
}

watch(activeStageId, () => {
  selectedFactor.value = null
})
</script>

<template>
  <section class="syndrome" aria-labelledby="syndrome-heading">
    <div class="syndrome__inner">
      <h2 id="syndrome-heading" class="syndrome__page-heading">CKM Syndrome Staging</h2>

      <!-- Infographic with interactive overlays.
           The SVG image is decorative (aria-hidden); the interactive content
           is the overlay buttons and the stage nav + description below. -->
      <div
        ref="infographicEl"
        class="syndrome__infographic"
      >
        <img
          src="/images/syndrome/infographic.svg"
          alt=""
          aria-hidden="true"
          class="syndrome__img"
          width="1914"
          height="811"
        />

        <!-- Factor overlay buttons (only for active stage factors) -->
        <template v-if="hasFactors">
          <button
            v-for="factor in activeStage.factors"
            :key="factor.id"
            class="syndrome__factor-btn"
            :class="{ 'is-active': selectedFactor?.id === factor.id }"
            :style="{ left: factor.position.x + '%', top: factor.position.y + '%' }"
            :aria-label="`${factor.label}: ${selectedFactor?.id === factor.id ? 'selected, press again or Escape to dismiss' : 'press to learn more'}`"
            :aria-expanded="selectedFactor?.id === factor.id"
            @click="selectedFactor?.id === factor.id ? clearFactor() : selectFactor(factor)"
            @mouseenter="selectFactor(factor)"
            @mouseleave="clearFactor"
            @focus="selectFactor(factor)"
            @keydown.escape="clearFactor"
          >
            <span class="sr-only">{{ factor.label }}</span>
          </button>
        </template>

        <!-- Hint text when factors are available -->
        <p v-if="hasFactors" class="syndrome__hint" aria-hidden="true">
          Hover or click the highlighted areas to learn more
        </p>
      </div>

      <!-- Stage navigation -->
      <nav
        ref="navEl"
        class="syndrome__nav"
        aria-label="CKM syndrome stages"
      >
        <button
          class="syndrome__nav-arrow"
          :disabled="activeStageId === 0"
          aria-label="Previous stage"
          @click="prevStage"
        >
          <span aria-hidden="true">←</span>
        </button>

        <div class="syndrome__nav-stages" role="list">
          <button
            v-for="stage in syndromeStages"
            :key="stage.id"
            role="listitem"
            class="syndrome__nav-btn"
            :class="{ 'is-active': activeStageId === stage.id }"
            :aria-current="activeStageId === stage.id ? 'step' : undefined"
            @click="goToStage(stage.id)"
          >
            <span class="syndrome__nav-btn-label">{{ stage.label }}</span>
          </button>
        </div>

        <button
          class="syndrome__nav-arrow"
          :disabled="activeStageId === syndromeStages.length - 1"
          aria-label="Next stage"
          @click="nextStage"
        >
          <span aria-hidden="true">→</span>
        </button>
      </nav>

      <!-- Stage content panel -->
      <div class="syndrome__content">
        <div class="syndrome__stage-info" aria-live="polite" aria-atomic="false">
          <h3 class="syndrome__stage-title">
            <span class="syndrome__stage-label">{{ activeStage.label }}</span>
            {{ activeStage.title }}
          </h3>
          <p class="syndrome__stage-desc">{{ activeStage.description }}</p>
        </div>

        <!-- Factor detail (shown when a factor is hovered/focused/selected) -->
        <Transition name="syndrome-detail">
          <div
            v-if="selectedFactor"
            ref="detailEl"
            class="syndrome__factor-detail"
            role="region"
            :aria-label="`Details: ${selectedFactor.label}`"
          >
            <h4 class="syndrome__factor-title">{{ selectedFactor.label }}</h4>
            <p class="syndrome__factor-desc">{{ selectedFactor.description }}</p>
          </div>
        </Transition>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* ─── Design tokens ──────────────────────────────────────────────────────── */
.syndrome {
  --accent: #c10e21;
  --accent-hover: #9c0c1a;
  --ink: #1a1a1a;
  --ink-muted: #4a4a4a;
  --ink-faint: #767676;
  --surface: #fff;
  --surface-raised: #f9f4ef;
  --border: #e2d9d0;
  --stage-0: #4ba877;
  --stage-1: #98c054;
  --stage-2: #e8b84b;
  --stage-3: #e07a30;
  --stage-4: #c83030;

  font-family:
    'Chronicle Display',
    'Georgia',
    'Times New Roman',
    serif;
  color: var(--ink);
  background: var(--surface);
  padding: 3rem 0 5rem;
}

/* ─── Layout ─────────────────────────────────────────────────────────────── */
.syndrome__inner {
  max-width: 1400px;
  margin: 0 auto;
  padding: 0 2rem;
}

.syndrome__page-heading {
  font-size: clamp(1.5rem, 3vw, 2.25rem);
  font-weight: 600;
  margin: 0 0 2rem;
  color: var(--ink);
}

/* ─── Infographic ────────────────────────────────────────────────────────── */
.syndrome__infographic {
  position: relative;
  width: 100%;
  /* 811/1914 = 42.37% aspect ratio */
  padding-top: 42.37%;
  border-radius: 8px;
  overflow: hidden;
  background: #fff;
}

.syndrome__img {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  display: block;
}

/* ─── Factor buttons ─────────────────────────────────────────────────────── */
.syndrome__factor-btn {
  position: absolute;
  transform: translate(-50%, -50%);
  width: 52px;
  height: 52px;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
  border-radius: 50%;
  z-index: 2;

  /* Visible ring indicator */
  &::before {
    content: '';
    position: absolute;
    inset: 8px;
    border-radius: 50%;
    border: 2.5px solid rgba(255, 255, 255, 0.85);
    background: rgba(255, 255, 255, 0.15);
    box-shadow:
      0 0 0 1.5px rgba(0, 0, 0, 0.25),
      inset 0 0 0 1.5px rgba(0, 0, 0, 0.1);
    transition:
      border-color 0.15s ease,
      background 0.15s ease,
      transform 0.15s ease,
      box-shadow 0.15s ease;
  }

  /* Pulse animation ring */
  &::after {
    content: '';
    position: absolute;
    inset: 8px;
    border-radius: 50%;
    border: 2px solid rgba(255, 255, 255, 0.5);
    animation: syndrome-pulse 2.2s ease-out infinite;
  }

  &:hover::before,
  &.is-active::before {
    border-color: #fff;
    background: rgba(255, 255, 255, 0.35);
    box-shadow:
      0 0 0 2px var(--accent),
      0 0 12px rgba(193, 14, 33, 0.4);
    transform: scale(1.2);
  }

  &.is-active::before {
    background: rgba(255, 255, 255, 0.45);
  }

  &:focus-visible {
    outline: 3px solid #fff;
    outline-offset: 2px;
    box-shadow: 0 0 0 5px var(--accent);
  }
}

@keyframes syndrome-pulse {
  0% { transform: scale(1); opacity: 0.7; }
  60% { transform: scale(1.7); opacity: 0; }
  100% { transform: scale(1.7); opacity: 0; }
}

/* ─── Hint text ──────────────────────────────────────────────────────────── */
.syndrome__hint {
  position: absolute;
  bottom: 0.5rem;
  left: 50%;
  transform: translateX(-50%);
  margin: 0;
  padding: 0.25rem 0.75rem;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 0.75rem;
  font-family:
    'Myriad Pro',
    'Helvetica Neue',
    Arial,
    sans-serif;
  border-radius: 100px;
  white-space: nowrap;
  pointer-events: none;
  letter-spacing: 0.02em;
}

/* ─── Navigation ─────────────────────────────────────────────────────────── */
.syndrome__nav {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 1.5rem 0 0;
  padding: 1rem 0;
  border-top: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
}

.syndrome__nav-stages {
  display: flex;
  flex: 1;
  gap: 0.25rem;
  overflow-x: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar { display: none; }
}

.syndrome__nav-arrow {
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

.syndrome__nav-btn {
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
.syndrome__content {
  margin-top: 2rem;
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.5rem;
}

@media (min-width: 768px) {
  .syndrome__content {
    grid-template-columns: 1fr 1fr;
    align-items: start;
  }
}

.syndrome__stage-info {
  /* Live region content */
}

.syndrome__stage-title {
  font-size: clamp(1.125rem, 2vw, 1.5rem);
  font-weight: 600;
  margin: 0 0 0.75rem;
  color: var(--ink);
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.syndrome__stage-label {
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--accent);
  font-family:
    'Myriad Pro',
    'Helvetica Neue',
    Arial,
    sans-serif;
}

.syndrome__stage-desc {
  margin: 0;
  font-size: clamp(0.9375rem, 1.2vw, 1.0625rem);
  line-height: 1.65;
  color: var(--ink-muted);
}

/* ─── Factor detail ──────────────────────────────────────────────────────── */
.syndrome__factor-detail {
  background: var(--surface-raised);
  border: 1px solid var(--border);
  border-left: 3px solid var(--accent);
  border-radius: 0 6px 6px 0;
  padding: 1.25rem 1.5rem;
}

.syndrome__factor-title {
  font-size: 1.0625rem;
  font-weight: 600;
  margin: 0 0 0.625rem;
  color: var(--ink);
}

.syndrome__factor-desc {
  margin: 0;
  font-size: 0.9375rem;
  line-height: 1.65;
  color: var(--ink-muted);
}

/* ─── Transition ─────────────────────────────────────────────────────────── */
.syndrome-detail-enter-active,
.syndrome-detail-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

.syndrome-detail-enter-from,
.syndrome-detail-leave-to {
  opacity: 0;
  transform: translateY(6px);
}

/* ─── Accessibility ──────────────────────────────────────────────────────── */
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

/* ─── Reduced motion ─────────────────────────────────────────────────────── */
@media (prefers-reduced-motion: reduce) {
  .syndrome__factor-btn::after {
    animation: none !important;
  }
  .syndrome__factor-btn::before {
    transition: none !important;
  }
  .syndrome-detail-enter-active,
  .syndrome-detail-leave-active {
    transition: none !important;
  }
}

/* ─── Responsive ─────────────────────────────────────────────────────────── */
@media (max-width: 480px) {
  .syndrome {
    padding: 2rem 0 3rem;
  }

  .syndrome__inner {
    padding: 0 1rem;
  }

  .syndrome__nav-btn {
    padding: 0.5rem 0.625rem;
    font-size: 0.75rem;
  }
}
</style>
