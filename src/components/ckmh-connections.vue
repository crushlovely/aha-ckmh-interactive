<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import {
  PERSONAS,
  PERSONA_ORDER,
  ckmhContent,
  readPersonaCookie,
  writePersonaCookie,
} from '../data/ckmh-content.js'

defineProps({
  ckmhData: { type: Object, required: false, default: null },
})

const content = ckmhContent

// Base path for /public assets (handles the non-root production base URL).
const baseUrl = import.meta.env.BASE_URL

const PERSONA_COOKIE = 'ckmh_persona'

// ── Persona state ──
const persona = ref(null)
const personaIsSet = computed(() => persona.value !== null)

function selectPersona(id) {
  if (!PERSONA_ORDER.includes(id)) return
  persona.value = id
  writePersonaCookie(id, PERSONA_COOKIE)
}

function openPersonaSwitcher() {
  persona.value = null
}

// One scene's scroll distance = the rendered height of the sticky stage.
// Using this measured value instead of window.innerHeight keeps button
// navigation and scroll detection consistent on mobile, where the dynamic
// browser toolbar makes window.innerHeight differ from the svh-based layout
// (and change mid-scroll) — which otherwise makes the nav buttons jump to the
// wrong place or appear to do nothing.
function sceneStep() {
  const inner = ckmhEl.value?.querySelector('.ckmh-inner')
  return inner?.getBoundingClientRect().height || window.innerHeight
}

// One slide's width on the mobile carousel.
function carouselStep() {
  return scenesEl.value?.clientWidth || window.innerWidth
}

function scrollToScene(index) {
  const clamped = Math.max(0, Math.min(SCENE_ORDER.length - 1, index))
  nextSceneFocusKey = SCENE_ORDER[clamped]
  if (isDesktop.value) {
    // Desktop: vertical scrollytelling — scroll the window to the scene's zone.
    if (!ckmhEl.value) return
    const ckmhTop = ckmhEl.value.getBoundingClientRect().top + window.scrollY
    window.scrollTo({ top: ckmhTop + clamped * sceneStep(), behavior: 'smooth' })
  } else {
    // Mobile: horizontal carousel — scroll the track to the slide.
    scenesEl.value?.scrollTo({ left: clamped * carouselStep(), behavior: 'smooth' })
  }
}

function scrollToNextScene() {
  scrollToScene(SCENE_ORDER.indexOf(activeSceneKey.value) + 1)
}

// The stages experience (ckm-syndrome) renders directly below this component
// on the combined page — scroll to whatever follows the scrollytelling block.
function scrollToStages() {
  if (!ckmhEl.value) return
  const top = ckmhEl.value.getBoundingClientRect().bottom + window.scrollY
  window.scrollTo({ top, behavior: 'smooth' })
}

function scrollToPrevScene() {
  scrollToScene(SCENE_ORDER.indexOf(activeSceneKey.value) - 1)
}

const welcomeForPersona = computed(
  () => content.oneBody.welcome[persona.value] || content.oneBody.welcome.novice,
)

const ctaForPersona = computed(
  () => content.cta.byPersona[persona.value] || content.cta.byPersona.novice,
)

// ── Scene 9: Take Action ──
const selectedHabit = ref(null)
const selectedHabitData = computed(
  () => content.takeAction.habits.find((h) => h.id === selectedHabit.value) ?? null,
)

function selectHabit(id) {
  selectedHabit.value = selectedHabit.value === id ? null : id
}

// ── Scene 4: stat reveal ──
const revealed = ref(false)

function revealStat() {
  revealed.value = true
}

// ── Scene 3: tap-to-explore teammates ──
const openTeammate = ref(null)
const exploredTeammates = ref(new Set())
const hasExplored = computed(() => exploredTeammates.value.size > 0)

function toggleTeammate(id) {
  if (openTeammate.value === id) {
    openTeammate.value = null
  } else {
    openTeammate.value = id
    exploredTeammates.value = new Set([...exploredTeammates.value, id])
    // Brighten the corresponding circle in the Venn
    brightenRegion(id)
  }
}

// ── Venn visual state (reactive, drives :style bindings — no GSAP) ──
const vennScale = ref(1.1)
const vennX = ref(0)
const vennY = ref(0)
const cardiovascularClass = ref('venn-state-full')
const kidneyClass = ref('venn-state-full')
const metabolicClass = ref('venn-state-full')
// Center badge: hidden only when all three groups are hidden, full otherwise.
const centerClass = computed(() =>
  cardiovascularClass.value === 'venn-state-hidden' &&
  kidneyClass.value === 'venn-state-hidden' &&
  metabolicClass.value === 'venn-state-hidden'
    ? 'venn-state-hidden'
    : 'venn-state-full',
)
const shiftWarnOpacity = ref(0)
const shiftHopeOpacity = ref(0)

// Per-scene scaling of the Venn only applies on the desktop (side-by-side)
// layout. On mobile the diagram keeps a constant size — no shrinking.
const isDesktop = ref(false)

const vennStyle = computed(() => {
  const scale = isDesktop.value ? vennScale.value : 1
  return {
    transform: `scale(${scale}) translate(${vennX.value}px, ${vennY.value}px)`,
  }
})

// Which connection pair is active — drives the traveling-dot animation layer.
const connectorScene = computed(() => {
  if (activeSceneKey.value === 'hk') return 'hk'
  if (activeSceneKey.value === 'hm') return 'hm'
  if (activeSceneKey.value === 'km') return 'km'
  return null
})

// Connection scene refs
const guessScene = ref(null)
const guessStatsScene = ref(null)
const vennIntroScene = ref(null)
const ckmStagesIntroScene = ref(null)
const ckmStage0Scene = ref(null)
const ckmStage1Scene = ref(null)
const ckmStage2Scene = ref(null)
const ckmStage3Scene = ref(null)
const ckmStage4Scene = ref(null)
const hkScene = ref(null)
const hmScene = ref(null)
const kmScene = ref(null)
const shiftScene = ref(null)
const takeActionScene = ref(null)
const ctaScene = ref(null)

// Venn group state class names — applied to each <g> in the illustrated SVG.
// CSS defines the opacity (and any icon scaling) for each state.
const STATE_FULL = 'venn-state-full' // spotlight / fully lit
// const STATE_DIM = 'venn-state-dim' // slightly dim — non-connected in connection scenes
const STATE_SUBDUED = 'venn-state-subdued' // default background dim (teammates scene)
const STATE_FAINT = 'venn-state-faint' // barely visible (CKM stage 0 healthy)
const STATE_HIDDEN = 'venn-state-hidden' // fully hidden

// ── Scene progress dots (visual flair / wayfinding) ────
// Order of beats the reader walks through. Drives the persistent
// dot indicator at the bottom of the viewport.
const SCENE_ORDER = [
  'oneBody',
  'teammates',
  'guess',
  'guessStats',
  'vennIntro',
  'hk',
  'hm',
  'km',
  'shift',
  'ckmStagesIntro',
  'ckmStage0',
  'ckmStage1',
  'ckmStage2',
  'ckmStage3',
  'ckmStage4',
  'takeAction',
  'cta',
]
const sceneIndex = computed(() => {
  const idx = SCENE_ORDER.indexOf(activeSceneKey.value)
  return idx === -1 ? 0 : idx
})

// ── Scene refs (for ScrollTrigger) ──
const oneBodyScene = ref(null)
const teammatesScene = ref(null)
const stubScene = ref(null)

// ── Per-scene Venn states ──
// scale: overall Venn size; x/y: viewport-relative position offsets
// states: STATE_* class name for each illustrated SVG group (cardiovascular/kidney/metabolic).
// The class drives opacity via CSS and can also trigger .venn-icon scale rules.
const VENN_STATES = {
  oneBody: {
    scale: 1.1,
    x: 0,
    y: 0,
    states: { cardiovascular: STATE_FULL, kidney: STATE_FULL, metabolic: STATE_FULL },
  },
  teammates: {
    // Diagram is the interactive surface — tapping a teammate brightens its group.
    // Default: all groups subdued so any one can stand out on tap.
    scale: 1,
    x: 0,
    y: 0,
    states: { cardiovascular: STATE_SUBDUED, kidney: STATE_SUBDUED, metabolic: STATE_SUBDUED },
  },
  guess: {
    scale: 0.6,
    x: 0,
    y: 0,
    states: { cardiovascular: STATE_HIDDEN, kidney: STATE_HIDDEN, metabolic: STATE_HIDDEN },
  },
  guessStats: {
    scale: 0.6,
    x: 0,
    y: 0,
    states: { cardiovascular: STATE_HIDDEN, kidney: STATE_HIDDEN, metabolic: STATE_HIDDEN },
  },
  vennIntro: {
    // Hero moment — all three groups fully lit
    scale: 1.0,
    x: 0,
    y: 0,
    states: { cardiovascular: STATE_FULL, kidney: STATE_FULL, metabolic: STATE_FULL },
  },
  hk: {
    // Heart–kidney connection: cardiovascular + kidney full, metabolic slightly dim
    scale: 0.88,
    x: 0,
    y: 0,
    states: { cardiovascular: STATE_FULL, kidney: STATE_FULL, metabolic: STATE_FAINT },
  },
  hm: {
    // Heart–metabolic connection: cardiovascular + metabolic full, kidney slightly dim
    scale: 0.88,
    x: 0,
    y: 0,
    states: { cardiovascular: STATE_FULL, kidney: STATE_FAINT, metabolic: STATE_FULL },
  },
  km: {
    // Kidney–metabolic connection: kidney + metabolic full, cardiovascular slightly dim
    scale: 0.88,
    x: 0,
    y: 0,
    states: { cardiovascular: STATE_FAINT, kidney: STATE_FULL, metabolic: STATE_FULL },
  },
  shift: {
    // Full Venn presence — dim/recover sequence plays via playShift()
    scale: 0.85,
    x: 0,
    y: 0,
    states: { cardiovascular: STATE_FULL, kidney: STATE_FULL, metabolic: STATE_FULL },
  },
  // CKM Stages — Venn progressively lights up as systems get involved
  ckmStagesIntro: {
    scale: 0.75,
    x: 0,
    y: 0,
    states: { cardiovascular: STATE_SUBDUED, kidney: STATE_SUBDUED, metabolic: STATE_SUBDUED },
  },
  ckmStage0: {
    // Healthy — all systems very faint (minimal presence)
    scale: 0.75,
    x: 0,
    y: 0,
    states: { cardiovascular: STATE_FAINT, kidney: STATE_FAINT, metabolic: STATE_FAINT },
  },
  ckmStage1: {
    // Metabolic risk — metabolic full, cardiovascular + kidney faint
    scale: 0.75,
    x: 0,
    y: 0,
    states: { cardiovascular: STATE_FAINT, kidney: STATE_FAINT, metabolic: STATE_FULL },
  },
  ckmStage2: {
    // Kidney involvement — metabolic + kidney full, cardiovascular faint
    scale: 0.75,
    x: 0,
    y: 0,
    states: { cardiovascular: STATE_FAINT, kidney: STATE_FULL, metabolic: STATE_FULL },
  },
  ckmStage3: {
    // All three systems engaged
    scale: 0.75,
    x: 0,
    y: 0,
    states: { cardiovascular: STATE_FULL, kidney: STATE_FULL, metabolic: STATE_FULL },
  },
  ckmStage4: {
    // Full CVD — all three systems fully lit
    scale: 0.75,
    x: 0,
    y: 0,
    states: { cardiovascular: STATE_FULL, kidney: STATE_FULL, metabolic: STATE_FULL },
  },
  takeAction: {
    // Venn ducks out — eight habits are the entire focus of this beat
    scale: 0.5,
    x: 0,
    y: 0,
    states: { cardiovascular: STATE_HIDDEN, kidney: STATE_HIDDEN, metabolic: STATE_HIDDEN },
  },
  cta: {
    // Earned closing — all three groups return to full hero presence
    scale: 1.0,
    x: 0,
    y: 0,
    states: { cardiovascular: STATE_FULL, kidney: STATE_FULL, metabolic: STATE_FULL },
  },
  stub: {
    scale: 0.45,
    x: 0,
    y: 0,
    states: { cardiovascular: STATE_SUBDUED, kidney: STATE_SUBDUED, metabolic: STATE_SUBDUED },
  },
}

function applyVennState(stateKey) {
  const s = VENN_STATES[stateKey]
  if (!s) return
  vennScale.value = s.scale
  vennX.value = s.x
  vennY.value = s.y
  cardiovascularClass.value = s.states.cardiovascular
  kidneyClass.value = s.states.kidney
  metabolicClass.value = s.states.metabolic
}

function brightenRegion(regionId) {
  // teammate IDs (heart/kidney/metabolic) map to SVG group IDs
  const idMap = { heart: 'cardiovascular', kidney: 'kidney', metabolic: 'metabolic' }
  const svgId = idMap[regionId] || regionId
  cardiovascularClass.value = svgId === 'cardiovascular' ? STATE_FULL : STATE_SUBDUED
  kidneyClass.value = svgId === 'kidney' ? STATE_FULL : STATE_SUBDUED
  metabolicClass.value = svgId === 'metabolic' ? STATE_FULL : STATE_SUBDUED
}

function resetRegions() {
  cardiovascularClass.value = STATE_SUBDUED
  kidneyClass.value = STATE_SUBDUED
  metabolicClass.value = STATE_SUBDUED
}

// When a teammate is closed (no openTeammate), reset to faint baseline
watch(openTeammate, (newVal) => {
  if (newVal === null) resetRegions()
})

// ── Shift scene: dim/recover sequence ──
const shiftPlayed = ref(false)

function playShift() {
  if (shiftPlayed.value) return
  shiftPlayed.value = true

  // Phase A: dim all groups
  cardiovascularClass.value = STATE_FAINT
  kidneyClass.value = STATE_FAINT
  metabolicClass.value = STATE_FAINT

  // Show warn message after 400ms
  setTimeout(() => {
    shiftWarnOpacity.value = 1
  }, 400)
  // Hide warn message
  setTimeout(() => {
    shiftWarnOpacity.value = 0
  }, 2700)
  // Phase B: recover all groups
  setTimeout(() => {
    cardiovascularClass.value = STATE_FULL
    kidneyClass.value = STATE_FULL
    metabolicClass.value = STATE_FULL
  }, 3100)
  // Show hope message
  setTimeout(() => {
    shiftHopeOpacity.value = 1
  }, 3400)
}

// Root element ref — used to calculate scroll progress within the component.
const ckmhEl = ref(null)
// Horizontal carousel track (mobile only). On desktop the scenes are not a
// scroller — window scroll drives them — and this ref is unused.
const scenesEl = ref(null)
// Selector dialog ref — for focus management.
const selectorEl = ref(null)
// Tracks the scene key that should receive focus after programmatic navigation.
let nextSceneFocusKey = null

// Map scene key → its section ref element.
function getSceneEl(key) {
  const map = {
    oneBody: oneBodyScene,
    teammates: teammatesScene,
    guess: guessScene,
    guessStats: guessStatsScene,
    vennIntro: vennIntroScene,
    hk: hkScene,
    hm: hmScene,
    km: kmScene,
    shift: shiftScene,
    ckmStagesIntro: ckmStagesIntroScene,
    ckmStage0: ckmStage0Scene,
    ckmStage1: ckmStage1Scene,
    ckmStage2: ckmStage2Scene,
    ckmStage3: ckmStage3Scene,
    ckmStage4: ckmStage4Scene,
    takeAction: takeActionScene,
    cta: ctaScene,
  }
  return map[key]?.value ?? null
}

// Move focus to the h2 heading of a scene for screen-reader navigation.
// Adds tabindex="-1" temporarily (cleaned up on blur).
function focusSceneHeading(key) {
  const el = getSceneEl(key)
  if (!el) return
  const heading = el.querySelector('h2, h1')
  if (!heading) return
  heading.setAttribute('tabindex', '-1')
  heading.focus({ preventScroll: true })
  heading.addEventListener('blur', () => heading.removeAttribute('tabindex'), { once: true })
}

// Focus trap for the selector dialog. Keeps Tab/Shift+Tab within the dialog.
function handleSelectorKeydown(e) {
  if (e.key !== 'Tab') return
  const focusableQuery =
    'button:not(:disabled), a[href], input:not(:disabled), [tabindex]:not([tabindex="-1"])'
  const focusable = [...(selectorEl.value?.querySelectorAll(focusableQuery) ?? [])]
  if (!focusable.length) return
  const first = focusable[0]
  const last = focusable[focusable.length - 1]
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault()
    last.focus()
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault()
    first.focus()
  }
}

// Scroll-position-to-scene-key mapping.
// Math-based: divides scroll progress within .ckmh by window.innerHeight to
// get scene index. Works correctly whether component is standalone or embedded
// in a page with header/footer.
const activeSceneKey = ref(null)
let scrollHandler = null
let scrollTarget = null // window (desktop) or the carousel track (mobile)
let scrollRafPending = false

function getCurrentSceneKey() {
  if (isDesktop.value) {
    // Desktop: derive the scene from vertical scroll progress within .ckmh.
    if (!ckmhEl.value) return 'oneBody'
    const ckmhTop = ckmhEl.value.getBoundingClientRect().top + window.scrollY
    const relativeScroll = Math.max(0, window.scrollY - ckmhTop)
    const i = Math.min(SCENE_ORDER.length - 1, Math.floor(relativeScroll / sceneStep()))
    return SCENE_ORDER[i] || 'oneBody'
  }
  // Mobile: derive the scene from the carousel's horizontal scroll position.
  const track = scenesEl.value
  if (!track) return 'oneBody'
  const i = Math.min(SCENE_ORDER.length - 1, Math.round(track.scrollLeft / carouselStep()))
  return SCENE_ORDER[i] || 'oneBody'
}

function handleScroll() {
  const key = getCurrentSceneKey()
  if (key !== activeSceneKey.value) {
    activeSceneKey.value = key
    applyVennState(key)
    if (key === 'shift') playShift()
    if (nextSceneFocusKey === key) {
      nextSceneFocusKey = null
      nextTick(() => focusSceneHeading(key))
    }
  }
}

// rAF-throttled — the horizontal track fires scroll rapidly while swiping.
function onScroll() {
  if (scrollRafPending) return
  scrollRafPending = true
  requestAnimationFrame(() => {
    scrollRafPending = false
    handleScroll()
  })
}

function setupSceneObserver() {
  if (!oneBodyScene.value) return

  // Initial Venn state
  activeSceneKey.value = getCurrentSceneKey()
  applyVennState(activeSceneKey.value)

  // Listen on whichever element scrolls in the current layout: the window
  // (desktop vertical scrollytelling) or the carousel track (mobile).
  if (scrollHandler && scrollTarget) scrollTarget.removeEventListener('scroll', scrollHandler)
  scrollHandler = onScroll
  scrollTarget = isDesktop.value ? window : scenesEl.value
  scrollTarget?.addEventListener('scroll', scrollHandler, { passive: true })
}

let wheelGuard = null

function lockScroll() {
  document.documentElement.style.overflow = 'hidden'
  document.body.style.overflow = 'hidden'
  // Belt-and-suspenders: block wheel/touch events on the component itself
  // in case the page has a scroll container other than body.
  if (ckmhEl.value && !wheelGuard) {
    wheelGuard = (e) => e.preventDefault()
    ckmhEl.value.addEventListener('wheel', wheelGuard, { passive: false })
    ckmhEl.value.addEventListener('touchmove', wheelGuard, { passive: false })
  }
}

function unlockScroll() {
  document.documentElement.style.overflow = ''
  document.body.style.overflow = ''
  if (ckmhEl.value && wheelGuard) {
    ckmhEl.value.removeEventListener('wheel', wheelGuard)
    ckmhEl.value.removeEventListener('touchmove', wheelGuard)
    wheelGuard = null
  }
}

function scrollToCkmhTop() {
  if (isDesktop.value) {
    if (!ckmhEl.value) return
    const ckmhTop = ckmhEl.value.getBoundingClientRect().top + window.scrollY
    window.scrollTo({ top: ckmhTop, behavior: 'instant' })
  } else if (scenesEl.value) {
    // Reset the carousel to the first slide.
    scenesEl.value.scrollLeft = 0
  }
}

// Track the desktop breakpoint so the Venn only scales per-scene on desktop.
let desktopMql = null
function updateIsDesktop(e) {
  isDesktop.value = e.matches
  // Layout changed (vertical ↔ carousel) — re-attach scroll handling to the
  // element that now scrolls, once the new layout has rendered.
  nextTick(() => requestAnimationFrame(() => setupSceneObserver()))
}

onMounted(() => {
  desktopMql = window.matchMedia('(min-width: 800px)')
  isDesktop.value = desktopMql.matches
  desktopMql.addEventListener('change', updateIsDesktop)

  const saved = readPersonaCookie(PERSONA_COOKIE)
  if (saved) {
    persona.value = saved
  } else {
    // Selector is visible on first load — prevent scrolling past it and focus first option
    nextTick(() => {
      lockScroll()
      requestAnimationFrame(() => {
        selectorEl.value?.querySelector('.ckmh-selector__option')?.focus()
      })
    })
  }

  // Defer setup to nextTick + RAF so Vue has rendered and layout has settled
  nextTick(() => {
    requestAnimationFrame(() => setupSceneObserver())
  })
})

onBeforeUnmount(() => {
  unlockScroll()
  if (scrollHandler && scrollTarget) {
    scrollTarget.removeEventListener('scroll', scrollHandler)
    scrollHandler = null
    scrollTarget = null
  }
  desktopMql?.removeEventListener('change', updateIsDesktop)
})

// Re-run setup when persona is set (the experience div becomes visible only then)
watch(personaIsSet, (isSet) => {
  if (isSet) {
    unlockScroll()
    // Snap to scene 0 regardless of how far the user may have scrolled
    // while the selector was open.
    scrollToCkmhTop()
    nextTick(() => {
      requestAnimationFrame(() => {
        setupSceneObserver()
        // Move focus into the experience so keyboard/SR users land at scene 1
        focusSceneHeading('oneBody')
      })
    })
  } else {
    // Selector re-opened via persona switcher — scroll to top, then lock and focus
    scrollToCkmhTop()
    nextTick(() => {
      lockScroll()
      requestAnimationFrame(() => {
        selectorEl.value?.querySelector('.ckmh-selector__option')?.focus()
      })
    })
  }
})
</script>

<template>
  <div
    ref="ckmhEl"
    class="ckmh"
    :data-persona="persona"
    :style="{ '--ckmh-scene-count': SCENE_ORDER.length }"
  >
    <!-- .ckmh-inner is the sticky visual stage.
         .ckmh provides the scroll height (--ckmh-scene-count × 100svh).
         All position:fixed UI lives inside here as position:absolute. -->
    <div class="ckmh-inner">
      <!-- ─── Scene 1: Audience selector overlay ─── -->
      <Transition name="ckmh-selector-fade">
        <div
          v-if="!personaIsSet"
          ref="selectorEl"
          class="ckmh-selector"
          role="dialog"
          aria-labelledby="ckmh-selector-headline"
          aria-modal="true"
          @keydown="handleSelectorKeydown"
        >
          <div class="ckmh-selector__inner">
            <p class="ckmh-overline">{{ content.whoAreYou.overline }}</p>
            <h1 id="ckmh-selector-headline" class="ckmh-selector__headline">
              {{ content.whoAreYou.headline }}
            </h1>
            <p class="ckmh-selector__body">{{ content.whoAreYou.body }}</p>
            <ul class="ckmh-selector__options">
              <li v-for="(id, j) in PERSONA_ORDER" :key="id" :style="{ '--i': j }">
                <button type="button" class="ckmh-selector__option" @click="selectPersona(id)">
                  <span class="ckmh-selector__option-label">
                    {{ PERSONAS[id].label }}
                  </span>
                  <span class="ckmh-selector__option-arrow" aria-hidden="true">→</span>
                </button>
              </li>
            </ul>
          </div>
        </div>
      </Transition>

      <!-- ─── Scrollytelling experience ─── -->
      <div v-show="personaIsSet" class="ckmh-experience">
        <!-- DEBUG: Persona switcher chip (will be removed before launch) -->
        <button
          v-if="personaIsSet"
          type="button"
          class="ckmh-persona-switch"
          @click="openPersonaSwitcher"
        >
          <span class="ckmh-persona-switch__short">
            {{ persona ? PERSONAS[persona].short : '' }}
          </span>
          <span class="ckmh-persona-switch__change">change</span>
        </button>

        <!-- Color backdrop — soft multi-toned wash using all three brand
           colors at very low saturation. Fades in only on the opening
           scene to give it a distinct, warm atmosphere before the journey
           transitions to clean white for the rest of the experience. -->
        <div class="ckmh-bg-tint" aria-hidden="true"></div>

        <!-- Persistent Venn (fixed in viewport, behind scene content) -->
        <!-- Illustrated SVG — three groups (cardiovascular/kidney/metabolic) + center badge.
           Opacity on each group fades the circle, icon, and label together.
           The center badge is always fully visible. -->
        <div class="ckmh-venn" :style="vennStyle" aria-hidden="true">
          <svg
            viewBox="0 0 1300 1300"
            class="ckmh-venn__svg"
            :class="connectorScene ? `connector-active connector-active--${connectorScene}` : ''"
            preserveAspectRatio="xMidYMid meet"
            overflow="visible"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <!-- Gradient strokes for connector tracks.
                 Start/end coordinates are external tangent contact points — where a parallel
                 tangent line touches each circle pair on the outside face (not the outermost tips).
                 All six points lie on a circle of r≈525 centered at the Venn circumcenter (648,653). -->
              <linearGradient
                id="venn-grad-hk"
                gradientUnits="userSpaceOnUse"
                x1="368"
                y1="209"
                x2="123"
                y2="638"
              >
                <stop offset="0%" stop-color="#880000" />
                <stop offset="100%" stop-color="#317754" />
              </linearGradient>
              <linearGradient
                id="venn-grad-hm"
                gradientUnits="userSpaceOnUse"
                x1="921"
                y1="206"
                x2="1172"
                y2="636"
              >
                <stop offset="0%" stop-color="#880000" />
                <stop offset="100%" stop-color="#0171A4" />
              </linearGradient>
              <linearGradient
                id="venn-grad-km"
                gradientUnits="userSpaceOnUse"
                x1="400"
                y1="1116"
                x2="896"
                y2="1117"
              >
                <stop offset="0%" stop-color="#317754" />
                <stop offset="100%" stop-color="#0171A4" />
              </linearGradient>
            </defs>
            <g id="kidney" :class="kidneyClass">
              <circle
                cx="400.23"
                cy="796.23"
                r="320.23"
                fill="#317754"
                fill-opacity="0.75"
                stroke="white"
                stroke-width="16"
              />
              <path
                d="M314.564 1033.7L312.401 1038.34L310.256 1037.38C308.866 1036.76 307.785 1036.01 307.013 1035.13C306.259 1034.2 305.658 1032.95 305.208 1031.37C304.818 1029.77 304.45 1027.54 304.104 1024.69L302.284 1010.16L300.874 1009.53L291.712 1029.19L286.44 1026.84L306.641 983.493L311.914 985.844L302.866 1005.26L303.908 1005.72L326.014 992.131L331.961 994.783L308.011 1009.47L309.934 1024.41C310.175 1026.44 310.411 1027.94 310.642 1028.93C310.873 1029.92 311.222 1030.81 311.689 1031.61C312.175 1032.37 312.888 1032.95 313.828 1033.37L314.564 1033.7Z"
                fill="white"
              />
              <path
                d="M339.402 996.885L344.908 998.64L329.831 1043.96L324.325 1042.21L339.402 996.885Z"
                fill="white"
              />
              <path
                d="M364.82 1003.76C369.05 1004.57 372.56 1006.24 375.348 1008.78C378.145 1011.27 380.053 1014.44 381.073 1018.29C382.146 1022.09 382.229 1026.28 381.321 1030.85C380.387 1035.55 378.68 1039.54 376.202 1042.8C373.777 1046.03 370.781 1048.33 367.216 1049.7C363.651 1051.08 359.753 1051.36 355.523 1050.55L344.618 1048.47L353.915 1001.68L364.82 1003.76ZM355.937 1045.36C359.153 1045.98 362.099 1045.76 364.776 1044.72C367.46 1043.64 369.721 1041.81 371.558 1039.25C373.394 1036.68 374.688 1033.51 375.439 1029.73C376.163 1026.08 376.153 1022.8 375.408 1019.87C374.671 1016.9 373.257 1014.47 371.166 1012.56C369.083 1010.62 366.456 1009.34 363.283 1008.73L358.591 1007.84L351.31 1044.48L355.937 1045.36Z"
                fill="white"
              />
              <path
                d="M420.805 1008.84L419.343 1056.45L413.887 1056.28L394.202 1018.83L393.072 1055.64L387.549 1055.47L389.01 1007.87L394.467 1008.03L414.077 1045.68L415.214 1008.67L420.805 1008.84Z"
                fill="white"
              />
              <path
                d="M426.542 1008.03L448.385 1005.42L449.042 1010.6L432.961 1012.53L434.974 1028.41L450.586 1026.54L451.217 1031.53L435.606 1033.39L437.627 1049.34L454.109 1047.37L454.766 1052.56L432.521 1055.22L426.542 1008.03Z"
                fill="white"
              />
              <path
                d="M476.793 1028.03L481.752 1046.24L476.063 1047.71L471.069 1029.37L450.829 1005.16L456.975 1003.57L472.766 1023.26L476.461 998.528L482.15 997.057L476.793 1028.03Z"
                fill="white"
              />
              <g id="kidney__icon" class="venn-icon">
                <path
                  d="M316.972 798.165C315.593 806.689 320.627 810.796 326.22 817.257C331.816 823.729 335.071 831.834 335.989 841.568C337.334 855.945 332.287 866.038 320.84 871.846C304.3 880.227 283.934 873.976 270.703 860.795C261.567 851.699 255.314 840.559 251.947 827.375C244.976 800.089 249.247 774.867 264.768 751.706C271.895 741.074 281.048 733.665 292.23 729.473C307.071 723.906 326.497 725.142 334.465 741.979C339.691 753.034 339.061 764.248 332.581 775.623C332.056 776.535 331.436 777.373 330.728 778.115C324.777 784.334 318.202 790.639 316.972 798.165Z"
                  fill="white"
                />
                <path
                  d="M411.738 817.635C419.706 808.562 425.197 803.134 418.886 791.017C417.551 788.476 414.039 784.627 408.344 779.473C407.873 779.036 407.44 778.568 407.047 778.063C402.294 771.957 400.008 764.747 400.194 756.43C400.621 738.286 412.656 726.723 429.888 726.5C451.808 726.191 470.582 741.758 480.236 761.62C489.419 780.531 492.031 800.418 488.074 821.278C483.613 844.868 467.316 867.79 444.627 874.095C431.423 877.773 420.302 875.543 411.261 867.41C403.243 860.179 401.769 849.852 402.62 839.198C403.287 830.973 406.325 823.784 411.738 817.635Z"
                  fill="white"
                />
                <path
                  d="M329.81 796.635C330.508 794.395 332.517 792.869 334.766 792.869C335.44 792.869 336.104 793.004 336.727 793.27C353.502 800.384 360.649 817.24 360.748 835.16C360.924 868.367 361.008 891.431 361.008 904.353C361.012 906.448 359.433 908.205 357.435 908.322L354.125 908.528C354.057 908.532 353.993 908.535 353.925 908.535C352.032 908.535 350.474 906.902 350.467 904.918C350.379 881.885 350.352 860.074 350.385 839.488C350.385 825.28 346.402 810.349 333.055 804.3C330.271 803.036 328.841 799.724 329.776 796.706L329.81 796.635Z"
                  fill="white"
                />
                <path
                  d="M408.572 796.723L408.605 796.791C409.557 799.805 408.141 803.124 405.36 804.402C392.031 810.504 388.111 825.45 388.176 839.678C388.288 860.261 388.345 882.073 388.359 905.109C388.359 905.141 388.359 905.169 388.355 905.201C388.311 907.189 386.702 908.786 384.799 908.737C384.771 908.737 384.744 908.737 384.717 908.733L381.404 908.545C379.409 908.435 377.82 906.688 377.814 904.594C377.76 891.672 377.749 868.6 377.783 835.383C377.814 817.462 384.897 800.572 401.637 793.372C402.268 793.102 402.938 792.964 403.619 792.964C405.865 792.964 407.874 794.487 408.572 796.723Z"
                  fill="white"
                />
              </g>
            </g>
            <g id="metabolic" :class="metabolicClass">
              <circle
                cx="896.23"
                cy="797.23"
                r="320.23"
                fill="#0171A4"
                fill-opacity="0.75"
                stroke="white"
                stroke-width="16"
              />
              <path
                d="M812.242 991.478L789.404 1033.43L784.479 1030.81L802.91 996.953L779.623 1015.27L775.707 1013.19L778.486 984.192L760.152 1017.87L755.286 1015.28L778.124 973.332L784.236 976.583L781.042 1008.03L806.308 988.322L812.242 991.478Z"
                fill="white"
              />
              <path
                d="M818.792 993.312L839.64 1000.13L838 1005.1L822.652 1000.09L817.627 1015.34L832.528 1020.21L830.951 1025L816.05 1020.13L811.005 1035.44L826.737 1040.59L825.097 1045.56L803.865 1038.63L818.792 993.312Z"
                fill="white"
              />
              <path
                d="M870.192 1011.21L860.045 1009.42L852.849 1051.31L847.146 1050.3L854.341 1008.42L844.061 1006.61L844.937 1001.52L871.067 1006.11L870.192 1011.21Z"
                fill="white"
              />
              <path
                d="M894.235 1041.33L878.745 1040.8L874.645 1054.01L868.718 1053.81L884.371 1006.69L890.567 1006.91L903.874 1055.02L897.746 1054.81L894.235 1041.33ZM893.006 1036.52L887.161 1013.84L880.209 1036.08L893.006 1036.52Z"
                fill="white"
              />
              <path
                d="M925.371 1027.67C928 1028.06 930.178 1029.2 931.903 1031.08C933.622 1032.92 934.665 1035.33 935.029 1038.3C935.524 1042.34 934.732 1045.66 932.651 1048.26C930.571 1050.87 927.452 1052.39 923.295 1052.84L910.691 1054.19L904.897 1006.95L915.49 1005.81C919.557 1005.37 922.911 1006.14 925.552 1008.1C928.187 1010.02 929.728 1012.8 930.174 1016.43C930.446 1018.65 930.205 1020.75 929.45 1022.72C928.69 1024.64 927.33 1026.29 925.371 1027.67ZM913.25 1027.42L918.278 1026.88C920.468 1026.65 922.155 1025.63 923.339 1023.84C924.563 1022 925.03 1019.91 924.742 1017.56C924.459 1015.25 923.496 1013.49 921.852 1012.27C920.203 1011.01 918.083 1010.52 915.49 1010.8L911.267 1011.25L913.25 1027.42ZM921.82 1048.01C924.546 1047.72 926.535 1046.76 927.786 1045.14C929.076 1043.48 929.555 1041.29 929.223 1038.58C928.918 1036.1 927.986 1034.22 926.426 1032.95C924.911 1031.68 922.969 1031.17 920.6 1031.42L913.829 1032.15L915.853 1048.65L921.82 1048.01Z"
                fill="white"
              />
              <path
                d="M965.671 1045.12C961.851 1046.16 958.212 1046.12 954.754 1045.02C951.296 1043.92 948.251 1041.83 945.621 1038.75C942.978 1035.62 940.956 1031.65 939.557 1026.85C938.158 1022.05 937.727 1017.67 938.266 1013.73C938.835 1009.74 940.299 1006.4 942.658 1003.73C945.06 1001.04 948.193 999.178 952.056 998.133C955.919 997.088 959.58 997.116 963.038 998.217C966.497 999.318 969.519 1001.42 972.106 1004.51C974.737 1007.59 976.752 1011.54 978.151 1016.34C979.563 1021.19 979.984 1025.61 979.415 1029.61C978.833 1033.56 977.363 1036.87 975.004 1039.55C972.646 1042.22 969.535 1044.08 965.671 1045.12ZM964.2 1039.83C968.324 1038.72 971.111 1036.23 972.561 1032.36C974.055 1028.49 973.971 1023.7 972.31 1017.99C970.648 1012.29 968.133 1008.15 964.765 1005.59C961.441 1003.02 957.717 1002.29 953.593 1003.41C949.425 1004.54 946.616 1007.03 945.166 1010.89C943.715 1014.76 943.821 1019.54 945.483 1025.25C947.144 1030.95 949.637 1035.09 952.962 1037.66C956.286 1040.24 960.032 1040.96 964.2 1039.83Z"
                fill="white"
              />
              <path
                d="M1010.63 1021.46L1012.86 1026.19L992.845 1035.12L972.518 992.098L977.815 989.734L995.909 1028.03L1010.63 1021.46Z"
                fill="white"
              />
              <path
                d="M996.102 980.861L1001.16 978.029L1025.3 1019.04L1020.24 1021.88L996.102 980.861Z"
                fill="white"
              />
              <path
                d="M1053.55 1000.94C1050.28 1003.33 1046.84 1004.64 1043.21 1004.86C1039.62 1005.05 1036.05 1004.18 1032.47 1002.25C1028.91 1000.26 1025.6 997.265 1022.53 993.255C1019.45 989.244 1017.48 985.293 1016.59 981.4C1015.7 977.506 1015.89 973.907 1017.15 970.601C1018.38 967.259 1020.6 964.42 1023.79 962.082C1028.25 958.814 1033.26 957.604 1038.84 958.451L1038.62 963.93C1036.43 963.591 1034.41 963.607 1032.54 963.978C1030.71 964.322 1028.94 965.119 1027.24 966.367C1023.76 968.918 1022.02 972.268 1022.03 976.417C1022.01 980.531 1023.79 984.93 1027.38 989.615C1031.02 994.371 1034.87 997.366 1038.93 998.603C1043 999.777 1046.81 999.062 1050.37 996.458C1052.22 995.103 1053.61 993.557 1054.54 991.82C1055.51 990.057 1056.2 988.142 1056.6 986.077L1061.7 987.744C1060.72 993.276 1058.01 997.675 1053.55 1000.94Z"
                fill="white"
              />
              <mask
                id="mask0_30_416"
                style="mask-type: luminance"
                maskUnits="userSpaceOnUse"
                x="690"
                y="576"
                width="411"
                height="411"
              >
                <path
                  d="M895.608 986.351C1008.79 986.351 1100.53 894.581 1100.53 781.377C1100.53 668.173 1008.79 576.403 895.608 576.403C782.43 576.403 690.682 668.173 690.682 781.377C690.682 894.581 782.43 986.351 895.608 986.351Z"
                  fill="white"
                />
              </mask>
              <g mask="url(#mask0_30_416)">
                <path
                  d="M1041.55 1031C1040.27 1026.92 1038.36 1023.01 1036.62 1019.06C1035 1015.41 1033.72 1011.73 1034.08 1007.67C1034.52 1002.96 1035.15 998.25 1035.21 993.53C1035.36 979.578 1035.55 965.612 1035.17 951.667C1034.84 939.572 1033.91 927.485 1032.92 915.412C1032.51 910.529 1031.59 905.617 1030.21 900.905C1029.15 897.275 1027.92 893.694 1027.47 889.957C1026.51 881.913 1025.55 873.869 1024.92 865.804C1024.15 856.009 1023.71 846.193 1023.15 836.383C1022.71 828.817 1022.49 821.242 1021.87 813.69C1021.14 804.607 1019.41 795.666 1016.55 786.953C1013.65 778.112 1009.67 769.797 1003 762.893C998.615 758.351 993.476 754.82 987.027 753.51C984.199 752.934 981.251 751.927 978.379 751.55C963.438 749.592 949.823 743.275 937.164 735.644C933.79 733.608 931.03 729.974 929.982 726.123C929.294 723.582 929.346 721.04 931.172 718.926C933.364 716.399 935.204 713.694 936.618 710.719C939.012 705.7 940.651 700.468 941.331 694.859C944.197 695.599 945.454 693.72 946.725 691.869C946.748 691.833 946.755 691.798 946.778 691.762C949.486 687.363 951.154 682.572 952.419 677.668C952.823 676.094 952.613 674.308 952.351 672.663C952.052 670.82 951.184 670.385 949.247 670.613C947.159 670.855 946.015 669.894 946.03 667.908C946.03 667.545 946.082 667.189 946.074 666.826C945.97 662.021 946.157 657.188 945.693 652.418C944.833 643.62 940.486 636.502 932.421 632.074C916.77 623.482 900.641 623.347 884.668 631.22C875.698 635.64 870.761 643.1 869.878 652.682C869.422 657.658 869.616 662.69 869.571 667.695C869.556 669.901 868.456 670.912 866.197 670.599C864.551 670.371 863.601 670.784 863.339 672.336C863.04 674.087 862.756 676.002 863.175 677.682C864.394 682.551 866.077 687.306 868.771 691.662C869.983 693.627 871.277 695.606 874.12 694.901C874.666 697.364 875.077 699.728 875.728 702.034C877.419 707.999 879.776 713.687 884.062 718.449C885.648 720.207 886.075 722.208 885.918 724.365C885.663 727.853 883.808 731.65 880.995 733.729C878.549 735.537 875.863 737.075 873.177 738.57C863.242 744.101 852.626 748.959 841.284 750.874C837.604 751.493 833.841 752.649 830.137 753.19C823.636 754.144 818.369 757.369 813.791 761.69C808.689 766.509 805.075 772.268 802.292 778.518C796.053 792.52 793.853 807.312 793.008 822.346C792.507 831.237 792.432 840.149 791.833 849.026C791.018 861.02 790.023 873.015 788.818 884.981C788.362 889.544 787.562 894.171 786.095 898.513C784.464 903.332 783.357 908.194 782.908 913.17C781.995 923.236 781.173 933.308 780.679 943.395C779.938 958.458 779.736 973.542 780.245 988.626C780.447 994.591 780.873 1000.56 781.367 1006.51C781.577 1009.01 781.756 1011.5 780.911 1013.89C779.931 1016.65 778.853 1019.41 777.492 1022.01C772.614 1031.29 771.709 1040.96 773.886 1051.03C775.449 1058.27 777.986 1065.23 780.679 1072.13C782.699 1077.31 784.846 1082.46 788.16 1087.06C788.908 1088.1 789.843 1089.09 790.891 1089.86C792.35 1090.93 794.01 1090.44 794.676 1088.8C795.02 1087.96 795.185 1087.02 795.215 1086.11C795.365 1082.02 794.212 1078.1 793.307 1074.15C791.863 1067.83 790.322 1061.5 789.103 1055.13C788.736 1053.2 789.058 1051.05 789.492 1049.08C789.956 1046.95 791.908 1046.21 794.003 1046.05C795.888 1045.92 797.197 1046.96 797.796 1048.52C798.469 1050.27 799 1052.11 799.24 1053.95C799.584 1056.57 799.584 1059.23 799.771 1061.87C799.906 1063.76 801.656 1065.63 803.504 1065.93C805.008 1066.17 806.497 1065.3 807.282 1063.33C807.918 1061.73 808.359 1060.04 808.606 1058.34C809.033 1055.42 809.01 1052.42 809.571 1049.52C811.06 1041.79 811.262 1034.12 808.823 1026.55C807.881 1023.61 806.392 1020.84 805.389 1017.92C802.502 1009.5 802.532 1001.03 806.018 992.84C809.788 983.992 813.118 975.037 815.624 965.797C819.462 951.624 821.826 937.245 822.297 922.602C822.641 911.981 822.813 901.354 823.359 890.747C823.584 886.334 824.227 881.87 825.327 877.578C826.412 873.321 827.272 869.057 827.863 864.729C828.806 857.739 829.644 850.727 830.691 843.751C831.013 841.601 831.776 839.48 832.576 837.43C833.063 836.191 834.005 836.227 834.604 837.43C835.247 838.725 835.838 840.078 836.19 841.466C838.015 848.62 839.449 870.374 839.86 874.133C840.292 878.13 841.195 898.473 841.002 915.099C840.782 934.12 837.82 951.425 837.82 951.425C837.82 951.425 836.421 964.202 834.498 970.666C831.985 979.115 832.202 987.729 831.701 996.52C831.102 1007.05 830.721 1017.59 830.497 1028.13C830.13 1045.66 829.965 1063.18 831.432 1080.68C831.768 1084.67 832.404 1088.64 832.943 1092.61C832.973 1092.85 833.257 1093.21 833.496 1093.32C833.541 1093.35 833.586 1093.36 833.624 1093.37C834.783 1093.44 835.95 1093.4 837.185 1093.4C837.185 1093.37 837.177 1093.35 837.17 1093.32H898.703C898.972 1090.5 899.189 1087.74 899.496 1085C900.386 1077.19 901.209 1069.38 902.264 1061.59C902.908 1056.83 903.828 1052.1 904.8 1047.39C905.391 1044.5 905.721 1044.41 908.616 1044.48C909.416 1044.49 909.895 1044.77 910.12 1045.47C910.449 1046.51 910.853 1047.52 911.077 1048.58C913.703 1060.85 914.78 1073.31 916.127 1085.74C916.404 1088.26 916.636 1090.79 916.883 1093.34V1093.37H920.967V1093.34H978.588V1093.37H982.448C982.448 1093.37 982.448 1093.35 982.456 1093.34C982.531 1093.02 982.635 1092.73 982.658 1092.43C983.406 1084.89 984.566 1077.36 984.79 1069.81C985.194 1056.19 985.172 1042.54 985.082 1028.91C985.029 1020.53 983.72 994.078 983.047 989.281C981.596 979.016 977.77 952.101 976.873 948.456C975.748 943.91 973.467 927.5 973.622 911.063C973.795 892.73 974.94 872.389 974.94 872.389C974.94 872.389 976.665 852.322 979.142 842.313C979.538 840.726 980.204 839.195 980.862 837.679C981.057 837.223 981.64 836.604 982.014 836.625C982.433 836.647 982.957 837.238 983.197 837.7C983.623 838.519 984.019 839.395 984.169 840.284C985.059 845.58 985.912 850.884 986.713 856.194C987.595 862.06 988.321 867.954 989.294 873.805C989.96 877.791 991.374 881.699 991.673 885.693C992.421 895.524 992.989 905.383 993.139 915.235C993.311 926.809 994.172 938.291 996.304 949.688C998.735 962.686 1002.21 975.428 1007.43 987.672C1009.74 993.082 1011.93 998.456 1012.13 1004.39C1012.31 1009.77 1011.7 1015.04 1009.32 1019.99C1005.41 1028.15 1004.05 1036.66 1005.39 1045.55C1005.96 1049.35 1006.71 1053.12 1006.85 1056.99C1006.93 1059.26 1007.61 1061.6 1008.54 1063.7C1009.84 1066.6 1012.85 1066.75 1014.78 1064.17C1015.31 1063.45 1015.63 1062.53 1015.81 1061.65C1016.29 1059.26 1016.54 1056.81 1017.08 1054.44C1017.6 1052.17 1018.37 1049.94 1020.11 1048.19C1021.9 1046.38 1024.86 1046.48 1026.36 1048.52C1027.01 1049.4 1027.49 1050.53 1027.61 1051.6C1027.8 1053.18 1027.84 1054.83 1027.52 1056.38C1026.63 1060.61 1025.56 1064.81 1024.49 1069.01C1023.27 1073.8 1021.86 1078.53 1020.78 1083.34C1020.41 1085.01 1020.54 1086.87 1020.9 1088.56C1021.31 1090.46 1023.17 1090.94 1024.84 1089.79C1025.42 1089.39 1025.98 1088.92 1026.38 1088.37C1027.55 1086.75 1028.79 1085.16 1029.71 1083.42C1035.01 1073.36 1038.88 1062.78 1041.51 1051.82C1043.17 1044.91 1043.7 1037.88 1041.54 1030.99L1041.55 1031Z"
                  fill="#4E95CC"
                />
                <path
                  fill-rule="evenodd"
                  clip-rule="evenodd"
                  d="M1041.55 1031L1041.54 1030.99C1043.7 1037.88 1043.17 1044.91 1041.51 1051.82C1038.88 1062.78 1035.01 1073.36 1029.71 1083.42C1028.79 1085.16 1027.55 1086.75 1026.38 1088.37C1025.98 1088.92 1025.42 1089.39 1024.84 1089.79C1023.17 1090.94 1021.31 1090.46 1020.9 1088.56C1020.54 1086.87 1020.41 1085.01 1020.78 1083.34C1021.86 1078.53 1023.27 1073.8 1024.49 1069.01C1025.56 1064.81 1026.63 1060.61 1027.52 1056.38C1027.84 1054.83 1027.8 1053.18 1027.61 1051.6C1027.49 1050.53 1027.01 1049.4 1026.36 1048.52C1024.86 1046.48 1021.9 1046.38 1020.11 1048.19C1018.37 1049.94 1017.6 1052.17 1017.08 1054.44C1016.54 1056.81 1016.29 1059.26 1015.81 1061.65C1015.63 1062.53 1015.31 1063.45 1014.78 1064.17C1012.85 1066.75 1009.84 1066.6 1008.54 1063.7C1007.61 1061.6 1006.93 1059.26 1006.85 1056.99C1006.71 1053.12 1005.96 1049.35 1005.39 1045.55C1004.05 1036.66 1005.41 1028.15 1009.32 1019.99C1011.7 1015.04 1012.31 1009.77 1012.13 1004.39C1011.93 998.456 1009.74 993.082 1007.43 987.672C1002.21 975.428 998.735 962.686 996.304 949.688C994.172 938.291 993.311 926.809 993.139 915.235C992.989 905.383 992.421 895.524 991.673 885.693C991.374 881.699 989.96 877.791 989.294 873.805C988.321 867.954 987.595 862.06 986.713 856.194C985.912 850.884 985.059 845.58 984.169 840.284C984.019 839.395 983.623 838.519 983.197 837.7C982.957 837.238 982.433 836.647 982.014 836.625C981.64 836.604 981.057 837.223 980.862 837.679C980.204 839.195 979.538 840.726 979.142 842.313C976.665 852.322 974.94 872.389 974.94 872.389C974.94 872.389 973.795 892.73 973.622 911.063C973.467 927.5 975.748 943.91 976.873 948.456C977.77 952.101 981.596 979.016 983.047 989.281C983.72 994.078 985.029 1020.53 985.082 1028.91C985.172 1042.54 985.194 1056.19 984.79 1069.81C984.566 1077.36 983.406 1084.89 982.658 1092.43C982.635 1092.73 982.531 1093.02 982.456 1093.34C982.448 1093.35 982.448 1093.37 982.448 1093.37H978.588V1093.34H920.967V1093.37H916.883V1093.34C916.636 1090.79 916.404 1088.26 916.127 1085.74C914.78 1073.31 913.703 1060.85 911.077 1048.58C910.853 1047.52 910.449 1046.51 910.12 1045.47C909.895 1044.77 909.416 1044.49 908.616 1044.48C905.721 1044.41 905.391 1044.5 904.8 1047.39C903.828 1052.1 902.908 1056.83 902.264 1061.59C901.209 1069.38 900.386 1077.19 899.496 1085C899.189 1087.74 898.972 1090.5 898.703 1093.32H837.17C837.177 1093.35 837.185 1093.37 837.185 1093.4C835.95 1093.4 834.783 1093.44 833.624 1093.37C833.586 1093.36 833.541 1093.35 833.496 1093.32C833.257 1093.21 832.973 1092.85 832.943 1092.61C832.404 1088.64 831.768 1084.67 831.432 1080.68C829.965 1063.18 830.13 1045.66 830.497 1028.13C830.721 1017.59 831.102 1007.05 831.701 996.52C832.202 987.729 831.985 979.115 834.498 970.666C836.421 964.202 837.82 951.425 837.82 951.425C837.82 951.425 840.782 934.12 841.002 915.099C841.195 898.473 840.292 878.13 839.86 874.133C839.449 870.374 838.015 848.62 836.19 841.466C835.838 840.078 835.247 838.725 834.604 837.43C834.005 836.227 833.063 836.191 832.576 837.43C831.776 839.48 831.013 841.601 830.691 843.751C829.644 850.727 828.806 857.739 827.863 864.729C827.272 869.057 826.412 873.321 825.327 877.578C824.227 881.87 823.584 886.334 823.359 890.747C822.813 901.354 822.641 911.981 822.297 922.602C821.826 937.245 819.462 951.624 815.624 965.797C813.118 975.037 809.788 983.992 806.018 992.84C802.532 1001.03 802.502 1009.5 805.389 1017.92C806.392 1020.84 807.881 1023.61 808.823 1026.55C811.262 1034.12 811.06 1041.79 809.571 1049.52C809.01 1052.42 809.033 1055.42 808.606 1058.34C808.359 1060.04 807.918 1061.73 807.282 1063.33C806.497 1065.3 805.008 1066.17 803.504 1065.93C801.656 1065.63 799.906 1063.76 799.771 1061.87C799.584 1059.23 799.584 1056.57 799.24 1053.95C799 1052.11 798.469 1050.27 797.796 1048.52C797.197 1046.96 795.888 1045.92 794.003 1046.05C791.908 1046.21 789.956 1046.95 789.492 1049.08C789.058 1051.05 788.736 1053.2 789.103 1055.13C790.322 1061.5 791.863 1067.83 793.307 1074.15C794.212 1078.1 795.365 1082.02 795.215 1086.11C795.185 1087.02 795.02 1087.96 794.676 1088.8C794.01 1090.44 792.35 1090.93 790.891 1089.86C789.843 1089.09 788.908 1088.1 788.16 1087.06C784.846 1082.46 782.699 1077.31 780.679 1072.13C777.986 1065.23 775.449 1058.27 773.886 1051.03C771.709 1040.96 772.614 1031.29 777.492 1022.01C778.853 1019.41 779.931 1016.65 780.911 1013.89C781.756 1011.5 781.577 1009.01 781.367 1006.51C780.873 1000.56 780.447 994.591 780.245 988.626C779.736 973.542 779.938 958.458 780.679 943.395C781.173 933.308 781.995 923.236 782.908 913.17C783.357 908.194 784.464 903.332 786.095 898.513C787.562 894.171 788.362 889.544 788.818 884.981C790.023 873.015 791.018 861.02 791.833 849.026C792.432 840.149 792.507 831.237 793.008 822.346C793.853 807.312 796.053 792.52 802.292 778.518C805.075 772.268 808.689 766.509 813.791 761.69C818.369 757.369 823.636 754.144 830.137 753.19C833.841 752.649 837.604 751.493 841.284 750.874C852.626 748.959 863.242 744.101 873.177 738.57C875.863 737.075 878.549 735.537 880.995 733.729C883.808 731.65 885.663 727.853 885.918 724.365C886.075 722.208 885.648 720.207 884.062 718.449C879.776 713.687 877.419 707.999 875.728 702.034C875.077 699.728 874.666 697.364 874.12 694.901C871.277 695.606 869.983 693.627 868.771 691.662C866.077 687.306 864.394 682.551 863.175 677.682C862.756 676.002 863.04 674.087 863.339 672.336C863.601 670.784 864.551 670.371 866.197 670.599C868.456 670.912 869.556 669.901 869.571 667.695C869.616 662.69 869.422 657.658 869.878 652.682C870.761 643.1 875.698 635.64 884.668 631.22C900.641 623.347 916.77 623.482 932.421 632.074C940.486 636.502 944.833 643.62 945.693 652.418C946.157 657.188 945.97 662.021 946.074 666.826C946.082 667.189 946.03 667.545 946.03 667.908C946.015 669.894 947.159 670.855 949.247 670.613C951.184 670.385 952.052 670.82 952.351 672.663C952.613 674.308 952.823 676.094 952.419 677.668C951.154 682.572 949.486 687.363 946.778 691.762C946.755 691.798 946.748 691.833 946.725 691.869C945.454 693.72 944.197 695.599 941.331 694.859C940.651 700.468 939.012 705.7 936.618 710.719C935.204 713.694 933.364 716.399 931.172 718.926C929.346 721.04 929.294 723.582 929.982 726.123C931.03 729.974 933.79 733.608 937.164 735.644C949.823 743.275 963.438 749.592 978.379 751.55C981.251 751.927 984.199 752.934 987.027 753.51C993.476 754.82 998.615 758.351 1003 762.893C1009.67 769.797 1013.65 778.112 1016.55 786.953C1019.41 795.666 1021.14 804.607 1021.87 813.69C1022.49 821.242 1022.71 828.817 1023.15 836.383C1023.71 846.193 1024.15 856.009 1024.92 865.804C1025.55 873.869 1026.51 881.913 1027.47 889.957C1027.92 893.694 1029.15 897.275 1030.21 900.905C1031.59 905.617 1032.51 910.529 1032.92 915.412C1033.91 927.485 1034.84 939.572 1035.17 951.667C1035.55 965.612 1035.36 979.578 1035.21 993.53C1035.15 998.25 1034.52 1002.96 1034.08 1007.67C1033.72 1011.73 1035 1015.41 1036.62 1019.06C1038.36 1023.01 1040.27 1026.92 1041.55 1031ZM943.315 689.78C943.214 689.943 943.134 690.101 943.064 690.265L943.315 689.78ZM1039.82 1034.61C1038.84 1034.14 1038.07 1033.28 1037.73 1032.2C1036.5 1028.26 1034.64 1024.49 1032.96 1020.69C1031.06 1016.4 1029.67 1012.06 1030.1 1007.31L1030.1 1007.31C1030.53 1002.7 1031.16 998.098 1031.21 993.486C1031.36 979.585 1031.55 965.67 1031.17 951.776C1030.84 939.755 1029.92 927.742 1028.93 915.742C1028.55 911.126 1027.67 906.482 1026.37 902.027L1026.37 902.021C1025.25 898.182 1023.97 894.387 1023.5 890.435L1023.5 890.43C1022.53 882.332 1021.56 874.235 1020.93 866.116C1020.16 856.293 1019.72 846.449 1019.15 836.613C1018.72 829.078 1018.5 821.535 1017.89 814.014V814.012C1017.18 805.243 1015.51 796.611 1012.75 788.2L1012.75 788.198C1010.04 779.931 1006.36 772.129 1000.12 765.672L1000.12 765.671C996.299 761.711 991.854 758.572 986.231 757.431L986.228 757.43C983.49 756.872 980.639 755.881 977.859 755.516C962.366 753.486 948.226 746.983 935.099 739.069L935.098 739.069C930.882 736.524 927.431 731.985 926.123 727.173L926.121 727.169C925.08 723.321 925.381 719.513 928.144 716.312L928.15 716.305C930.102 714.055 931.746 711.651 933.005 709.002L933.008 708.997C935.215 704.37 936.733 699.548 937.36 694.377C937.499 693.232 938.125 692.203 939.077 691.554C940.03 690.904 941.216 690.697 942.332 690.986L942.37 690.995C942.485 690.872 942.662 690.679 942.763 690.546C942.959 690.287 943.146 690.015 943.333 689.743L943.372 689.665C945.867 685.613 947.38 681.19 948.545 676.672C948.709 676.033 948.688 675.342 948.606 674.65C948.439 674.649 948.275 674.644 948.117 674.634L946.449 674.333L945.327 673.868L944.276 673.158L943.2 671.976L942.489 670.614L942.127 669.226C942.061 668.808 942.026 668.359 942.029 667.908C942.029 667.573 942.082 667.244 942.076 666.913C941.973 662.209 942.166 657.476 941.712 652.807C940.983 645.361 937.321 639.327 930.496 635.58C916.056 627.653 901.173 627.544 886.437 634.807C878.812 638.565 874.612 644.904 873.861 653.048C873.415 657.915 873.615 662.836 873.571 667.722C873.562 669.038 873.305 670.13 872.903 671.011L872.262 672.115L871.36 673.102L870.257 673.867L869.065 674.359C868.464 674.539 867.779 674.649 867.009 674.654C866.918 675.358 866.893 676.06 867.056 676.713C868.176 681.184 869.7 685.559 872.173 689.559L872.175 689.563C872.377 689.889 872.579 690.218 872.796 690.528C872.897 690.672 873.075 690.877 873.192 691.01C874.228 690.763 875.32 690.94 876.227 691.502C877.143 692.069 877.792 692.983 878.025 694.036C878.554 696.421 878.947 698.712 879.577 700.946C881.102 706.324 883.171 711.48 887.032 715.77C889.422 718.419 890.144 721.406 889.907 724.655C889.572 729.245 887.074 734.211 883.373 736.946C880.789 738.855 877.958 740.486 875.123 742.065C864.794 747.815 853.742 752.827 841.95 754.817L841.948 754.818C838.24 755.442 834.447 756.603 830.718 757.148C825.066 757.977 820.518 760.842 816.537 764.598C811.828 769.046 808.515 774.377 805.946 780.146C799.908 793.696 797.82 808.021 797.001 822.571C796.499 831.477 796.424 840.404 795.825 849.295L795.824 849.298C795.006 861.335 794.007 873.373 792.798 885.38C792.312 890.24 791.447 895.168 789.885 899.793L789.884 899.796C788.356 904.312 787.312 908.867 786.892 913.53V913.532C785.984 923.542 785.165 933.56 784.674 943.592C783.939 958.544 783.738 973.518 784.243 988.491C784.443 994.391 784.865 1000.29 785.353 1006.17C785.61 1009.25 785.718 1012.3 784.681 1015.23C783.638 1018.16 782.486 1021.09 781.037 1023.86L781.033 1023.87C776.61 1032.29 775.822 1041.06 777.796 1050.19C779.314 1057.22 781.79 1063.97 784.406 1070.68C786.263 1075.45 788.206 1080.19 791.207 1084.44C791.055 1081.25 790.122 1078.17 789.408 1075.05L789.407 1075.04C787.953 1068.67 786.403 1062.3 785.174 1055.89L785.173 1055.88C784.71 1053.43 785.036 1050.72 785.584 1048.23C786.454 1044.23 789.775 1042.36 793.704 1042.06L793.717 1042.06C794.656 1041.99 795.523 1042.08 796.315 1042.29L797.539 1042.73L798.652 1043.36L800.416 1045.06C800.868 1045.66 801.244 1046.34 801.53 1047.09C802.317 1049.13 802.927 1051.28 803.206 1053.43C803.551 1056.06 803.568 1058.73 803.747 1061.37C804.171 1060.21 804.471 1058.99 804.648 1057.77C805.083 1054.78 805.071 1051.72 805.644 1048.76C807.004 1041.7 807.244 1034.69 805.016 1027.78L805.015 1027.77C804.08 1024.86 802.6 1022.11 801.606 1019.22C798.388 1009.84 798.453 1000.4 802.337 991.274L802.338 991.272C806.036 982.594 809.305 973.813 811.763 964.751C815.52 950.879 817.838 936.805 818.299 922.473C818.644 911.828 818.818 901.175 819.364 890.543C819.602 885.865 820.287 881.135 821.451 876.591C822.498 872.483 823.329 868.367 823.9 864.191C824.844 857.182 825.685 850.153 826.735 843.159C827.101 840.719 827.942 838.303 828.851 835.976L828.853 835.968L829.751 834.391L830.815 833.384L832.086 832.747L833.596 832.515L835.052 832.764L836.226 833.347L837.234 834.229L838.185 835.648L838.186 835.651C838.956 837.199 839.646 838.822 840.067 840.482C841.923 847.762 843.418 869.876 843.836 873.698L843.837 873.703C844.275 877.747 845.197 898.325 845.003 915.146C844.789 933.584 842.041 950.438 841.783 951.974C841.636 953.273 840.218 965.467 838.332 971.807C835.908 979.956 836.178 988.269 835.694 996.747C835.099 1007.23 834.719 1017.72 834.496 1028.22C834.132 1045.6 833.963 1062.99 835.418 1080.35C835.672 1083.36 836.103 1086.37 836.529 1089.38C836.74 1089.34 836.954 1089.32 837.17 1089.32H895.052C895.197 1087.72 895.344 1086.14 895.521 1084.55L895.522 1084.54C896.415 1076.71 897.242 1068.87 898.301 1061.05C898.956 1056.2 899.892 1051.38 900.882 1046.59C901.145 1045.3 901.42 1044.4 901.726 1043.75L902.409 1042.64L903.5 1041.58C904.487 1040.87 905.947 1040.42 908.687 1040.48L910.417 1040.74L911.747 1041.35L913.164 1042.71L913.931 1044.26C914.299 1045.42 914.738 1046.56 914.989 1047.74C917.643 1060.15 918.742 1072.75 920.104 1085.31C920.251 1086.66 920.387 1088.01 920.519 1089.36C920.666 1089.35 920.815 1089.34 920.967 1089.34H978.588C978.713 1089.34 978.836 1089.34 978.959 1089.36C979.68 1082.8 980.597 1076.26 980.792 1069.69C981.195 1056.12 981.171 1042.52 981.082 1028.93C981.03 1020.67 979.75 994.573 979.086 989.837C977.648 979.671 973.878 953.022 972.99 949.417C971.835 944.749 969.463 927.903 969.622 911.025C969.795 892.604 970.947 872.164 970.947 872.164L970.955 872.046C970.955 872.046 972.732 851.568 975.259 841.353L975.261 841.344C975.71 839.545 976.448 837.804 977.184 836.109L978.112 834.612L979.453 833.406L980.755 832.804L982.231 832.633L983.449 832.867L984.64 833.46L985.724 834.4L986.749 835.862C987.367 837.049 987.897 838.332 988.114 839.622C989.008 844.94 989.865 850.266 990.668 855.598C991.548 861.443 992.271 867.317 993.239 873.147C993.925 877.253 995.354 881.282 995.661 885.39C996.416 895.301 996.988 905.242 997.139 915.175C997.308 926.522 998.146 937.78 1000.24 948.952C1002.61 961.665 1006 974.129 1011.11 986.1C1013.61 991.968 1015.91 997.819 1016.13 1004.25V1004.25C1016.33 1010.29 1015.59 1016.17 1012.93 1021.72C1009.37 1029.14 1008.13 1036.87 1009.35 1044.96L1009.35 1044.96C1009.94 1048.91 1010.7 1052.82 1010.85 1056.85C1010.9 1058.29 1011.28 1059.78 1011.82 1061.17C1011.85 1061.07 1011.87 1060.97 1011.88 1060.87C1012.37 1058.44 1012.63 1055.96 1013.18 1053.55V1053.55C1013.86 1050.56 1014.98 1047.67 1017.27 1045.36L1017.28 1045.36C1020.81 1041.82 1026.62 1042.13 1029.58 1046.15C1030.63 1047.57 1031.38 1049.41 1031.58 1051.12L1031.59 1051.13C1031.82 1053.13 1031.85 1055.24 1031.43 1057.2C1030.54 1061.49 1029.45 1065.75 1028.37 1070C1027.2 1074.6 1025.84 1079.14 1024.79 1083.76C1025.29 1083.04 1025.77 1082.31 1026.17 1081.55C1031.32 1071.78 1035.07 1061.52 1037.62 1050.88C1039.11 1044.68 1039.66 1038.37 1037.72 1032.19C1038.06 1033.28 1038.84 1034.14 1039.82 1034.61ZM1039.99 1034.69C1040.73 1035 1041.27 1035.01 1041.46 1035C1040.95 1034.99 1040.45 1034.88 1039.99 1034.69ZM1039.82 1034.61L1039.83 1034.61C1039.88 1034.64 1039.94 1034.66 1039.99 1034.69C1040.47 1034.89 1040.98 1034.99 1041.52 1035L1039.82 1034.61ZM978.542 1092.6C978.487 1092.76 978.455 1092.99 978.449 1093.3L978.542 1092.6Z"
                  fill="#9EBDE1"
                />
              </g>
              <g id="metabolic__icon" class="venn-icon">
                <path
                  d="M853.636 933.553L866.84 933.484L866.771 920.28"
                  stroke="white"
                  stroke-width="7.26083"
                  stroke-miterlimit="10"
                  stroke-linecap="round"
                />
                <path
                  d="M864.848 931.262C819.727 894.704 843.811 818.874 904.331 815.372"
                  stroke="white"
                  stroke-width="7.26083"
                  stroke-miterlimit="1.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
                <path
                  d="M958.997 826.326L945.794 826.296L945.763 839.499"
                  stroke="white"
                  stroke-width="7.26085"
                  stroke-miterlimit="10"
                  stroke-linecap="round"
                />
                <path
                  d="M946.764 828.242C998.354 869.154 968.83 946.18 907.898 947.197"
                  stroke="white"
                  stroke-width="7.26085"
                  stroke-miterlimit="1.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
                <path
                  fill-rule="evenodd"
                  clip-rule="evenodd"
                  d="M932.32 815.734C932.885 813.926 932.103 811.97 930.449 811.048C928.793 810.127 926.719 810.492 925.479 811.923C907.902 832.204 876.536 868.396 862.512 884.577C861.247 886.037 860.953 888.102 861.761 889.856C862.57 891.611 864.33 892.73 866.261 892.717C878.542 892.635 896.843 892.514 896.843 892.514C896.843 892.514 886.283 924.392 879.185 945.824C878.585 947.634 879.347 949.617 881.006 950.559C882.663 951.501 884.756 951.142 886.005 949.701C904.106 928.802 935.981 892 949.09 876.865C950.161 875.63 950.419 873.887 949.755 872.394C949.091 870.9 947.624 869.925 945.989 869.892C934.37 869.659 915.607 869.283 915.607 869.283C915.607 869.283 925.677 837.019 932.32 815.734Z"
                  fill="white"
                />
              </g>
            </g>
            <g id="cardiovascular" :class="cardiovascularClass">
              <circle
                cx="645.23"
                cy="367.23"
                r="320.23"
                fill="#880000"
                fill-opacity="0.75"
                stroke="white"
                stroke-width="16"
              />

              <path
                d="M645.229 287.231C645.229 287.231 645.229 287.231 645.229 287.231C645.229 287.231 645.229 287.231 645.229 287.231Z"
                fill="white"
              />
              <path
                d="M645.228 287.232C645.228 287.232 645.228 287.232 645.228 287.232C645.228 287.232 645.228 287.232 645.228 287.232Z"
                fill="white"
              />
              <g id="cardiovascular__icon" class="venn-icon">
                <path
                  d="M618.399 306.593C618.434 306.483 618.539 306.408 618.655 306.409C618.772 306.41 618.872 306.488 618.908 306.598C631.539 346.794 638.959 370.456 641.167 377.581C642.785 382.797 647.747 384.743 652.325 381.645C653.276 381.011 654.283 379.287 655.353 376.476C659.912 364.529 665.798 349.877 673.011 332.521C673.026 332.488 673.045 332.457 673.073 332.43C673.19 332.311 673.377 332.307 673.493 332.419C673.52 332.447 673.541 332.477 673.553 332.514C676.004 338.367 678.128 343.22 679.924 347.074C681.619 350.683 684.809 352.262 689.095 352.608C693.7 352.97 709.682 354.485 712.99 351.264C716.127 348.213 715.856 342.879 712.571 340.195C711.419 339.249 709.45 338.816 706.67 338.892C704.856 338.938 700.413 338.943 693.344 338.902C692.22 338.891 691.194 338.243 690.701 337.233C687.7 330.98 684.024 323.289 679.675 314.161C677.647 309.899 674.285 308.741 669.59 310.686C668.165 311.284 666.724 313.206 665.263 316.458C660.217 327.766 654.773 340.495 648.932 354.647C648.872 354.782 648.739 354.866 648.595 354.865C648.439 354.863 648.302 354.764 648.255 354.616C640.157 329.207 633.123 306.79 627.153 287.359C626.037 283.735 624.936 281.441 623.849 280.481C620.48 277.508 615.309 278.327 612.922 282.295C612.414 283.127 611.784 284.613 611.03 286.75C604.408 305.463 598.678 321.912 593.836 336.09C593.561 336.89 592.802 337.425 591.959 337.413L548.411 337.001C548.138 336.998 547.9 336.836 547.774 336.596C538.782 320.303 534.334 299.493 539.109 282.508C543.312 268.884 550.38 259.245 559.765 252.509C570.857 244.55 587.172 237.991 607.644 242.486C624.037 246.085 637.526 257.677 645.529 272.339C645.622 272.506 645.796 272.606 645.986 272.607C646.173 272.609 646.348 272.513 646.448 272.349C648.694 268.437 653.85 261.797 657.303 258.145C675.213 239.193 705.974 234.822 730.034 251.19C749.177 264.215 757.202 283.703 754.386 306.922C751.6 329.875 736.117 353.766 720.509 370.199C697.419 394.504 677.91 409.194 647.235 432.697C646.152 433.526 646.079 433.409 644.991 432.589C612.275 406.945 577.142 380.677 556.762 351.47C556.696 351.372 556.657 351.261 556.658 351.145C556.661 350.838 556.915 350.593 557.218 350.593C563.756 350.738 574.175 350.934 596.476 351.183C603.452 351.253 604.462 345.824 606.638 339.981C610.392 329.91 614.312 318.781 618.399 306.593Z"
                  fill="white"
                />
              </g>
              <path
                d="M459.901 246.419C457.695 249.814 454.936 252.258 451.622 253.752C448.333 255.208 444.677 255.67 440.655 255.14C436.62 254.547 432.456 252.924 428.164 250.269C423.871 247.614 420.621 244.625 418.413 241.302C416.204 237.98 415.105 234.55 415.114 231.012C415.084 227.45 416.148 224.01 418.305 220.69C421.32 216.05 425.584 213.134 431.097 211.944L432.832 217.142C430.669 217.602 428.78 218.337 427.165 219.348C425.574 220.321 424.203 221.694 423.051 223.467C420.698 227.088 420.26 230.837 421.736 234.711C423.175 238.563 426.401 242.039 431.416 245.141C436.506 248.289 441.169 249.719 445.404 249.43C449.625 249.079 452.937 247.056 455.339 243.359C456.589 241.435 457.344 239.495 457.602 237.54C457.885 235.547 457.848 233.514 457.49 231.442L462.849 231.186C463.899 236.701 462.916 241.778 459.901 246.419Z"
                fill="white"
              />
              <path
                d="M475.779 205.33L465.266 216.758L472.711 228.345L468.688 232.717L442.823 190.621L447.029 186.05L492.548 206.782L488.388 211.303L475.779 205.33ZM471.296 203.183L450.113 193.08L462.611 212.623L471.296 203.183Z"
                fill="white"
              />
              <path
                d="M517.131 181.357L520.335 185.311L519.003 186.348C517.867 187.233 516.76 187.869 515.683 188.255C514.613 188.578 513.333 188.642 511.842 188.445C510.358 188.187 508.498 187.57 506.261 186.596L493.773 181.047L493.613 181.171L489.991 183.991L502.384 199.289L497.803 202.856L467.873 165.913L476.822 158.945C480.124 156.373 483.504 155.326 486.959 155.803C490.423 156.218 493.461 158.038 496.075 161.264C497.986 163.623 499.1 166.178 499.418 168.929C499.707 171.645 499.124 174.249 497.668 176.741L508.432 181.342C510.521 182.205 512.138 182.699 513.283 182.826C514.428 182.953 515.48 182.643 516.439 181.896L517.131 181.357ZM487.04 180.349L490.715 177.487C492.597 176.022 493.7 174.202 494.023 172.027C494.317 169.817 493.481 167.498 491.514 165.07C489.575 162.677 487.534 161.409 485.392 161.267C483.25 161.124 481.22 161.8 479.302 163.293L475.574 166.196L487.04 180.349Z"
                fill="white"
              />
              <path
                d="M512.473 135.122C516.265 133.055 520.065 132.102 523.875 132.264C527.662 132.386 531.204 133.584 534.5 135.856C537.814 138.068 540.612 141.197 542.894 145.242C545.242 149.405 546.525 153.511 546.745 157.562C546.982 161.553 546.172 165.198 544.315 168.499C542.459 171.8 539.634 174.483 535.842 176.55L526.066 181.879L502.696 140.45L512.473 135.122ZM532.775 172.348C535.658 170.776 537.793 168.748 539.18 166.263C540.545 163.739 541.098 160.92 540.839 157.806C540.581 154.692 539.508 151.462 537.62 148.117C535.799 144.888 533.646 142.399 531.162 140.651C528.656 138.863 525.975 137.909 523.118 137.788C520.239 137.628 517.377 138.323 514.533 139.873L510.326 142.166L528.627 174.608L532.775 172.348Z"
                fill="white"
              />
              <path
                d="M543.328 120.262L548.719 118.124L566.706 162.187L561.314 164.325L543.328 120.262Z"
                fill="white"
              />
              <path
                d="M595.314 154.217C591.476 155.165 587.856 155.045 584.455 153.858C581.054 152.67 578.099 150.497 575.592 147.338C573.074 144.136 571.205 140.106 569.984 135.247C568.764 130.389 568.492 125.987 569.168 122.043C569.878 118.044 571.453 114.729 573.896 112.099C576.382 109.458 579.566 107.659 583.447 106.701C587.329 105.742 590.97 105.857 594.372 107.044C597.773 108.232 600.706 110.41 603.169 113.58C605.676 116.738 607.54 120.747 608.761 125.605C609.992 130.507 610.253 134.958 609.544 138.957C608.824 142.912 607.242 146.205 604.8 148.835C602.357 151.465 599.195 153.259 595.314 154.217ZM594.039 148.866C598.182 147.843 601.044 145.408 602.626 141.563C604.251 137.706 604.339 132.893 602.889 127.124C601.44 121.355 599.086 117.145 595.826 114.494C592.61 111.833 588.931 111.013 584.788 112.036C580.601 113.07 577.717 115.509 576.136 119.355C574.554 123.201 574.488 128.008 575.937 133.778C577.387 139.547 579.719 143.763 582.935 146.424C586.151 149.085 589.852 149.899 594.039 148.866Z"
                fill="white"
              />
              <path
                d="M641.697 99.3961L631.545 148.117L625.376 148.638L607.428 102.29L613.598 101.769L627.824 140.544L635.594 99.9115L641.697 99.3961Z"
                fill="white"
              />
              <path
                d="M669.001 135.088L653.565 134.214L648.925 147.356L643.019 147.021L660.592 100.191L666.767 100.541L678.054 149.005L671.946 148.659L669.001 135.088ZM667.973 130.247L663.08 107.405L655.221 129.525L667.973 130.247Z"
                fill="white"
              />
              <path
                d="M695.839 153.531C690.372 152.337 686.399 149.287 683.918 144.381L688.262 140.849C689.118 142.69 690.275 144.321 691.735 145.743C693.248 147.13 695.011 148.043 697.022 148.482C699.558 149.036 701.658 148.805 703.321 147.79C704.994 146.731 706.092 145.087 706.615 142.858C706.994 141.241 706.94 139.804 706.453 138.549C706.02 137.26 705.322 136.12 704.359 135.129C703.406 134.094 702.025 132.827 700.216 131.329C698.242 129.75 696.651 128.3 695.444 126.979C694.28 125.668 693.396 124.051 692.789 122.127C692.227 120.212 692.243 117.987 692.837 115.452C693.708 111.736 695.608 109.027 698.536 107.323C701.473 105.575 704.867 105.121 708.715 105.961C710.901 106.439 712.881 107.307 714.654 108.567C716.471 109.837 717.927 111.373 719.021 113.174L714.955 116.697C714.094 115.268 713.025 114.047 711.746 113.033C710.467 112.018 709.105 111.353 707.662 111.038C705.388 110.542 703.403 110.775 701.707 111.737C700.054 112.708 698.971 114.287 698.459 116.472C698.09 118.046 698.127 119.455 698.571 120.701C699.068 121.912 699.777 123.009 700.696 123.991C701.658 124.982 703.011 126.173 704.753 127.564C706.828 129.304 708.469 130.834 709.676 132.154C710.883 133.475 711.768 135.092 712.331 137.007C712.937 138.931 712.938 141.183 712.333 143.762C711.431 147.608 709.484 150.422 706.492 152.204C703.5 153.986 699.949 154.428 695.839 153.531Z"
                fill="white"
              />
              <path
                d="M732.96 165.068C729.213 163.601 726.324 161.408 724.291 158.489C722.301 155.586 721.241 152.131 721.111 148.123C721.041 144.09 721.978 139.727 723.922 135.036C725.867 130.344 728.314 126.597 731.266 123.795C734.217 120.993 737.458 119.246 740.987 118.553C744.533 117.818 748.139 118.167 751.802 119.602C756.923 121.607 760.529 125.166 762.619 130.279L757.72 132.994C756.907 130.986 755.864 129.299 754.592 127.933C753.361 126.582 751.767 125.524 749.811 124.758C745.814 123.193 742.004 123.511 738.383 125.713C734.778 127.873 731.84 131.693 729.568 137.174C727.263 142.738 726.601 147.546 727.583 151.598C728.624 155.625 731.184 158.437 735.264 160.034C737.387 160.865 739.445 161.212 741.437 161.075C743.471 160.955 745.492 160.515 747.5 159.757L748.632 164.906C743.305 167.019 738.081 167.073 732.96 165.068Z"
                fill="white"
              />
              <path
                d="M763.673 180.568C759.507 178.049 757.049 174.881 756.299 171.064C755.549 167.247 756.489 163.269 759.118 159.131L776.594 131.62L781.525 134.601L764.447 161.485C762.421 164.675 761.609 167.495 762.01 169.944C762.473 172.379 764.005 174.383 766.604 175.954C769.204 177.526 771.705 177.96 774.108 177.259C776.536 176.519 778.763 174.554 780.789 171.364L797.867 144.48L802.741 147.427L785.265 174.937C782.636 179.076 779.402 181.668 775.565 182.711C771.766 183.778 767.802 183.064 763.673 180.568Z"
                fill="white"
              />
              <path
                d="M802.359 201.716L798.917 205.701L782.133 191.842L813.465 155.57L817.906 159.238L790.016 191.524L802.359 201.716Z"
                fill="white"
              />
              <path
                d="M830.988 220.129L820.824 208.557L808.079 214.399L804.19 209.972L850.337 189.891L854.402 194.52L827.256 236.236L823.235 231.657L830.988 220.129ZM833.768 216.033L846.862 196.675L825.373 206.473L833.768 216.033Z"
                fill="white"
              />
              <path
                d="M850.295 263.221L845.885 265.84L845.007 264.414C844.258 263.197 843.757 262.04 843.505 260.944C843.315 259.862 843.414 258.609 843.804 257.182C844.257 255.771 845.118 254.039 846.39 251.986L853.604 240.534L853.499 240.363L851.111 236.484L834.052 246.616L831.032 241.71L872.23 217.241L878.129 226.825C880.306 230.362 880.932 233.781 880.006 237.083C879.143 240.4 876.912 243.127 873.314 245.264C870.684 246.826 867.957 247.589 865.135 247.552C862.351 247.492 859.792 246.596 857.459 244.866L851.425 254.759C850.285 256.683 849.578 258.194 849.303 259.292C849.028 260.39 849.206 261.452 849.838 262.479L850.295 263.221ZM855.173 234.072L857.596 238.008C858.836 240.023 860.536 241.325 862.694 241.913C864.89 242.478 867.343 241.956 870.05 240.348C872.72 238.762 874.263 236.937 874.682 234.87C875.101 232.804 874.678 230.744 873.414 228.691L870.956 224.698L855.173 234.072Z"
                fill="white"
              />
            </g>
            <g id="center" :class="centerClass">
              <path
                d="M644.383 497.841C728.544 497.841 796.77 566.067 796.77 650.227C796.77 734.388 728.544 802.614 644.383 802.614C560.223 802.614 491.998 734.387 491.998 650.227C491.998 566.067 560.223 497.841 644.383 497.841Z"
                fill="#434343"
                stroke="white"
                stroke-width="16"
              />
              <path
                d="M588.174 672.188V707H578.858V693.615H566.748V707H557.432V672.188H566.748V685.574H578.858V672.188H588.174ZM595.019 672.188H617.475V680.278H604.335V685.721H617.083V693.517H604.335V698.91H617.916V707H595.019V672.188ZM644.189 700.528H632.373L630.264 707H620.899L633.402 672.188H643.65L656.152 707H646.297L644.189 700.528ZM641.836 693.271L638.256 682.19L634.677 693.271H641.836ZM682.009 698.714V707H659.994V672.188H669.31V698.714H682.009ZM705.995 680.229H697.317V707H688.001V680.229H679.323V672.188H705.995V680.229ZM740.916 672.188V707H731.6V693.615H719.49V707H710.174V672.188H719.49V685.574H731.6V672.188H740.916Z"
                fill="white"
              />
              <path
                d="M574.91 657.553C568.138 657.553 562.175 656.205 557.022 653.508C551.868 650.811 547.883 647.006 545.066 642.092C542.249 637.178 540.841 631.485 540.841 625.013C540.841 618.421 542.279 612.638 545.156 607.664C548.092 602.63 552.137 598.764 557.291 596.068C562.505 593.311 568.378 591.933 574.91 591.933C583.719 591.933 591.54 594.36 598.371 599.214L590.102 613.327C587.824 611.649 585.487 610.36 583.09 609.461C580.753 608.563 578.266 608.113 575.629 608.113C570.595 608.113 566.55 609.641 563.494 612.698C560.497 615.754 558.999 619.739 558.999 624.653C558.999 629.507 560.467 633.522 563.404 636.698C566.4 639.815 570.505 641.373 575.719 641.373C580.933 641.373 586.326 639.665 591.899 636.249L599.45 650.002C592.319 655.036 584.139 657.553 574.91 657.553ZM663.29 642.182V656.654H656.189C652.354 656.654 649.178 656.175 646.661 655.216C644.204 654.257 642.136 652.879 640.458 651.081C638.84 649.283 637.072 646.796 635.155 643.62L627.604 631.035H624.637V656.654H607.558V592.832H624.637V618.63H626.615L643.604 592.832H662.392L641.627 623.305L648.998 634.811C650.556 637.268 652.264 639.126 654.122 640.384C656.039 641.583 658.676 642.182 662.032 642.182H663.29ZM743.2 592.832V656.654H726.48V613.686L713.716 641.373H700.232L687.917 613.686V656.654H671.377V592.832H694.569L706.974 620.608L720.817 592.832H743.2Z"
                fill="white"
              />
            </g>

            <!-- ── Traveling-dot connectors — one pair per connection scene ── -->
            <!-- Dots animate via CSS offset-path; visibility driven by .connector-active--* on SVG. -->
            <g class="venn-connectors">
              <!-- Heart ↔ Kidney -->
              <g class="venn-connector venn-connector--hk">
                <path
                  class="venn-connector__track"
                  d="M 368 209 A 525 525 0 0 0 123 638"
                  stroke="url(#venn-grad-hk)"
                  stroke-width="6"
                  stroke-linecap="round"
                  fill="none"
                />
                <circle class="venn-connector__dot" cx="0" cy="0" r="22" fill="white" />
                <circle
                  class="venn-connector__dot venn-connector__dot--b"
                  cx="0"
                  cy="0"
                  r="22"
                  fill="white"
                />
                <circle
                  class="venn-connector__dot venn-connector__dot--return"
                  cx="0"
                  cy="0"
                  r="22"
                  fill="white"
                />
                <circle
                  class="venn-connector__dot venn-connector__dot--return venn-connector__dot--return-b"
                  cx="0"
                  cy="0"
                  r="22"
                  fill="white"
                />
              </g>
              <!-- Heart ↔ Metabolic -->
              <g class="venn-connector venn-connector--hm">
                <path
                  class="venn-connector__track"
                  d="M 921 206 A 525 525 0 0 1 1172 636"
                  stroke="url(#venn-grad-hm)"
                  stroke-width="6"
                  stroke-linecap="round"
                  fill="none"
                />
                <circle class="venn-connector__dot" cx="0" cy="0" r="22" fill="white" />
                <circle
                  class="venn-connector__dot venn-connector__dot--b"
                  cx="0"
                  cy="0"
                  r="22"
                  fill="white"
                />
                <circle
                  class="venn-connector__dot venn-connector__dot--return"
                  cx="0"
                  cy="0"
                  r="22"
                  fill="white"
                />
                <circle
                  class="venn-connector__dot venn-connector__dot--return venn-connector__dot--return-b"
                  cx="0"
                  cy="0"
                  r="22"
                  fill="white"
                />
              </g>
              <!-- Kidney ↔ Metabolic -->
              <g class="venn-connector venn-connector--km">
                <path
                  class="venn-connector__track"
                  d="M 400 1116 A 525 525 0 0 0 896 1117"
                  stroke="url(#venn-grad-km)"
                  stroke-width="6"
                  stroke-linecap="round"
                  fill="none"
                />
                <circle class="venn-connector__dot" cx="0" cy="0" r="22" fill="white" />
                <circle
                  class="venn-connector__dot venn-connector__dot--b"
                  cx="0"
                  cy="0"
                  r="22"
                  fill="white"
                />
                <circle
                  class="venn-connector__dot venn-connector__dot--return"
                  cx="0"
                  cy="0"
                  r="22"
                  fill="white"
                />
                <circle
                  class="venn-connector__dot venn-connector__dot--return venn-connector__dot--return-b"
                  cx="0"
                  cy="0"
                  r="22"
                  fill="white"
                />
              </g>
            </g>
          </svg>
        </div>

        <!-- Take-action illustration — occupies the same stage zone as the Venn
             (which is hidden on this scene), swapping in the Life's Essential 8
             graphic. Fades in only while the take-action scene is active. -->
        <img
          class="ckmh-le8"
          :class="{ 'is-shown': activeSceneKey === 'takeAction' }"
          :src="`${baseUrl}images/LE8.svg`"
          alt=""
          aria-hidden="true"
        />

        <!-- Scenes track. Desktop: display:contents (scenes behave as stacked
             scroll-driven layers). Mobile (<960px): a horizontal scroll-snap
             carousel — each scene is a full-width slide. -->
        <div ref="scenesEl" class="ckmh-scenes">
          <!-- ─── Scene 2: One body. One system. ─── -->
          <section
            ref="oneBodyScene"
            class="ckmh-scene ckmh-scene--one-body"
            :class="{ 'is-active': activeSceneKey === 'oneBody' }"
            :inert="activeSceneKey !== 'oneBody'"
          >
            <div class="ckmh-scene__inner">
              <p class="ckmh-overline">{{ content.oneBody.overline }}</p>
              <h2 class="ckmh-headline">{{ content.oneBody.headline }}</h2>
              <p class="ckmh-welcome">{{ welcomeForPersona }}</p>
              <p class="ckmh-body">{{ content.oneBody.body }}</p>
              <button type="button" class="ckmh-cue" @click="scrollToNextScene">
                Continue <span class="ckmh-cue__arrow" aria-hidden="true">↓</span>
              </button>
            </div>
          </section>

          <!-- ─── Scene 3: Three teammates (tap-to-explore) ─── -->
          <section
            ref="teammatesScene"
            class="ckmh-scene ckmh-scene--three-teammates"
            :class="{ 'is-active': activeSceneKey === 'teammates' }"
            :inert="activeSceneKey !== 'teammates'"
          >
            <div class="ckmh-scene__inner">
              <p class="ckmh-overline">{{ content.threeTeammates.overline }}</p>
              <h2 class="ckmh-headline">{{ content.threeTeammates.headline }}</h2>
              <p class="ckmh-body">{{ content.threeTeammates.body }}</p>

              <ul class="ckmh-teammates">
                <li
                  v-for="t in content.threeTeammates.teammates"
                  :key="t.id"
                  class="ckmh-teammates__item"
                  :data-region="t.region"
                  :class="{ 'is-open': openTeammate === t.id }"
                >
                  <button
                    type="button"
                    class="ckmh-teammates__button"
                    :aria-expanded="openTeammate === t.id"
                    @click="toggleTeammate(t.id)"
                  >
                    <span class="ckmh-teammates__dot" :data-region="t.region"></span>
                    <span class="ckmh-teammates__name">{{ t.name }}</span>
                    <span class="ckmh-teammates__chevron" aria-hidden="true">
                      {{ openTeammate === t.id ? '−' : '+' }}
                    </span>
                  </button>
                  <Transition name="ckmh-teammates-expand">
                    <p v-if="openTeammate === t.id" class="ckmh-teammates__what">
                      {{ t.what }}
                    </p>
                  </Transition>
                </li>
              </ul>

              <button
                type="button"
                class="ckmh-cue"
                :class="{ 'is-ready': hasExplored }"
                @click="scrollToNextScene"
              >
                <span v-if="hasExplored">{{ content.threeTeammates.continueCue }} ↓</span>
                <span v-else>Tap each to learn more</span>
              </button>
            </div>
          </section>

          <!-- ─── Scene 4: Stat guess + cascading reveal ─── -->
          <section
            ref="guessScene"
            class="ckmh-scene ckmh-scene--guess"
            :class="{
              'is-revealed': revealed,
              'is-active': activeSceneKey === 'guess',
            }"
            :inert="activeSceneKey !== 'guess'"
          >
            <div class="ckmh-scene__inner ckmh-scene__inner--guess">
              <Transition name="ckmh-guess-swap" mode="out-in">
                <!-- Pre-reveal: question + tap to reveal -->
                <div v-if="!revealed" key="prompt" class="ckmh-reveal-prompt">
                  <p class="ckmh-overline">{{ content.guess.overline }}</p>
                  <p class="ckmh-guess__framing">
                    {{ content.guess.framing[persona] || content.guess.framing.novice }}
                  </p>
                  <ol class="ckmh-stat-dots" aria-hidden="true">
                    <li
                      v-for="n in 10"
                      :key="n"
                      class="ckmh-stat-dots__dot"
                      :class="{ 'is-filled': n <= 0 }"
                    ></li>
                  </ol>

                  <h2 class="ckmh-headline ckmh-headline--question">
                    {{ content.guess.question }}
                  </h2>
                  <button type="button" class="ckmh-reveal-btn" @click="revealStat">
                    {{ content.guess.revealCue }}
                  </button>
                </div>

                <!-- Post-reveal: stat cascade -->
                <div v-else key="reveal" class="ckmh-guess ckmh-guess--reveal">
                  <!-- Stat visualization: 10 dots, 9 filled. Reinforces the
                   "9 in 10" stat using the same dot-motif as the AHA flyer. -->
                  <ol class="ckmh-stat-dots" aria-hidden="true">
                    <li
                      v-for="n in 10"
                      :key="n"
                      class="ckmh-stat-dots__dot"
                      :class="{ 'is-filled': n <= 9 }"
                    ></li>
                  </ol>
                  <p class="ckmh-guess__big-stat">{{ content.guess.answer }}</p>
                  <p class="ckmh-guess__answer-line">
                    {{ content.guess.answerLine }}
                  </p>
                  <p class="ckmh-guess__answer-sub">
                    {{ content.guess.answerSubLine }}
                  </p>
                  <button type="button" class="ckmh-cue is-ready" @click="scrollToNextScene">
                    Continue <span class="ckmh-cue__arrow" aria-hidden="true">↓</span>
                  </button>
                </div>
              </Transition>
            </div>
          </section>

          <!-- ─── Scene 4a: Supporting stats + closing ─── -->
          <section
            ref="guessStatsScene"
            class="ckmh-scene ckmh-scene--guess-stats"
            :class="{ 'is-active': activeSceneKey === 'guessStats' }"
            :inert="activeSceneKey !== 'guessStats'"
          >
            <div class="ckmh-scene__inner ckmh-scene__inner--guess-stats">
              <div class="ckmh-guess-stats">
                <ul class="ckmh-guess__more-stats">
                  <li
                    v-for="(s, j) in content.guess.moreStats"
                    :key="s.qual"
                    class="ckmh-guess__more-stat"
                    :style="{ '--i': j }"
                  >
                    <span class="ckmh-guess__more-big">{{ s.big }}</span>
                    <span class="ckmh-guess__more-qual">{{ s.qual }}</span>
                  </li>
                </ul>
                <p class="ckmh-guess__closing">{{ content.guess.closing }}</p>
                <button type="button" class="ckmh-cue is-ready" @click="scrollToNextScene">
                  Continue <span class="ckmh-cue__arrow" aria-hidden="true">↓</span>
                </button>
              </div>
            </div>
          </section>

          <!-- ─── Scene 4.5: Introducing the CKM Venn diagram ─── -->
          <section
            ref="vennIntroScene"
            class="ckmh-scene ckmh-scene--venn-intro"
            :class="{ 'is-active': activeSceneKey === 'vennIntro' }"
            :inert="activeSceneKey !== 'vennIntro'"
          >
            <div class="ckmh-scene__inner ckmh-scene__inner--venn-intro">
              <p class="ckmh-overline">{{ content.vennIntro.overline }}</p>
              <h2 class="ckmh-headline">{{ content.vennIntro.headline }}</h2>
              <p class="ckmh-body">{{ content.vennIntro.body }}</p>
              <button type="button" class="ckmh-cue" @click="scrollToNextScene">
                Continue <span class="ckmh-cue__arrow" aria-hidden="true">↓</span>
              </button>
            </div>
          </section>

          <!-- ─── Scenes 5–7: Three connections ─── -->
          <section
            ref="hkScene"
            class="ckmh-scene ckmh-scene--connection"
            data-region="hk"
            :class="{ 'is-active': activeSceneKey === 'hk' }"
            :inert="activeSceneKey !== 'hk'"
          >
            <div class="ckmh-scene__inner ckmh-scene__inner--connection">
              <p class="ckmh-overline">{{ content.connections[0].overline }}</p>
              <h2 class="ckmh-headline">{{ content.connections[0].headline }}</h2>
              <p class="ckmh-body">{{ content.connections[0].body }}</p>
              <button type="button" class="ckmh-cue" @click="scrollToNextScene">
                Continue <span class="ckmh-cue__arrow" aria-hidden="true">↓</span>
              </button>
            </div>
          </section>

          <section
            ref="hmScene"
            class="ckmh-scene ckmh-scene--connection"
            data-region="hm"
            :class="{ 'is-active': activeSceneKey === 'hm' }"
            :inert="activeSceneKey !== 'hm'"
          >
            <div class="ckmh-scene__inner ckmh-scene__inner--connection">
              <p class="ckmh-overline">{{ content.connections[1].overline }}</p>
              <h2 class="ckmh-headline">{{ content.connections[1].headline }}</h2>
              <p class="ckmh-body">{{ content.connections[1].body }}</p>
              <button type="button" class="ckmh-cue" @click="scrollToNextScene">
                Continue <span class="ckmh-cue__arrow" aria-hidden="true">↓</span>
              </button>
            </div>
          </section>

          <section
            ref="kmScene"
            class="ckmh-scene ckmh-scene--connection"
            data-region="km"
            :class="{ 'is-active': activeSceneKey === 'km' }"
            :inert="activeSceneKey !== 'km'"
          >
            <div class="ckmh-scene__inner ckmh-scene__inner--connection">
              <p class="ckmh-overline">{{ content.connections[2].overline }}</p>
              <h2 class="ckmh-headline">{{ content.connections[2].headline }}</h2>
              <p class="ckmh-body">{{ content.connections[2].body }}</p>
              <button type="button" class="ckmh-cue" @click="scrollToNextScene">
                Continue <span class="ckmh-cue__arrow" aria-hidden="true">↓</span>
              </button>
            </div>
          </section>

          <!-- ─── Scene 8: The shift ─── -->
          <section
            ref="shiftScene"
            class="ckmh-scene ckmh-scene--shift"
            :class="{ 'is-active': activeSceneKey === 'shift' }"
            :inert="activeSceneKey !== 'shift'"
          >
            <div class="ckmh-scene__inner ckmh-scene__inner--shift">
              <p class="ckmh-overline">{{ content.shift.overline }}</p>
              <h2 class="ckmh-headline">{{ content.shift.headline }}</h2>
              <div class="ckmh-shift__messages" aria-live="polite">
                <p
                  class="ckmh-shift__message ckmh-shift__message--warn"
                  :style="{
                    opacity: shiftWarnOpacity,
                    transform: shiftWarnOpacity > 0 ? 'translateY(0)' : 'translateY(8px)',
                  }"
                >
                  {{ content.shift.bodyWarn }}
                </p>
                <p
                  class="ckmh-shift__message ckmh-shift__message--hope"
                  :style="{
                    opacity: shiftHopeOpacity,
                    transform: shiftHopeOpacity > 0 ? 'translateY(0)' : 'translateY(8px)',
                  }"
                >
                  {{ content.shift.bodyHope }}
                </p>
              </div>
              <button type="button" class="ckmh-cue" @click="scrollToNextScene">
                Continue <span class="ckmh-cue__arrow" aria-hidden="true">↓</span>
              </button>
            </div>
          </section>

          <!-- ─── Scenes 8a–8f: CKM Syndrome Stages ─── -->
          <section
            ref="ckmStagesIntroScene"
            class="ckmh-scene ckmh-scene--ckm-stage"
            :class="{ 'is-active': activeSceneKey === 'ckmStagesIntro' }"
            :inert="activeSceneKey !== 'ckmStagesIntro'"
          >
            <div class="ckmh-scene__inner ckmh-scene__inner--ckm-stage">
              <p class="ckmh-overline">{{ content.ckmStages.intro.overline }}</p>
              <h2 class="ckmh-headline">{{ content.ckmStages.intro.headline }}</h2>
              <p class="ckmh-body">{{ content.ckmStages.intro.body }}</p>
              <button type="button" class="ckmh-cue" @click="scrollToNextScene">
                Continue <span class="ckmh-cue__arrow" aria-hidden="true">↓</span>
              </button>
            </div>
          </section>

          <section
            ref="ckmStage0Scene"
            class="ckmh-scene ckmh-scene--ckm-stage"
            :class="{ 'is-active': activeSceneKey === 'ckmStage0' }"
            :inert="activeSceneKey !== 'ckmStage0'"
          >
            <div class="ckmh-scene__inner ckmh-scene__inner--ckm-stage">
              <p class="ckmh-overline">{{ content.ckmStages.stages[0].overline }}</p>
              <h2 class="ckmh-headline">{{ content.ckmStages.stages[0].headline }}</h2>
              <p class="ckmh-body">{{ content.ckmStages.stages[0].body }}</p>
              <p class="ckmh-stage__what-helps">{{ content.ckmStages.stages[0].whatHelps }}</p>
              <button type="button" class="ckmh-cue" @click="scrollToNextScene">
                Continue <span class="ckmh-cue__arrow" aria-hidden="true">↓</span>
              </button>
            </div>
          </section>

          <section
            ref="ckmStage1Scene"
            class="ckmh-scene ckmh-scene--ckm-stage"
            :class="{ 'is-active': activeSceneKey === 'ckmStage1' }"
            :inert="activeSceneKey !== 'ckmStage1'"
          >
            <div class="ckmh-scene__inner ckmh-scene__inner--ckm-stage">
              <p class="ckmh-overline">{{ content.ckmStages.stages[1].overline }}</p>
              <h2 class="ckmh-headline">{{ content.ckmStages.stages[1].headline }}</h2>
              <p class="ckmh-body">{{ content.ckmStages.stages[1].body }}</p>
              <p class="ckmh-stage__what-helps">{{ content.ckmStages.stages[1].whatHelps }}</p>
              <button type="button" class="ckmh-cue" @click="scrollToNextScene">
                Continue <span class="ckmh-cue__arrow" aria-hidden="true">↓</span>
              </button>
            </div>
          </section>

          <section
            ref="ckmStage2Scene"
            class="ckmh-scene ckmh-scene--ckm-stage"
            :class="{ 'is-active': activeSceneKey === 'ckmStage2' }"
            :inert="activeSceneKey !== 'ckmStage2'"
          >
            <div class="ckmh-scene__inner ckmh-scene__inner--ckm-stage">
              <p class="ckmh-overline">{{ content.ckmStages.stages[2].overline }}</p>
              <h2 class="ckmh-headline">{{ content.ckmStages.stages[2].headline }}</h2>
              <p class="ckmh-body">{{ content.ckmStages.stages[2].body }}</p>
              <p class="ckmh-stage__what-helps">{{ content.ckmStages.stages[2].whatHelps }}</p>
              <button type="button" class="ckmh-cue" @click="scrollToNextScene">
                Continue <span class="ckmh-cue__arrow" aria-hidden="true">↓</span>
              </button>
            </div>
          </section>

          <section
            ref="ckmStage3Scene"
            class="ckmh-scene ckmh-scene--ckm-stage"
            :class="{ 'is-active': activeSceneKey === 'ckmStage3' }"
            :inert="activeSceneKey !== 'ckmStage3'"
          >
            <div class="ckmh-scene__inner ckmh-scene__inner--ckm-stage">
              <p class="ckmh-overline">{{ content.ckmStages.stages[3].overline }}</p>
              <h2 class="ckmh-headline">{{ content.ckmStages.stages[3].headline }}</h2>
              <p class="ckmh-body">{{ content.ckmStages.stages[3].body }}</p>
              <p class="ckmh-stage__what-helps">{{ content.ckmStages.stages[3].whatHelps }}</p>
              <button type="button" class="ckmh-cue" @click="scrollToNextScene">
                Continue <span class="ckmh-cue__arrow" aria-hidden="true">↓</span>
              </button>
            </div>
          </section>

          <section
            ref="ckmStage4Scene"
            class="ckmh-scene ckmh-scene--ckm-stage"
            :class="{ 'is-active': activeSceneKey === 'ckmStage4' }"
            :inert="activeSceneKey !== 'ckmStage4'"
          >
            <div class="ckmh-scene__inner ckmh-scene__inner--ckm-stage">
              <p class="ckmh-overline">{{ content.ckmStages.stages[4].overline }}</p>
              <h2 class="ckmh-headline">{{ content.ckmStages.stages[4].headline }}</h2>
              <p class="ckmh-body">{{ content.ckmStages.stages[4].body }}</p>
              <p class="ckmh-stage__what-helps">{{ content.ckmStages.stages[4].whatHelps }}</p>
              <p class="ckmh-stage__closing">{{ content.ckmStages.stages[4].closing }}</p>
              <button type="button" class="ckmh-cue" @click="scrollToNextScene">
                Continue <span class="ckmh-cue__arrow" aria-hidden="true">↓</span>
              </button>
            </div>
          </section>

          <!-- ─── Scene 9: Take Action with interactive habit tiles ─── -->
          <section
            ref="takeActionScene"
            class="ckmh-scene ckmh-scene--take-action"
            :class="{ 'is-active': activeSceneKey === 'takeAction' }"
            :inert="activeSceneKey !== 'takeAction'"
          >
            <div class="ckmh-scene__inner ckmh-scene__inner--take-action">
              <p class="ckmh-overline">{{ content.takeAction.overline }}</p>
              <h2 class="ckmh-headline">{{ content.takeAction.headline }}</h2>
              <p class="ckmh-body">{{ content.takeAction.body }}</p>
              <ul class="ckmh-habits-grid">
                <li v-for="(habit, j) in content.takeAction.habits" :key="habit.id">
                  <button
                    type="button"
                    class="ckmh-habits-grid__btn"
                    :class="{ 'is-active': selectedHabit === habit.id }"
                    :aria-expanded="selectedHabit === habit.id"
                    @click="selectHabit(habit.id)"
                  >
                    <span class="ckmh-habits-grid__num">{{ String(j + 1).padStart(2, '0') }}</span>
                    <span class="ckmh-habits-grid__name">{{ habit.name }}</span>
                  </button>
                </li>
              </ul>

              <Transition name="ckmh-habit-detail">
                <div v-if="selectedHabitData" class="ckmh-habit-detail">
                  <h3 class="ckmh-habit-detail__name">{{ selectedHabitData.name }}</h3>
                  <p class="ckmh-habit-detail__why">{{ selectedHabitData.why }}</p>
                  <p class="ckmh-habit-detail__step">
                    <span class="ckmh-habit-detail__step-label">Try this:</span>
                    {{ selectedHabitData.firstStep }}
                  </p>
                  <ul class="ckmh-habit-detail__resources">
                    <li
                      v-for="r in selectedHabitData.resources"
                      :key="r.url"
                      class="ckmh-habit-detail__resource"
                    >
                      <a
                        :href="r.url"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="ckmh-habit-detail__resource-link"
                        >{{ r.label }} ↗ test</a
                      >
                      <span
                        v-if="r.placeholder"
                        class="ckmh-habits__resource-flag"
                        title="Resource link placeholder — needs AHA validation"
                        >placeholder test</span
                      >
                    </li>
                  </ul>
                </div>
              </Transition>
              <button type="button" class="ckmh-cue" @click="scrollToNextScene">
                Continue test <span class="ckmh-cue__arrow" aria-hidden="true">↓</span>
              </button>
            </div>
          </section>

          <!-- ─── Scene 10: Closing CTA (persona-tailored) ─── -->
          <section
            ref="ctaScene"
            class="ckmh-scene ckmh-scene--cta"
            :class="{ 'is-active': activeSceneKey === 'cta' }"
            :inert="activeSceneKey !== 'cta'"
          >
            <div class="ckmh-scene__inner ckmh-scene__inner--cta">
              <p class="ckmh-overline ckmh-overline--accent">{{ content.cta.overline }}</p>
              <h2 class="ckmh-headline">{{ content.cta.headline }}</h2>
              <p class="ckmh-body">{{ content.cta.body }}</p>
              <p class="ckmh-cta__recap">{{ content.cta.recap }}</p>
              <a
                class="ckmh-cta-button"
                :href="ctaForPersona.primary.url"
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>{{ ctaForPersona.primary.label }}</span>
                <span class="ckmh-cta-button__arrow" aria-hidden="true">↗</span>
              </a>
              <button
                type="button"
                class="ckmh-cta-button ckmh-cta-button--outline"
                @click="scrollToStages"
              >
                <span>{{ content.cta.stages.label }}</span>
                <span class="ckmh-cta-button__arrow ckmh-cta-button__arrow--down" aria-hidden="true"
                  >↓</span
                >
              </button>
              <a
                class="ckmh-cta-secondary"
                :href="ctaForPersona.secondary.url"
                target="_blank"
                rel="noopener noreferrer"
              >
                {{ ctaForPersona.secondary.label }}
              </a>
            </div>
          </section>

          <!-- Stub: end of ckmh narrative (kept as a final scene for spacing) -->
          <section ref="stubScene" class="ckmh-scene ckmh-scene--stub" aria-hidden="true" inert>
            <div class="ckmh-scene__inner">
              <p class="ckmh-overline">Scaffold</p>
              <h2 class="ckmh-headline">End of /ckmh narrative</h2>
              <p class="ckmh-body">
                Full 10-scene arc complete. Polish + reduced-motion fallback are the remaining build
                phases.
              </p>
            </div>
          </section>
        </div>
        <!-- /.ckmh-scenes -->

        <!-- Scene progress nav — after all scenes so keyboard focus flows:
             scene content → progress nav (not: progress nav → scene content). -->
        <nav class="ckmh-progress" aria-label="Progress through the experience">
          <button
            type="button"
            class="ckmh-progress__arrow ckmh-progress__arrow--prev"
            :disabled="sceneIndex === 0"
            aria-label="Previous scene"
            @click="scrollToPrevScene"
          >
            ‹
          </button>
          <ol class="ckmh-progress__list">
            <li
              v-for="(key, j) in SCENE_ORDER"
              :key="key"
              class="ckmh-progress__dot"
              :class="{
                'is-current': j === sceneIndex,
                'is-visited': j < sceneIndex,
              }"
            >
              <button
                type="button"
                class="ckmh-progress__dot-btn"
                :aria-label="`Go to scene ${j + 1}`"
                :aria-current="j === sceneIndex ? 'step' : undefined"
                @click="scrollToScene(j)"
              ></button>
            </li>
          </ol>
          <button
            type="button"
            class="ckmh-progress__arrow ckmh-progress__arrow--next"
            :disabled="sceneIndex === SCENE_ORDER.length - 1"
            aria-label="Next scene"
            @click="scrollToNextScene"
          >
            ›
          </button>
        </nav>
      </div>
    </div>
    <!-- /.ckmh-inner -->
  </div>
</template>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Public+Sans:ital,wght@0,300..900;1,300..900&display=swap');

.ckmh {
  --paper: #ffffff;
  --paper-alt: #f7f5f1;
  --ink: #2d2d2d;
  --ink-soft: #555;
  --ink-faint: #767676;
  --rule: #e0dcd4;
  --heart: #c10e21;
  --kidney: #0a5c8a;
  --metabolic: #e2a52b;
  --accent: #c10e21;
  --accent-hover: #9c0c1a;

  /* Tall scroll-height provider. The visual stage (.ckmh-inner) is sticky
     inside this element. --ckmh-scene-count is set via inline style from JS.
     Before a persona is chosen, collapse to a single viewport so there is
     nothing to scroll to — the selector overlay is all that exists. */
  position: relative;
  height: calc(var(--ckmh-scene-count, 18) * 100vh);
  /* Match the sticky stage's svh height so each scene = one measured step
     (keeps scroll math consistent with .ckmh-inner on mobile). */
  height: calc(var(--ckmh-scene-count, 18) * 100svh);
}

.ckmh::after {
  content: '';
  position: absolute;
  pointer-events: none;
  bottom: 0;
  left: 0;
  right: 0;
  height: 4rem;
  background-image: linear-gradient(transparent, white);
}
.ckmh::before {
  content: '';
  position: absolute;
  pointer-events: none;
  top: 0;
  left: 0;
  right: 0;
  height: 4rem;
  background-image: linear-gradient(white, transparent);
  z-index: 100;
}

.ckmh:not([data-persona]) {
  height: 100vh;
  height: 100svh;

  background: var(--paper);
  color: var(--ink);
  font-family:
    'Public Sans',
    -apple-system,
    BlinkMacSystemFont,
    'Segoe UI',
    Roboto,
    sans-serif;
}

/* Sticky visual stage — stays at top:0 within .ckmh while the user scrolls
   through the scroll height. All UI is position:absolute within this frame. */
.ckmh-inner {
  position: sticky;
  top: 0;
  height: 100vh;
  height: 100svh;
  overflow: hidden;
}

.ckmh-overline {
  font-family: inherit;
  font-weight: 700;
  font-size: 0.78rem;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--ink-faint);
  margin: 0 0 1.5rem;
}

.ckmh-headline {
  font-family: inherit;
  font-weight: 800;
  font-size: clamp(2rem, 4vw, 3.25rem);
  line-height: 1.1;
  letter-spacing: -0.02em;
  margin: 0 0 1.5rem;
  color: var(--ink);
}

.ckmh-body {
  font-family: inherit;
  font-weight: 400;
  font-size: clamp(1rem, 2.6vw, 1.125rem);
  line-height: 1.6;
  margin: 0 0 1rem;
  color: var(--ink-soft);
}

.ckmh-welcome {
  font-family: inherit;
  font-weight: 600;
  font-size: clamp(1.05rem, 2.7vw, 1.18rem);
  line-height: 1.45;
  color: var(--ink);
  margin: 0 0 1rem;
  border-left: 3px solid var(--accent);
  padding-left: 0.85rem;
}

.ckmh-cue {
  appearance: none;
  background: none;
  border: none;
  padding: 0;
  cursor: pointer;
  display: block;
  font-family: inherit;
  font-weight: 600;
  font-size: 0.78rem;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--ink-faint);
  margin: 4rem 0 0 auto;
  transition: color 250ms ease;
}

.ckmh-cue:hover,
.ckmh-cue:focus-visible {
  color: var(--accent);
  outline: none;
}
.ckmh-cue:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 6px;
  border-radius: 3px;
}

.ckmh-cue.is-ready {
  color: var(--accent);
}

/* Continue-cue arrow — points down by default (vertical scrollytelling).
   Inline-block so it can be rotated; the mobile carousel points it right. */
.ckmh-cue__arrow {
  display: inline-block;
  transition: transform 0.2s ease;
}

/* ── Audience selector overlay ─────────────────── */
.ckmh-selector {
  height: 100vh;
  background: var(--paper);
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: clamp(1.5rem, 6vw, 3rem);
  overflow-y: auto;
}

.ckmh-selector__inner {
  width: 100%;
  max-width: 36rem;
  display: flex;
  flex-direction: column;
}

.ckmh-selector__headline {
  font-family: inherit;
  font-weight: 800;
  font-size: clamp(2.25rem, 8.5vw, 3.5rem);
  line-height: 1.05;
  letter-spacing: -0.025em;
  margin: 0 0 1rem;
  color: var(--ink);
}

.ckmh-selector__body {
  font-family: inherit;
  font-weight: 400;
  font-size: clamp(1.05rem, 2.6vw, 1.18rem);
  line-height: 1.55;
  color: var(--ink-soft);
  margin: 0 0 1.75rem;
}

.ckmh-selector__options {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.65rem;
}

.ckmh-selector__option {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  width: 100%;
  background: var(--paper);
  border: 1.5px solid var(--rule);
  border-radius: 0.65rem;
  padding: 1rem 1.1rem;
  font-family: inherit;
  font-weight: 600;
  font-size: 1.05rem;
  line-height: 1.3;
  color: var(--ink);
  cursor: pointer;
  text-align: left;
  transition:
    border-color 200ms ease,
    transform 220ms cubic-bezier(0.34, 1.56, 0.64, 1),
    box-shadow 200ms ease;
  animation: ckmh-rise 600ms cubic-bezier(0.2, 0.65, 0.3, 1) both;
  animation-delay: calc(180ms + var(--i) * 70ms);
}

.ckmh-selector__option:hover {
  border-color: var(--accent);
  transform: translateY(-1px);
  box-shadow: 0 6px 18px rgba(193, 14, 33, 0.1);
}

.ckmh-selector__option:active {
  transform: translateY(0) scale(0.99);
}

.ckmh-selector__option:focus-visible {
  border-color: var(--accent);
  outline: 2px solid var(--accent);
  outline-offset: 2px;
  box-shadow: none;
}

.ckmh-selector__option-label {
  flex: 1;
}

.ckmh-selector__option-arrow {
  color: var(--ink-faint);
  font-size: 1rem;
  transition:
    transform 220ms ease,
    color 220ms ease;
}

.ckmh-selector__option:hover .ckmh-selector__option-arrow {
  color: var(--accent);
  transform: translateX(2px);
}

.ckmh-selector__headline,
.ckmh-selector__body,
.ckmh-selector .ckmh-overline {
  animation: ckmh-rise 700ms cubic-bezier(0.2, 0.65, 0.3, 1) both;
}
.ckmh-selector .ckmh-overline {
  animation-delay: 0ms;
}
.ckmh-selector__headline {
  animation-delay: 80ms;
}
.ckmh-selector__body {
  animation-delay: 200ms;
}

@keyframes ckmh-rise {
  from {
    opacity: 0;
    transform: translateY(14px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.ckmh-selector-fade-leave-active {
  transition: opacity 400ms ease;
}
.ckmh-selector-fade-leave-to {
  opacity: 0;
}

/* ── DEBUG persona switcher ──── */
.ckmh-persona-switch {
  position: absolute;
  top: clamp(0.75rem, 2vh, 1.25rem);
  right: clamp(0.75rem, 2vw, 1.25rem);
  z-index: 50;
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  background: var(--paper);
  border: 1px solid var(--rule);
  border-radius: 999px;
  padding: 0.3rem 0.7rem;
  font-family: inherit;
  font-weight: 600;
  font-size: 0.72rem;
  letter-spacing: 0.04em;
  color: var(--ink-soft);
  cursor: pointer;
  opacity: 0.45;
  transition:
    opacity 200ms ease,
    border-color 200ms ease,
    color 200ms ease;
  display: none; /* hidden by default, devs can enable */
}

.ckmh-persona-switch:hover {
  opacity: 1;
  border-color: var(--accent);
  color: var(--ink);
}

.ckmh-persona-switch:focus-visible {
  opacity: 1;
  border-color: var(--accent);
  color: var(--ink);
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.ckmh-persona-switch::before {
  content: 'debug';
  font-size: 0.6rem;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--ink-faint);
  margin-right: 0.15rem;
  border-right: 1px solid var(--rule);
  padding-right: 0.5rem;
}

.ckmh-persona-switch__short {
  font-weight: 700;
  color: var(--ink);
}

.ckmh-persona-switch__change {
  text-transform: uppercase;
  letter-spacing: 0.1em;
  font-size: 0.65rem;
  color: var(--accent);
}

/* ── Scrollytelling experience ─────────────────── */
.ckmh-experience {
  /* No position: relative — .ckmh-inner (sticky) is the containing block
     for all position:absolute overlays inside the experience. */
}

/* ── Stage zones ──────────────────────────────────
   The viewport is split into two non-overlapping stage zones:
   - top 55vh: the Venn (always lives here, never crosses below).
   - bottom 45vh: scene copy (always lives here, never crosses above).
   This means the Venn and text can't visually overlap, so the
   choreography reads as "one stage, two performers." */
.ckmh-venn {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 35vh;
  height: 35svh;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  z-index: 1;
  will-change: transform;
  transition: transform 0.9s cubic-bezier(0.455, 0.03, 0.515, 0.955);
}

.ckmh-venn__svg {
  width: min(75vw, 270px);
  aspect-ratio: 1 / 1;
  height: auto;
  max-height: 88%;
}

/* Take-action illustration — occupies the same illustration zone as the Venn
   (top band on mobile), fading in only on the take-action scene. */
.ckmh-le8 {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 35vh;
  height: 35svh;
  margin: 0 auto;
  width: min(80vw, 260px);
  object-fit: contain;
  pointer-events: none;
  z-index: 1;
  opacity: 0;
  transition: opacity 0.6s ease;
}

.ckmh-le8.is-shown {
  opacity: 1;
}

/* Each illustrated group (kidney / metabolic / cardiovascular) fades as a unit.
   The center badge group has no opacity binding so always renders at full. */
.ckmh-venn__svg > g {
  transition:
    opacity 0.9s cubic-bezier(0.455, 0.03, 0.515, 0.955),
    transform 0.9s cubic-bezier(0.455, 0.03, 0.515, 0.955);
}

/* ── Venn group state classes ──────────────────── */
/* Applied to each <g id="kidney|metabolic|cardiovascular|center"> via :class binding. */
.venn-state-full {
  opacity: 1;
}
.venn-state-dim {
  opacity: 0.55;
}
.venn-state-subdued {
  opacity: 0.35;
}
.venn-state-faint {
  opacity: 0.15;
}
.venn-state-hidden {
  opacity: 0;
}

.venn-icon {
  transform: scale(0.9);
  transition: transform 0.65s cubic-bezier(0.17, 0.67, 0.39, 1.32);
  transition-delay: 0.2s;
}

/* Icon scale — enlarge the icon when its group is fully lit. */
.venn-state-full .venn-icon {
  transform: scale(1.35);
  transform-origin: center;
  transform-box: fill-box;
}
.venn-state-dim .venn-icon,
.venn-state-subdued .venn-icon,
.venn-state-faint .venn-icon,
.venn-state-hidden .venn-icon {
  transform: scale(1);
  transform-origin: center;
  transform-box: fill-box;
}

/* ── Traveling-dot connectors ──────────────────── */

/* All connectors hidden by default. */
.venn-connector {
  opacity: 0;
  transition: opacity 0.7s ease;
  pointer-events: none;
}

/* Show only the connector matching the active scene. */
.connector-active--hk .venn-connector--hk,
.connector-active--hm .venn-connector--hm,
.connector-active--km .venn-connector--km {
  opacity: 1;
}

/* Track: sparse dashes so it reads as a guide, not a hard line. */
.venn-connector__track {
  stroke-dasharray: 10 22;
  stroke-opacity: 0.28;
}

/* Dots sit at SVG origin; offset-path positions them along the curve. */
.venn-connector__dot {
  offset-distance: 0%;
  opacity: 0;
  filter: drop-shadow(0 0 2px white);
}

/* Per-connector path strings (must match the <path> d= values exactly).
   Each arc is a 120° segment of the guide circle (r=606, center 648,653). */
.venn-connector--hk .venn-connector__dot {
  offset-path: path('M 368 209 A 525 525 0 0 0 123 638');
}
.venn-connector--hm .venn-connector__dot {
  offset-path: path('M 921 206 A 525 525 0 0 1 1172 636');
}
.venn-connector--km .venn-connector__dot {
  offset-path: path('M 400 1116 A 525 525 0 0 0 896 1117');
}

.connector-active--hk .venn-connector--hk .venn-connector__dot,
.connector-active--hm .venn-connector--hm .venn-connector__dot,
.connector-active--km .venn-connector--km .venn-connector__dot {
  animation: venn-travel-fwd 2.6s ease-in-out infinite;
}

.connector-active--hk .venn-connector--hk .venn-connector__dot--b,
.connector-active--hm .venn-connector--hm .venn-connector__dot--b,
.connector-active--km .venn-connector--km .venn-connector__dot--b {
  animation-delay: -1.3s;
}

.connector-active--hk .venn-connector--hk .venn-connector__dot--return,
.connector-active--hm .venn-connector--hm .venn-connector__dot--return,
.connector-active--km .venn-connector--km .venn-connector__dot--return {
  animation: venn-travel-rev 2.6s ease-in-out infinite;
  animation-delay: 0;
}

.connector-active--hk .venn-connector--hk .venn-connector__dot--return-b,
.connector-active--hm .venn-connector--hm .venn-connector__dot--return-b,
.connector-active--km .venn-connector--km .venn-connector__dot--return-b {
  animation-delay: -1.3s;
}

@keyframes venn-travel-fwd {
  0% {
    offset-distance: 100%;
    opacity: 0;
  }
  15% {
    opacity: 0.9;
  }
  100% {
    opacity: 0;
    offset-distance: 60%;
  }
}

@keyframes venn-travel-rev {
  0% {
    offset-distance: 0%;
    opacity: 0;
  }
  15% {
    opacity: 0.9;
  }
  100% {
    opacity: 0;
    offset-distance: 60%;
  }
}

/* ── Scene base ────────────────────────────────── */
/* Scenes track. By default (desktop) it's transparent to layout, so scenes
   behave as before; the mobile media query turns it into a carousel scroller. */
.ckmh-scenes {
  display: contents;
}

.ckmh-scene {
  /* No position: relative — would make it the containing block for
     .ckmh-scene__inner (position:absolute), trapping inners inside the
     clipped .ckmh-experience scroll stack. .ckmh-inner is the intended
     containing block so all inners overlay the same viewport-height frame. */
  min-height: 100vh;
  min-height: 100svh;
  display: flex;
  flex-direction: column;
  padding: clamp(2rem, 8vw, 4rem) clamp(1.25rem, 5vw, 2.5rem);
  padding-bottom: clamp(4rem, 10vh, 6rem);
}

/* Scene content is anchored to the bottom of .ckmh-inner (the sticky stage).
   All inactive scenes' content stacks here invisibly; only the active scene's
   content is visible at any moment. */
/* Copy is anchored to the top (just under the Venn), full width. */
.ckmh-scene__inner {
  position: absolute;
  z-index: 2;
  top: 32svh;
  bottom: auto;
  left: 50%;
  transform: translateX(-50%);
  width: 92%;
  max-width: 42rem;
  margin-left: auto;
  margin-right: auto;
  max-height: calc(100svh - 32svh - 2.5rem);
  padding: clamp(1.25rem, 4vh, 2.5rem) clamp(1rem, 4vw, 1.5rem) clamp(2.5rem, 6vh, 4rem);
  pointer-events: none;
}

/* Readable card behind the active scene's copy — sits on top of the
   illustration (content is z-index 2, Venn is 1). */
.ckmh-scene.is-active .ckmh-scene__inner {
  pointer-events: auto;
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  border-radius: 1rem;
  box-shadow: 0 -2px 24px rgba(0, 0, 0, 0.08);
}

/* takeAction now uses the standard Venn-scene layout (illustration zone +
   copy zone), with the LE8 graphic standing in for the Venn. The habit grid
   is tall, so allow the copy card to scroll internally. */
.ckmh-scene--take-action .ckmh-scene__inner {
  overflow-y: auto;
}

/* cta — Venn at scale 1.0 sits in the top 55 svh.
   Base rule already provides position:absolute; bottom:0 — the text
   anchors naturally into the lower zone with no extra override needed. */

/* ── Stagecraft: every scene's text content is choreographed ────
   Copy enters AFTER the Venn has substantially morphed (~700ms),
   and exits quickly when its scene leaves the stage so the Venn
   is alone during the transition. */
.ckmh-scene .ckmh-scene__inner > * {
  opacity: 0;
  transform: translateY(14px);
  /* Exit transition (when .is-active is removed): fast, no delay,
     ease-in so it falls away crisply. */
  transition:
    opacity 320ms cubic-bezier(0.4, 0, 1, 1),
    transform 320ms cubic-bezier(0.4, 0, 1, 1);
  transition-delay: 0ms;
}

.ckmh-scene.is-active .ckmh-scene__inner > * {
  opacity: 1;
  transform: none;
  /* Entry transition (when .is-active is added): slower ease-out
     to feel deliberate. Delays applied per-child below. */
  transition:
    opacity 650ms cubic-bezier(0.2, 0.65, 0.3, 1),
    transform 650ms cubic-bezier(0.2, 0.65, 0.3, 1);
}

/* Stagger child reveals so headlines, body, then cues rise in sequence —
   only after the Venn morph (~600–700ms) has substantially landed. */
.ckmh-scene.is-active .ckmh-scene__inner > *:nth-child(1) {
  transition-delay: 650ms;
}
.ckmh-scene.is-active .ckmh-scene__inner > *:nth-child(2) {
  transition-delay: 800ms;
}
.ckmh-scene.is-active .ckmh-scene__inner > *:nth-child(3) {
  transition-delay: 950ms;
}
.ckmh-scene.is-active .ckmh-scene__inner > *:nth-child(4) {
  transition-delay: 1100ms;
}
.ckmh-scene.is-active .ckmh-scene__inner > *:nth-child(5) {
  transition-delay: 1250ms;
}
.ckmh-scene.is-active .ckmh-scene__inner > *:nth-child(6) {
  transition-delay: 1400ms;
}
.ckmh-scene.is-active .ckmh-scene__inner > *:nth-child(7) {
  transition-delay: 1550ms;
}

/* ── Scene 4a: supporting stats ───────────────── */
.ckmh-scene__inner--guess-stats {
  max-width: 38rem;
}

.ckmh-scene__inner--guess {
  max-width: 38rem;
}

.ckmh-guess__framing {
  font-family: inherit;
  font-weight: 600;
  font-size: clamp(1rem, 2.6vw, 1.1rem);
  line-height: 1.4;
  color: var(--ink);
  margin: 0 0 1rem;
  max-width: 28ch;
  border-left: 3px solid var(--accent);
  padding-left: 0.85rem;
}

.ckmh-headline--question {
  font-size: clamp(1.5rem, 5.5vw, 2.25rem);
  line-height: 1.15;
  max-width: 22ch;
  margin: 0 0 1.25rem;
}

.ckmh-reveal-prompt {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

.ckmh-reveal-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  background: var(--accent);
  color: #fff;
  border: none;
  border-radius: 0.65rem;
  padding: 0.9rem 1.5rem;
  font-family: inherit;
  font-weight: 700;
  font-size: 1.05rem;
  cursor: pointer;
  transition:
    transform 220ms cubic-bezier(0.34, 1.56, 0.64, 1),
    box-shadow 200ms ease;
}

.ckmh-reveal-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 18px rgba(193, 14, 33, 0.22);
}

.ckmh-reveal-btn:active {
  transform: translateY(0) scale(0.98);
}

.ckmh-reveal-btn:focus-visible {
  outline: 3px solid #fff;
  outline-offset: 2px;
  box-shadow: 0 6px 18px rgba(193, 14, 33, 0.22);
}

.ckmh-guess__big-stat {
  font-family: inherit;
  font-weight: 900;
  font-size: clamp(3rem, 13vw, 5rem);
  line-height: 0.95;
  letter-spacing: -0.04em;
  color: var(--accent);
  margin: 0 0 1.5rem;
  font-feature-settings: 'tnum';
  animation: ckmh-rise 700ms cubic-bezier(0.2, 0.65, 0.3, 1) both;
  animation-delay: 100ms;
}

.ckmh-guess__answer-line {
  font-family: inherit;
  font-weight: 700;
  font-size: clamp(1.05rem, 2.8vw, 1.2rem);
  line-height: 1.4;
  color: var(--ink);
  margin: 0 0 1.25rem;
  animation: ckmh-rise 700ms cubic-bezier(0.2, 0.65, 0.3, 1) both;
  animation-delay: 200ms;
}

.ckmh-guess__answer-sub {
  font-family: inherit;
  font-weight: 400;
  font-size: 0.95rem;
  line-height: 1.6;
  color: var(--ink-soft);
  margin: 0 0 3rem;
  animation: ckmh-rise 700ms cubic-bezier(0.2, 0.65, 0.3, 1) both;
  animation-delay: 320ms;
}

.ckmh-guess__more-stats {
  list-style: none;
  margin: 1rem 0 0;
  padding: 0;
  display: grid;
  gap: 1rem;
}

.ckmh-guess__more-stat {
  display: grid;
  grid-template-columns: minmax(6rem, auto) 1fr;
  gap: 0.85rem 1.25rem;
  align-items: baseline;
  padding: 1.15rem 0;
  border-bottom: 1px solid var(--rule);
  animation: ckmh-rise 600ms cubic-bezier(0.2, 0.65, 0.3, 1) both;
  animation-delay: calc(440ms + var(--i) * 110ms);
}
.ckmh-guess__more-stat:last-child {
  border-bottom: none;
}

.ckmh-guess__more-big {
  font-family: inherit;
  font-weight: 800;
  font-size: clamp(1rem, 2.8vw, 1.2rem);
  color: var(--accent);
  letter-spacing: -0.01em;
  line-height: 1.15;
}

.ckmh-guess__more-qual {
  font-family: inherit;
  font-weight: 400;
  font-size: 0.92rem;
  line-height: 1.5;
  color: var(--ink-soft);
}

.ckmh-guess__closing {
  font-family: inherit;
  font-weight: 600;
  font-size: clamp(1rem, 2.4vw, 1.1rem);
  line-height: 1.5;
  color: var(--ink);
  margin: 3rem 0 0;
  border-left: 3px solid var(--accent);
  padding-left: 1rem;
  animation: ckmh-rise 600ms cubic-bezier(0.2, 0.65, 0.3, 1) both;
  animation-delay: calc(440ms + 4 * 110ms + 100ms);
}

.ckmh-guess-swap-enter-active,
.ckmh-guess-swap-leave-active {
  transition:
    opacity 320ms ease,
    transform 320ms ease;
}
.ckmh-guess-swap-enter-from {
  opacity: 0;
  transform: translateY(8px);
}
.ckmh-guess-swap-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

.ckmh-shift__messages {
  display: grid;
  width: 100%;
  margin: 2.5rem 0 0;
}

.ckmh-shift__message {
  grid-area: 1 / 1;
  font-family: inherit;
  font-size: clamp(1.05rem, 2.6vw, 1.18rem);
  line-height: 1.6;
  margin: 0;
  padding-left: 1rem;
  border-left: 3px solid var(--rule);
  opacity: 0;
  transform: translateY(8px);
  transition:
    opacity 0.6s ease,
    transform 0.6s ease;
}

.ckmh-shift__message--warn {
  color: #6e3a3f;
}

.ckmh-shift__message--hope {
  color: var(--ink);
  font-weight: 500;
  border-left-color: var(--accent);
}

.ckmh-stage__what-helps {
  font-family: inherit;
  font-weight: 600;
  font-size: clamp(0.95rem, 2.4vw, 1.05rem);
  line-height: 1.5;
  color: var(--ink);
  margin: 1.5rem 0 0;
  border-left: 3px solid var(--accent);
  padding-left: 0.85rem;
}

.ckmh-stage__closing {
  font-family: inherit;
  font-weight: 600;
  font-size: clamp(1rem, 2.4vw, 1.1rem);
  line-height: 1.5;
  color: var(--ink);
  margin: 2rem 0 0;
  border-left: 3px solid var(--accent);
  padding-left: 0.85rem;
}

/* Scenes with no visible illustration — give the copy the full stage instead
   of tucking under it. (Take-action is excluded: it now shows the LE8 graphic
   in the illustration zone like a Venn scene.) */
.ckmh-scene--guess .ckmh-scene__inner,
.ckmh-scene--guess-stats .ckmh-scene__inner {
  top: 50%;
  transform: translate(-50%, -50%);
  bottom: auto;
  max-height: 80svh;
  padding-top: clamp(1rem, 4vw, 1.5rem);
  padding-bottom: clamp(1rem, 4vw, 1.5rem);
}

/* ── Habit grid ── */
.ckmh-habits-grid {
  list-style: none;
  margin: 1.25rem 0 0;
  padding: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem;
}

.ckmh-habits-grid__btn {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  width: 100%;
  background: var(--paper);
  border: 1.5px solid var(--rule);
  border-radius: 0.6rem;
  padding: 0.7rem 0.85rem;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition:
    border-color 200ms ease,
    background 200ms ease;
}

.ckmh-habits-grid__btn:hover,
.ckmh-habits-grid__btn:focus-visible {
  border-color: var(--ink);
  outline: none;
}

.ckmh-habits-grid__btn.is-active {
  border-color: var(--accent);
  background: rgba(193, 14, 33, 0.04);
}

.ckmh-habits-grid__num {
  font-family: inherit;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: var(--accent);
  flex-shrink: 0;
}

.ckmh-habits-grid__name {
  font-family: inherit;
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--ink);
  line-height: 1.2;
}

/* ── Habit detail panel ── */
.ckmh-habit-detail {
  margin-top: 0.85rem;
  padding: 1rem 1.1rem 1.25rem;
  background: var(--paper-alt);
  border-radius: 0.65rem;
  border-left: 3px solid var(--accent);
}

.ckmh-habit-detail__name {
  font-family: inherit;
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--ink);
  margin: 0 0 0.55rem;
  line-height: 1.2;
}

.ckmh-habit-detail__why {
  font-family: inherit;
  font-size: 0.88rem;
  font-style: italic;
  color: var(--ink-soft);
  line-height: 1.55;
  margin: 0 0 0.75rem;
}

.ckmh-habit-detail__step {
  font-family: inherit;
  font-size: 0.92rem;
  font-weight: 600;
  color: var(--ink);
  line-height: 1.5;
  margin: 0 0 0.6rem;
}

.ckmh-habit-detail__step-label {
  display: inline-block;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--accent);
  margin-right: 0.4rem;
}

.ckmh-habit-detail__resources {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.35rem;
}

.ckmh-habit-detail__resource {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.ckmh-habit-detail__resource-link {
  font-family: inherit;
  font-size: 0.88rem;
  font-weight: 500;
  color: var(--accent);
  text-decoration: underline;
  text-decoration-thickness: 1px;
  text-underline-offset: 3px;
}

.ckmh-habit-detail__resource-link:hover {
  color: var(--accent-hover);
}

.ckmh-habit-detail__resource-link:focus-visible {
  color: var(--accent-hover);
  outline: 2px solid var(--accent);
  outline-offset: 2px;
  border-radius: 2px;
}

.ckmh-habits__resource-flag {
  font-family: inherit;
  font-size: 0.65rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--ink-faint);
  background: rgba(0, 0, 0, 0.05);
  padding: 0.1rem 0.4rem;
  border-radius: 0.25rem;
  cursor: help;
}

/* ── Detail panel transition ── */
.ckmh-habit-detail-enter-active,
.ckmh-habit-detail-leave-active {
  transition:
    opacity 220ms ease,
    transform 220ms ease;
}

.ckmh-habit-detail-enter-from,
.ckmh-habit-detail-leave-to {
  opacity: 0;
  transform: translateY(-0.4rem);
}

/* ── Scene 10: CTA ─────────────────────────────── */
/* Mobile margin-top is set in the unified tall-content block above so the
   content drops below the closing-hero Venn pane. */

.ckmh-scene__inner--cta {
  max-width: 38rem;
  /* Flex column so the button and secondary link stack vertically and
     `align-self: flex-start` works as intended on each. */
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

.ckmh-overline--accent {
  color: var(--accent);
}

.ckmh-headline--cta {
  font-size: clamp(2.25rem, 9vw, 3.5rem);
  max-width: 16ch;
}

.ckmh-cta-button {
  align-self: flex-start;
  display: inline-flex;
  align-items: baseline;
  gap: 0.6rem;
  margin-top: 1.5rem;
  font-family: inherit;
  font-weight: 700;
  font-size: 1rem;
  color: #fff;
  background: var(--accent);
  text-decoration: none;
  padding: 0.95rem 1.75rem 0.95rem 1.95rem;
  border-radius: 999px;
  letter-spacing: 0.01em;
  box-shadow: 0 6px 20px rgba(193, 14, 33, 0.22);
  transition:
    transform 220ms cubic-bezier(0.34, 1.56, 0.64, 1),
    background 200ms ease,
    box-shadow 200ms ease;
}

.ckmh-cta-button:hover {
  transform: translateY(-2px);
  background: var(--accent-hover);
  box-shadow: 0 8px 24px rgba(193, 14, 33, 0.32);
}

.ckmh-cta-button:focus-visible {
  transform: translateY(-2px);
  background: var(--accent-hover);
  box-shadow: 0 8px 24px rgba(193, 14, 33, 0.32);
  outline: 3px solid #fff;
  outline-offset: 2px;
}

.ckmh-cta-button:active {
  transform: translateY(1px) scale(0.98);
}

.ckmh-cta-button__arrow {
  font-style: normal;
  transition: transform 220ms ease;
}

.ckmh-cta-button:hover .ckmh-cta-button__arrow {
  transform: translate(2px, -2px);
}

/* Outline variant — in-page cue to the stages section below. */
.ckmh-cta-button--outline {
  appearance: none;
  cursor: pointer;
  margin-top: 1rem;
  color: var(--accent);
  background: transparent;
  border: 2px solid var(--accent);
  box-shadow: none;
}

.ckmh-cta-button--outline:hover,
.ckmh-cta-button--outline:focus-visible {
  background: var(--accent);
  color: #fff;
  box-shadow: 0 6px 20px rgba(193, 14, 33, 0.22);
}

.ckmh-cta-button--outline:focus-visible {
  outline: 3px solid var(--accent);
  outline-offset: 2px;
}

/* The stages cue points down, so its arrow nudges down on hover. */
.ckmh-cta-button--outline:hover .ckmh-cta-button__arrow--down {
  transform: translate(0, 2px);
}

.ckmh-cta-secondary {
  align-self: flex-start;
  margin-top: 1.25rem;
  font-family: inherit;
  font-weight: 500;
  font-size: 0.95rem;
  color: var(--ink-soft);
  text-decoration: underline;
  text-decoration-thickness: 1px;
  text-underline-offset: 4px;
  text-decoration-color: var(--rule);
}

.ckmh-cta-secondary:hover {
  color: var(--ink);
  text-decoration-color: currentColor;
}

.ckmh-cta-secondary:focus-visible {
  color: var(--ink);
  text-decoration-color: currentColor;
  outline: 2px solid var(--accent);
  outline-offset: 3px;
  border-radius: 2px;
}

.ckmh-cta__recap {
  font-family: inherit;
  font-weight: 600;
  font-size: clamp(1rem, 2.4vw, 1.1rem);
  line-height: 1.5;
  color: var(--ink);
  margin: 0.5rem 0 0;
  max-width: 32ch;
  border-left: 3px solid var(--accent);
  padding-left: 0.875rem;
}

/* ── Three teammates list ──────────────────────── */
.ckmh-teammates {
  list-style: none;
  margin: 1.5rem 0 0;
  padding: 0;
  display: grid;
  gap: 0.6rem;
}

.ckmh-teammates__button {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  width: 100%;
  background: var(--paper);
  border: 1.5px solid var(--rule);
  border-radius: 0.65rem;
  padding: 0.95rem 1rem;
  font-family: inherit;
  font-weight: 700;
  font-size: 1.05rem;
  color: var(--ink);
  cursor: pointer;
  text-align: left;
  transition:
    border-color 220ms ease,
    transform 220ms cubic-bezier(0.34, 1.56, 0.64, 1),
    box-shadow 220ms ease;
}

.ckmh-teammates__button:hover,
.ckmh-teammates__button:focus-visible {
  border-color: var(--ink);
  transform: translateY(-1px);
  box-shadow: 0 4px 14px rgba(45, 45, 45, 0.07);
  outline: none;
}

.ckmh-teammates__item.is-open .ckmh-teammates__button {
  border-color: var(--ink);
  box-shadow: 0 4px 14px rgba(45, 45, 45, 0.07);
}

.ckmh-teammates__item[data-region='heart'].is-open .ckmh-teammates__button {
  border-color: var(--heart);
}
.ckmh-teammates__item[data-region='kidney'].is-open .ckmh-teammates__button {
  border-color: var(--kidney);
}
.ckmh-teammates__item[data-region='metabolic'].is-open .ckmh-teammates__button {
  border-color: var(--metabolic);
}

.ckmh-teammates__dot {
  display: inline-block;
  width: 0.85rem;
  height: 0.85rem;
  border-radius: 50%;
  flex-shrink: 0;
}
.ckmh-teammates__dot[data-region='heart'] {
  background: var(--heart);
}
.ckmh-teammates__dot[data-region='kidney'] {
  background: var(--kidney);
}
.ckmh-teammates__dot[data-region='metabolic'] {
  background: var(--metabolic);
}

.ckmh-teammates__name {
  flex: 1;
}

.ckmh-teammates__chevron {
  font-size: 1.2rem;
  color: var(--ink-faint);
  font-weight: 400;
  width: 1rem;
  text-align: center;
}

.ckmh-teammates__what {
  font-family: inherit;
  font-weight: 400;
  font-size: 0.95rem;
  line-height: 1.5;
  color: var(--ink-soft);
  margin: 0.5rem 0.25rem 0.25rem 0.25rem;
  padding: 0.65rem 0.9rem;
  background: var(--paper-alt);
  border-radius: 0.5rem;
}

.ckmh-teammates-expand-enter-active,
.ckmh-teammates-expand-leave-active {
  transition:
    opacity 250ms ease,
    transform 250ms ease,
    max-height 280ms ease;
  overflow: hidden;
}
.ckmh-teammates-expand-enter-from,
.ckmh-teammates-expand-leave-to {
  opacity: 0;
  transform: translateY(-4px);
  max-height: 0;
}
.ckmh-teammates-expand-enter-to,
.ckmh-teammates-expand-leave-from {
  opacity: 1;
  max-height: 12rem;
}

/* ── Mobile carousel (< 800px) ────────────────────
   Scenes become a horizontal scroll-snap track: swipe (or the prev/next
   buttons / dots) moves between full-width slides. The Venn stays fixed in
   the stage behind the slides and morphs (via JS reading scrollLeft) as the
   active slide changes. */
@media (max-width: 799px) {
  /* Single viewport tall — no vertical page scroll; movement is horizontal. */
  .ckmh {
    height: 100vh;
    height: 100svh;
  }

  /* The scroll-snap track fills the stage, above the Venn (z-index 1). */
  .ckmh-scenes {
    display: flex;
    position: absolute;
    inset: 0;
    z-index: 2;
    overflow-x: auto;
    overflow-y: hidden;
    scroll-snap-type: x mandatory;
    scroll-behavior: smooth;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
  }
  .ckmh-scenes::-webkit-scrollbar {
    display: none;
  }

  /* Each scene is a full-width slide; position:relative so its copy
     (the absolutely-positioned __inner) is contained within the slide. */
  .ckmh-scene {
    position: relative;
    flex: 0 0 100%;
    width: 100%;
    height: 100%;
    min-height: 0;
    padding: 0;
    scroll-snap-align: start;
    scroll-snap-stop: always;
  }

  /* The scaffold stub isn't a real scene — keep it out of the carousel. */
  .ckmh-scene--stub {
    display: none;
  }

  /* Copy shows on every slide (no scroll-driven stagger) so it reads while
     swiping; long copy scrolls within its own slide. The readable card is
     persistent on every slide (not just the active one). */
  .ckmh-scene .ckmh-scene__inner {
    overflow-y: auto;
    background: rgba(255, 255, 255, 0.92);
    backdrop-filter: blur(6px);
    -webkit-backdrop-filter: blur(6px);
    border-radius: 1rem;
    box-shadow: 0 -2px 24px rgba(0, 0, 0, 0.08);
  }
  .ckmh-scene .ckmh-scene__inner > * {
    opacity: 1;
    transform: none;
    transition: opacity 0.2s ease;
  }

  /* Navigation is horizontal here, so the Continue arrow points right. */
  .ckmh-cue__arrow {
    transform: rotate(-90deg);
  }

  /* Persona selector: top-align (not vertically centered) with comfortable top
     padding, so the copy is visible immediately instead of sitting below the
     fold under the site header. */
  .ckmh-selector {
    align-items: flex-start;
    padding-top: clamp(2rem, 10vh, 5rem);
  }
}

/* ── Desktop layout (≥ 800px) ─────────────────────
   Switch from stacked (Venn top / text bottom) to side-by-side
   (text left / Venn right). This is the editorial-scrollytelling
   layout: a fixed visual pane on the right, copy that scrolls
   through fixed positions on the left. */
@media (min-width: 800px) {
  /* Venn moves from top zone (full width, 55vh) to right pane
     (full height, 50vw). */
  .ckmh-venn {
    top: 0;
    bottom: 0;
    left: auto;
    right: 0;
    width: 50vw;
    height: 100vh;
    height: 100svh;
  }

  .ckmh-venn__svg {
    width: min(80%, 540px);
    max-height: 80%;
  }

  /* Take-action illustration moves to the right pane, matching the Venn.
     left:50vw + right:0 + margin:auto centers it within the right half. */
  .ckmh-le8 {
    top: 50%;
    bottom: auto;
    left: 50vw;
    right: 0;
    transform: translateY(-50%);
    width: min(40vw, 460px);
    height: auto;
    max-height: 80svh;
    margin: 0 auto;
  }

  /* Scene copy lives in the left pane, vertically centered for the
     editorial caption feel. Mobile's bottom-anchored layout is replaced. */
  .ckmh-scene__inner {
    position: absolute;
    top: 50%;
    left: 0;
    right: 50vw;
    bottom: auto;
    transform: translateY(-50%);
    width: 50vw;
    max-width: none;
    max-height: none;
    margin: 0;
    padding: 0 0 0 max(30px, calc(50vw - 645px));
  }

  /* No "sheet" card on desktop — copy sits in the open left pane. */
  .ckmh-scene.is-active .ckmh-scene__inner {
    background: none;
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
    border-radius: 0;
    box-shadow: none;
  }

  /* takeAction — copy sits in the left pane like other Venn scenes (the LE8
     graphic fills the right pane). Anchored top/bottom with internal scroll
     because the habit grid is taller than a centered caption. */
  .ckmh-scene--take-action .ckmh-scene__inner {
    top: clamp(2rem, 8vh, 4rem);
    bottom: clamp(3rem, 8vh, 5rem);
    transform: none;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }

  /* cta — the base desktop .ckmh-scene__inner rule already provides the
     left-pane layout (position:absolute; top:50%; left:0; right:50vw;
     transform:translateY(-50%)).  No override needed; Venn fills the right pane. */

  /* Persona switcher — move to bottom-left so it doesn't sit over the Venn pane */
  .ckmh-persona-switch {
    right: auto;
    left: clamp(0.75rem, 2vw, 1.25rem);
  }

  /* Progress arrows return to the compact desktop size (larger on mobile). */
  .ckmh-progress__arrow {
    width: 24px;
    height: 24px;
    font-size: 1.1rem;
  }

  /* Guess scenes — Venn is hidden, so center content across full viewport. */
  .ckmh-scene--guess .ckmh-scene__inner,
  .ckmh-scene--guess-stats .ckmh-scene__inner {
    top: 50%;
    bottom: auto;
    left: 50%;
    right: auto;
    transform: translate(-50%, -50%);
    width: 100%;
    max-width: 38rem;
    max-height: none;
    padding: 0 clamp(2rem, 5vw, 4rem);
  }

  .ckmh-scene--guess .ckmh-scene__inner > *,
  .ckmh-scene--guess-stats .ckmh-scene__inner > * {
    margin-left: 0;
    margin-right: 0;
  }
}

/* ── Progress nav (carousel-style) ────────────────
   Prev arrow · dot buttons · next arrow
   2. ckmh-stat-dots: a row of 10 dots used to visualize the "9 in 10" stat. */

.ckmh-progress {
  position: absolute;
  bottom: clamp(0.85rem, 6vh, 2.5rem);
  left: 50%;
  transform: translateX(-50%);
  z-index: 30;
  display: flex;
  align-items: center;
  gap: 8px;
}

.ckmh-progress__arrow {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 1px solid var(--ink-faint);
  background: transparent;
  color: var(--ink);
  font-size: 1.75rem;
  line-height: 1;
  cursor: pointer;
  opacity: 0.55;
  transition:
    opacity 200ms ease,
    background 200ms ease,
    border-color 200ms ease;
  padding: 0;
  background: white;
}

.ckmh-progress__arrow:hover:not(:disabled) {
  opacity: 1;
}

.ckmh-progress__arrow:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
  opacity: 1;
}

.ckmh-progress__arrow:disabled {
  opacity: 0.2;
  cursor: default;
}

.ckmh-progress__list {
  display: flex;
  align-items: center;
  gap: 7px;
  list-style: none;
  margin: 0;
  padding: 0;
}

.ckmh-progress__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  transition: transform 350ms cubic-bezier(0.34, 1.56, 0.64, 1);
}

.ckmh-progress__dot-btn {
  display: block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  border: 1px solid var(--ink-faint);
  background: transparent;
  cursor: pointer;
  padding: 0;
  opacity: 0.55;
  /* Enlarge the tap target without affecting layout */
  position: relative;
  transition:
    background 350ms ease,
    border-color 350ms ease,
    opacity 350ms ease;
}

.ckmh-progress__dot-btn::before {
  content: '';
  position: absolute;
  inset: -9px;
}

.ckmh-progress__dot-btn:hover {
  opacity: 1;
  border-color: var(--ink);
}

.ckmh-progress__dot-btn:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 4px;
  opacity: 1;
}

.ckmh-progress__dot.is-visited .ckmh-progress__dot-btn {
  background: var(--ink-faint);
  border-color: var(--ink-faint);
  opacity: 0.55;
}

.ckmh-progress__dot.is-current {
  transform: scale(1.5);
}

.ckmh-progress__dot.is-current .ckmh-progress__dot-btn {
  background: var(--accent);
  border-color: var(--accent);
  opacity: 1;
}

/* Color backdrop wash — three soft radial gradients using the heart, kidney,
   and metabolic brand colors. Lives behind everything (z-index 0) and only
   shows on its scene. Creates an atmospheric, warm opening. */
.ckmh-bg-tint {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  opacity: 0;
  background:
    radial-gradient(circle at 78% 22%, rgba(193, 14, 33, 0.18), transparent 55%),
    radial-gradient(circle at 25% 75%, rgba(226, 165, 43, 0.14), transparent 55%),
    radial-gradient(circle at 88% 82%, rgba(10, 92, 138, 0.12), transparent 50%);
  transition: opacity 800ms cubic-bezier(0.2, 0.65, 0.3, 1);
}

.ckmh-bg-tint {
  opacity: 1;
}

/* Stat visualization for the post-reveal "9 in 10" cascade */
.ckmh-stat-dots {
  list-style: none;
  display: flex;
  gap: 7px;
  margin: 0 0 1rem;
  padding: 0;
}

.ckmh-stat-dots__dot {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: transparent;
  border: 1.5px solid var(--ink-faint);
  opacity: 0.55;
  transition:
    background 400ms ease,
    border-color 400ms ease,
    opacity 400ms ease;
}

.ckmh-stat-dots__dot.is-filled {
  background: var(--accent);
  border-color: var(--accent);
  opacity: 1;
}

/* ── Reduced motion ───────────────────────────── */
@media (prefers-reduced-motion: reduce) {
  /* Selector entrance animations */
  .ckmh-selector__option,
  .ckmh-selector__headline,
  .ckmh-selector__body,
  .ckmh-selector .ckmh-overline {
    animation: none !important;
  }

  /* Teammate accordion */
  .ckmh-teammates-expand-enter-active,
  .ckmh-teammates-expand-leave-active {
    transition: none !important;
  }

  /* Venn diagram transitions (scale, opacity, position) */
  .ckmh-venn {
    transition: none !important;
  }
  .ckmh-venn__svg > g {
    transition: none !important;
  }
  .venn-icon {
    transition: none !important;
  }

  /* Connector traveling dots — stop looping animation */
  .connector-active--hk .venn-connector--hk .venn-connector__dot,
  .connector-active--hm .venn-connector--hm .venn-connector__dot,
  .connector-active--km .venn-connector--km .venn-connector__dot,
  .connector-active--hk .venn-connector--hk .venn-connector__dot--b,
  .connector-active--hm .venn-connector--hm .venn-connector__dot--b,
  .connector-active--km .venn-connector--km .venn-connector__dot--b,
  .connector-active--hk .venn-connector--hk .venn-connector__dot--return,
  .connector-active--hm .venn-connector--hm .venn-connector__dot--return,
  .connector-active--km .venn-connector--km .venn-connector__dot--return,
  .connector-active--hk .venn-connector--hk .venn-connector__dot--return-b,
  .connector-active--hm .venn-connector--hm .venn-connector__dot--return-b,
  .connector-active--km .venn-connector--km .venn-connector__dot--return-b {
    animation: none !important;
  }

  /* Scene content entry/exit transitions */
  .ckmh-scene .ckmh-scene__inner > * {
    transition: none !important;
    opacity: 1 !important;
    transform: none !important;
  }
  .ckmh-scene.is-active .ckmh-scene__inner > * {
    transition: none !important;
  }

  /* Stat-reveal cross-fade */
  .ckmh-guess-swap-enter-active,
  .ckmh-guess-swap-leave-active {
    transition: none !important;
  }
  /* Rise animations on guess stats */
  .ckmh-guess__big-stat,
  .ckmh-guess__answer-line,
  .ckmh-guess__answer-sub,
  .ckmh-guess__more-stat,
  .ckmh-guess__closing {
    animation: none !important;
  }

  /* Shift message fade-in */
  .ckmh-shift__message {
    transition: none !important;
  }

  /* Habit detail slide-in */
  .ckmh-habit-detail-enter-active,
  .ckmh-habit-detail-leave-active {
    transition: none !important;
  }

  /* Selector fade-out on dismiss */
  .ckmh-selector-fade-leave-active {
    transition: none !important;
  }
}
</style>
