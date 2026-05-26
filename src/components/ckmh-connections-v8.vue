<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import { gsap } from 'gsap'
import {
  PERSONAS,
  PERSONA_ORDER,
  v8Content,
  readPersonaCookie,
  writePersonaCookie,
} from '../data/ckmh-v8-content.js'

defineProps({
  ckmhData: { type: Object, required: false, default: null },
})

const content = v8Content

// ── Persona state ──
const persona = ref(null)
const personaIsSet = computed(() => persona.value !== null)

function selectPersona(id) {
  if (!PERSONA_ORDER.includes(id)) return
  persona.value = id
  writePersonaCookie(id)
}

function openPersonaSwitcher() {
  persona.value = null
}

function scrollToNextScene() {
  const currentIdx = SCENE_ORDER.indexOf(activeSceneKey.value)
  if (currentIdx === -1 || currentIdx >= SCENE_ORDER.length - 1) return
  const nextKey = SCENE_ORDER[currentIdx + 1]
  const sceneRefMap = {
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
    stagesTimeline: stagesTimelineScene,
    takeAction: takeActionScene,
    cta: ctaScene,
  }
  const el = sceneRefMap[nextKey]?.value
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

const welcomeForPersona = computed(
  () => content.oneBody.welcome[persona.value] || content.oneBody.welcome.novice,
)

const ctaForPersona = computed(
  () => content.cta.byPersona[persona.value] || content.cta.byPersona.novice,
)

// ── Scene 8g: Stages timeline ──
const activeTimelineStage = ref('stage0')
const activeTimelineStageIndex = computed(() =>
  content.stagesTimeline.stages.findIndex((s) => s.id === activeTimelineStage.value),
)
const activeTimelineStageData = computed(
  () => content.stagesTimeline.stages.find((s) => s.id === activeTimelineStage.value) ?? null,
)
function selectTimelineStage(id) {
  activeTimelineStage.value = id
}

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

// ── Persistent Venn refs ──
const vennEl = ref(null)
const heartFill = ref(null)
const kidneyFill = ref(null)
const metabolicFill = ref(null)
const heartG = ref(null)
const kidneyG = ref(null)
const metabolicG = ref(null)
const threadHK = ref(null)
const threadHM = ref(null)
const threadKM = ref(null)
const heartLabel = ref(null)
const kidneyLabel = ref(null)
const metabolicLabel = ref(null)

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
const stagesTimelineScene = ref(null)
const hkScene = ref(null)
const hmScene = ref(null)
const kmScene = ref(null)
const shiftScene = ref(null)
const shiftMessageWarn = ref(null)
const shiftMessageHope = ref(null)
const takeActionScene = ref(null)
const ctaScene = ref(null)

const FILL_BRIGHT = 0.55
const FILL_DIM = 0.18
const FILL_FAINT = 0.1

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
  'stagesTimeline',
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
// fills: { heart, kidney, metabolic } opacities; threads: { hk, hm, km } opacities
const THREAD_FOCUS = 0.85
const THREAD_BG = 0.4

// Venn lives in the top stage zone (top 55vh of viewport, fixed). All
// transforms here are relative to the pane's natural center — y/x offsets
// only used for the takeAction "corner badge" state. Hero scales are
// tuned to fit within the pane.
const VENN_STATES = {
  oneBody: {
    // Hero-scale preview of the diagram-to-come, breathing with life.
    // Full size makes it feel like the centerpiece while the breath
    // animation provides the storytelling motion.
    scale: 1.1,
    x: 0,
    y: 0,
    fills: { heart: FILL_DIM, kidney: FILL_DIM, metabolic: FILL_DIM },
    threads: { hk: 0.3, hm: 0.3, km: 0.3 },
    labels: { heart: 0, kidney: 0, metabolic: 0 },
  },
  teammates: {
    // Diagram is the interactive surface — the user taps a teammate name and
    // its circle (and label) lights up. Big enough to be the focal element of
    // the right pane. Default fills DIM so any region can stand out on tap.
    scale: 0.9,
    x: 0,
    y: 0,
    fills: { heart: FILL_DIM, kidney: FILL_DIM, metabolic: FILL_DIM },
    threads: { hk: 0, hm: 0, km: 0 },
    labels: { heart: 0, kidney: 0, metabolic: 0 },
  },
  guess: {
    scale: 0.6,
    x: 0,
    y: 0,
    fills: { heart: 0, kidney: 0, metabolic: 0 },
    threads: { hk: 0, hm: 0, km: 0 },
    labels: { heart: 0, kidney: 0, metabolic: 0 },
  },
  guessStats: {
    scale: 0.6,
    x: 0,
    y: 0,
    fills: { heart: 0, kidney: 0, metabolic: 0 },
    threads: { hk: 0, hm: 0, km: 0 },
    labels: { heart: 0, kidney: 0, metabolic: 0 },
  },
  vennIntro: {
    // Hero moment — fills the upper stage, all threads bright, all labels on
    scale: 1.0,
    x: 0,
    y: 0,
    fills: { heart: FILL_BRIGHT, kidney: FILL_BRIGHT, metabolic: FILL_BRIGHT },
    threads: { hk: THREAD_FOCUS, hm: THREAD_FOCUS, km: THREAD_FOCUS },
    labels: { heart: 1, kidney: 1, metabolic: 1 },
  },
  hk: {
    scale: 0.88,
    x: 0,
    y: 0,
    fills: { heart: FILL_BRIGHT, kidney: FILL_BRIGHT, metabolic: FILL_DIM },
    threads: { hk: THREAD_FOCUS, hm: 0, km: 0 },
    labels: { heart: 1, kidney: 1, metabolic: 0 },
  },
  hm: {
    scale: 0.88,
    x: 0,
    y: 0,
    fills: { heart: FILL_BRIGHT, kidney: FILL_DIM, metabolic: FILL_BRIGHT },
    threads: { hk: THREAD_BG, hm: THREAD_FOCUS, km: 0 },
    labels: { heart: 1, kidney: 0, metabolic: 1 },
  },
  km: {
    scale: 0.88,
    x: 0,
    y: 0,
    fills: { heart: FILL_DIM, kidney: FILL_BRIGHT, metabolic: FILL_BRIGHT },
    threads: { hk: THREAD_BG, hm: THREAD_BG, km: THREAD_FOCUS },
    labels: { heart: 0, kidney: 1, metabolic: 1 },
  },
  shift: {
    // Full Venn presence — sub-timeline runs the dim/recover separately
    scale: 0.85,
    x: 0,
    y: 0,
    fills: { heart: FILL_BRIGHT, kidney: FILL_BRIGHT, metabolic: FILL_BRIGHT },
    threads: { hk: THREAD_FOCUS, hm: THREAD_FOCUS, km: THREAD_FOCUS },
    labels: { heart: 0, kidney: 0, metabolic: 0 },
  },
  // CKM Stages — Venn progressively lights up as systems get involved
  ckmStagesIntro: {
    scale: 0.75,
    x: 0,
    y: 0,
    fills: { heart: FILL_DIM, kidney: FILL_DIM, metabolic: FILL_DIM },
    threads: { hk: 0, hm: 0, km: 0 },
    labels: { heart: 0, kidney: 0, metabolic: 0 },
  },
  ckmStage0: {
    scale: 0.75,
    x: 0,
    y: 0,
    fills: { heart: FILL_FAINT, kidney: FILL_FAINT, metabolic: FILL_FAINT },
    threads: { hk: 0, hm: 0, km: 0 },
    labels: { heart: 0, kidney: 0, metabolic: 0 },
  },
  ckmStage1: {
    scale: 0.75,
    x: 0,
    y: 0,
    fills: { heart: FILL_DIM, kidney: FILL_DIM, metabolic: FILL_BRIGHT },
    threads: { hk: 0, hm: 0, km: 0 },
    labels: { heart: 0, kidney: 0, metabolic: 1 },
  },
  ckmStage2: {
    scale: 0.75,
    x: 0,
    y: 0,
    fills: { heart: FILL_DIM, kidney: FILL_BRIGHT, metabolic: FILL_BRIGHT },
    threads: { hk: 0, hm: THREAD_BG, km: THREAD_FOCUS },
    labels: { heart: 0, kidney: 1, metabolic: 1 },
  },
  ckmStage3: {
    scale: 0.75,
    x: 0,
    y: 0,
    fills: { heart: FILL_BRIGHT, kidney: FILL_BRIGHT, metabolic: FILL_BRIGHT },
    threads: { hk: THREAD_FOCUS, hm: THREAD_FOCUS, km: THREAD_FOCUS },
    labels: { heart: 1, kidney: 1, metabolic: 1 },
  },
  ckmStage4: {
    scale: 0.75,
    x: 0,
    y: 0,
    fills: { heart: FILL_BRIGHT, kidney: FILL_BRIGHT, metabolic: FILL_BRIGHT },
    threads: { hk: THREAD_FOCUS, hm: THREAD_FOCUS, km: THREAD_FOCUS },
    labels: { heart: 1, kidney: 1, metabolic: 1 },
  },
  stagesTimeline: {
    // Venn hidden — the nested stage diagram is the entire focus of this beat.
    scale: 0.5,
    x: 0,
    y: 0,
    fills: { heart: 0, kidney: 0, metabolic: 0 },
    threads: { hk: 0, hm: 0, km: 0 },
    labels: { heart: 0, kidney: 0, metabolic: 0 },
  },
  takeAction: {
    // Venn ducks out — the eight habits are the entire focus of this beat.
    // Returns at full strength on the closing CTA scene.
    scale: 0.5,
    x: 0,
    y: 0,
    fills: { heart: 0, kidney: 0, metabolic: 0 },
    threads: { hk: 0, hm: 0, km: 0 },
    labels: { heart: 0, kidney: 0, metabolic: 0 },
  },
  cta: {
    // Earned closing — the Venn returns to full hero presence with all
    // three regions saturated, threads bright, and labels on. The whole
    // diagram is the "you've made the connection" payoff for the reader.
    scale: 1.0,
    x: 0,
    y: 0,
    fills: { heart: FILL_BRIGHT, kidney: FILL_BRIGHT, metabolic: FILL_BRIGHT },
    threads: { hk: THREAD_FOCUS, hm: THREAD_FOCUS, km: THREAD_FOCUS },
    labels: { heart: 1, kidney: 1, metabolic: 1 },
  },
  stub: {
    scale: 0.45,
    x: 0,
    y: 0,
    fills: { heart: FILL_DIM, kidney: FILL_DIM, metabolic: FILL_DIM },
    threads: { hk: 0, hm: 0, km: 0 },
    labels: { heart: 0, kidney: 0, metabolic: 0 },
  },
}

function applyVennState(stateKey, animate = true) {
  const s = VENN_STATES[stateKey]
  if (!s || !vennEl.value) return
  const dur = animate ? 0.9 : 0
  const ease = 'power2.inOut'
  gsap.to(vennEl.value, {
    scale: s.scale,
    x: s.x,
    y: s.y,
    duration: dur,
    ease,
  })
  // Scene-driven fills always win on scene change. (The teammates scene's
  // per-tap brightenRegion still works within that scene because it doesn't
  // trigger a scene change — applyVennState only fires when activeSceneKey
  // changes, not on every tap.)
  gsap.to(heartFill.value, { fillOpacity: s.fills.heart, duration: dur, ease })
  gsap.to(kidneyFill.value, { fillOpacity: s.fills.kidney, duration: dur, ease })
  gsap.to(metabolicFill.value, { fillOpacity: s.fills.metabolic, duration: dur, ease })
  gsap.to(threadHK.value, { opacity: s.threads.hk, duration: dur, ease })
  gsap.to(threadHM.value, { opacity: s.threads.hm, duration: dur, ease })
  gsap.to(threadKM.value, { opacity: s.threads.km, duration: dur, ease })
  // Region labels — only visible during the Venn intro and the three connection
  // beats (and only the labels for the regions being discussed in each beat)
  gsap.to(heartLabel.value, { opacity: s.labels.heart, duration: dur, ease })
  gsap.to(kidneyLabel.value, { opacity: s.labels.kidney, duration: dur, ease })
  gsap.to(metabolicLabel.value, { opacity: s.labels.metabolic, duration: dur, ease })
}

function brightenRegion(regionId) {
  const fillRefs = {
    heart: heartFill.value,
    kidney: kidneyFill.value,
    metabolic: metabolicFill.value,
  }
  const labelRefs = {
    heart: heartLabel.value,
    kidney: kidneyLabel.value,
    metabolic: metabolicLabel.value,
  }
  const others = Object.keys(fillRefs).filter((k) => k !== regionId)

  const target = fillRefs[regionId]
  if (!target) return
  gsap.to(target, { fillOpacity: FILL_BRIGHT, duration: 0.6, ease: 'power2.out' })
  gsap.to(labelRefs[regionId], { opacity: 1, duration: 0.6, ease: 'power2.out' })
  others.forEach((k) => {
    gsap.to(fillRefs[k], { fillOpacity: FILL_DIM, duration: 0.6, ease: 'power2.out' })
    gsap.to(labelRefs[k], { opacity: 0, duration: 0.6, ease: 'power2.out' })
  })
}

function resetRegions() {
  ;[heartFill.value, kidneyFill.value, metabolicFill.value].forEach((el) => {
    if (el) gsap.to(el, { fillOpacity: FILL_DIM, duration: 0.6, ease: 'power2.out' })
  })
  ;[heartLabel.value, kidneyLabel.value, metabolicLabel.value].forEach((el) => {
    if (el) gsap.to(el, { opacity: 0, duration: 0.6, ease: 'power2.out' })
  })
}

// When a teammate is closed (no openTeammate), reset to faint baseline
watch(openTeammate, (newVal) => {
  if (newVal === null) resetRegions()
})

// ── oneBody breathing animation ─────────────────
// A 3-phase looping timeline for the opening Venn:
//   1. Each circle cycles independently, in offset stagger.
//   2. All three saturate together to a stronger peak.
//   3. All three desaturate back down together.
//   ↻ Loop.
// Total cycle ≈ 11s. Stops when the scene changes; per-scene fills
// are restored by the next applyVennState call.
let breathTimeline = null
const BREATH_PEAK_INDIVIDUAL = 0.5
const BREATH_PEAK_ALL = 0.65 // higher peak when all three saturate together
const BREATH_INDIVIDUAL_DUR = 1.6 // half-cycle of each individual swell
const BREATH_INDIVIDUAL_STAGGER = 1.1 // delay between each circle's start
const BREATH_SYNTH_DUR = 2.2 // duration of the all-rise / all-dim phases

function startOneBodyBreath() {
  stopOneBodyBreath()
  if (!heartFill.value) return

  const fills = [heartFill.value, kidneyFill.value, metabolicFill.value]
  const tl = gsap.timeline({ repeat: -1 })

  // Phase 1: each circle does one full swell (dim → peak → dim), staggered.
  fills.forEach((el, j) => {
    tl.fromTo(
      el,
      { fillOpacity: FILL_DIM },
      {
        fillOpacity: BREATH_PEAK_INDIVIDUAL,
        duration: BREATH_INDIVIDUAL_DUR,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: 1, // up + down = one full swell
      },
      j * BREATH_INDIVIDUAL_STAGGER,
    )
  })

  // Phase 2: all three rise together to a stronger collective peak.
  // Anchored to start after the last individual swell finishes.
  const phase2Start = (fills.length - 1) * BREATH_INDIVIDUAL_STAGGER + BREATH_INDIVIDUAL_DUR * 2
  tl.to(
    fills,
    {
      fillOpacity: BREATH_PEAK_ALL,
      duration: BREATH_SYNTH_DUR,
      ease: 'sine.inOut',
    },
    phase2Start + 0.4, // small held-breath pause before the collective rise
  )

  // Phase 3: all three desaturate together back to dim.
  tl.to(fills, {
    fillOpacity: FILL_DIM,
    duration: BREATH_SYNTH_DUR,
    ease: 'sine.inOut',
  })

  breathTimeline = tl
}

function stopOneBodyBreath() {
  if (breathTimeline) {
    breathTimeline.kill()
    breathTimeline = null
  }
}

// ── Shift scene: dim/recover sub-timeline ──
const shiftPlayed = ref(false)

function playShift() {
  if (shiftPlayed.value) return
  shiftPlayed.value = true

  const fills = [heartFill.value, kidneyFill.value, metabolicFill.value]
  const threads = [threadHK.value, threadHM.value, threadKM.value]
  if (!vennEl.value || !fills[0]) return

  const tl = gsap.timeline()
  // Phase A: dim — fade fills + threads, but DO NOT desaturate (keeps the
  // AHA red/blue/gold recognizable; just less present)
  tl.to(fills, { fillOpacity: FILL_FAINT, duration: 1.8, ease: 'power2.in' }, 0)
    .to(threads, { opacity: 0.18, duration: 1.8, ease: 'power2.in' }, 0)
    .to(shiftMessageWarn.value, { opacity: 1, y: 0, duration: 0.6, ease: 'power2.out' }, 0.4)
    // Pause
    .to({}, { duration: 0.5 })
    // Phase B: recover
    .to(shiftMessageWarn.value, { opacity: 0, y: -8, duration: 0.4, ease: 'power2.in' }, '>')
    .to(fills, { fillOpacity: FILL_BRIGHT, duration: 1.6, ease: 'power3.out' }, '>')
    .to(threads, { opacity: THREAD_FOCUS, duration: 1.6, ease: 'power3.out' }, '<')
    .to(shiftMessageHope.value, { opacity: 1, y: 0, duration: 0.6, ease: 'power2.out' }, '<+0.3')
}

// Simple scroll-position-to-scene-key mapping. Each scene is 100vh tall.
// Scroll handler reads window.scrollY, divides by viewport height, maps to scene key.
const activeSceneKey = ref(null)
let scrollHandler = null

function getCurrentSceneKey() {
  const scenes = [
    { el: oneBodyScene.value, key: 'oneBody' },
    { el: teammatesScene.value, key: 'teammates' },
    { el: guessScene.value, key: 'guess' },
    { el: guessStatsScene.value, key: 'guessStats' },
    { el: vennIntroScene.value, key: 'vennIntro' },
    { el: hkScene.value, key: 'hk' },
    { el: hmScene.value, key: 'hm' },
    { el: kmScene.value, key: 'km' },
    { el: shiftScene.value, key: 'shift' },
    { el: ckmStagesIntroScene.value, key: 'ckmStagesIntro' },
    { el: ckmStage0Scene.value, key: 'ckmStage0' },
    { el: ckmStage1Scene.value, key: 'ckmStage1' },
    { el: ckmStage2Scene.value, key: 'ckmStage2' },
    { el: ckmStage3Scene.value, key: 'ckmStage3' },
    { el: ckmStage4Scene.value, key: 'ckmStage4' },
    { el: stagesTimelineScene.value, key: 'stagesTimeline' },
    { el: takeActionScene.value, key: 'takeAction' },
    { el: ctaScene.value, key: 'cta' },
    { el: stubScene.value, key: 'stub' },
  ]
  // Find which scene's center is closest to viewport center
  const viewportCenter = window.scrollY + window.innerHeight / 2
  let best = null
  let bestDist = Infinity
  scenes.forEach((s) => {
    if (!s.el) return
    const top = s.el.offsetTop
    const center = top + s.el.offsetHeight / 2
    const dist = Math.abs(center - viewportCenter)
    if (dist < bestDist) {
      bestDist = dist
      best = s.key
    }
  })
  return best || 'oneBody'
}

function onScroll() {
  const key = getCurrentSceneKey()
  if (key !== activeSceneKey.value) {
    const prevKey = activeSceneKey.value
    activeSceneKey.value = key
    // Stop the breath BEFORE applying the new state so its tweens don't
    // race against applyVennState's fillOpacity tweens for the next scene.
    if (prevKey === 'oneBody' && key !== 'oneBody') stopOneBodyBreath()
    applyVennState(key)
    if (key === 'shift') playShift()
    if (key === 'oneBody') startOneBodyBreath()
  }
}

function setupSceneObserver() {
  if (!oneBodyScene.value) return

  // Initial Venn state
  activeSceneKey.value = getCurrentSceneKey()
  applyVennState(activeSceneKey.value, false)
  if (activeSceneKey.value === 'oneBody') startOneBodyBreath()
  else stopOneBodyBreath()

  // Attach scroll listener
  if (scrollHandler) window.removeEventListener('scroll', scrollHandler)
  scrollHandler = onScroll
  window.addEventListener('scroll', scrollHandler, { passive: true })
}

onMounted(() => {
  const saved = readPersonaCookie()
  if (saved)
    persona.value = saved

    // Initial Venn baseline (in case ScrollTriggers are not set up yet, e.g.,
    // user hasn't completed the persona selector)
  ;[heartFill.value, kidneyFill.value, metabolicFill.value].forEach((el) => {
    if (el) gsap.set(el, { fillOpacity: FILL_DIM })
  })
  ;[heartLabel.value, kidneyLabel.value, metabolicLabel.value].forEach((el) => {
    if (el) gsap.set(el, { opacity: 0 })
  })

  // Defer setup to nextTick + RAF so Vue has rendered and layout has settled
  nextTick(() => {
    requestAnimationFrame(() => setupSceneObserver())
  })
})

onBeforeUnmount(() => {
  if (scrollHandler) {
    window.removeEventListener('scroll', scrollHandler)
    scrollHandler = null
  }
  stopOneBodyBreath()
})

// Re-run setup when persona is set (the experience div becomes visible only then)
watch(personaIsSet, (isSet) => {
  if (isSet) {
    nextTick(() => {
      requestAnimationFrame(() => setupSceneObserver())
    })
  }
})
</script>

<template>
  <div class="ckmh" :data-persona="persona">
    <!-- ─── Scene 1: Audience selector overlay ─── -->
    <Transition name="ckmh-selector-fade">
      <div
        v-if="!personaIsSet"
        class="ckmh-selector"
        role="dialog"
        aria-labelledby="ckmh-selector-headline"
        aria-modal="true"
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

      <!-- Scene progress dots — wayfinding indicator at bottom of viewport.
           Echoes the AHA flyer's dotted-pattern motif. -->
      <nav class="ckmh-progress" aria-label="Progress through the experience">
        <ol class="ckmh-progress__list">
          <li
            v-for="(key, j) in SCENE_ORDER"
            :key="key"
            class="ckmh-progress__dot"
            :class="{
              'is-current': j === sceneIndex,
              'is-visited': j < sceneIndex,
            }"
          ></li>
        </ol>
      </nav>

      <!-- Color backdrop — soft multi-toned wash using all three brand
           colors at very low saturation. Fades in only on the opening
           scene to give it a distinct, warm atmosphere before the journey
           transitions to clean white for the rest of the experience. -->
      <div
        class="ckmh-bg-tint"
        :class="{ 'is-shown': activeSceneKey === 'oneBody' }"
        aria-hidden="true"
      ></div>

      <!-- Persistent Venn (fixed in viewport, behind scene content) -->
      <div ref="vennEl" class="ckmh-venn" aria-hidden="true">
        <svg viewBox="0 0 500 500" class="ckmh-venn__svg" preserveAspectRatio="xMidYMid meet">
          <defs>
            <radialGradient id="ckmh-wash-heart" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#c10e21" stop-opacity="0.85" />
              <stop offset="55%" stop-color="#c10e21" stop-opacity="0.55" />
              <stop offset="85%" stop-color="#c10e21" stop-opacity="0.2" />
              <stop offset="100%" stop-color="#c10e21" stop-opacity="0" />
            </radialGradient>
            <radialGradient id="ckmh-wash-kidney" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#0a5c8a" stop-opacity="0.85" />
              <stop offset="55%" stop-color="#0a5c8a" stop-opacity="0.55" />
              <stop offset="85%" stop-color="#0a5c8a" stop-opacity="0.2" />
              <stop offset="100%" stop-color="#0a5c8a" stop-opacity="0" />
            </radialGradient>
            <radialGradient id="ckmh-wash-metabolic" cx="50%" cy="50%" r="50%">
              <!-- Deeper amber and higher opacity stops than the default
                   so the gold reads as saturated as the heart and kidney. -->
              <stop offset="0%" stop-color="#c98014" stop-opacity="1" />
              <stop offset="55%" stop-color="#c98014" stop-opacity="0.7" />
              <stop offset="85%" stop-color="#c98014" stop-opacity="0.25" />
              <stop offset="100%" stop-color="#c98014" stop-opacity="0" />
            </radialGradient>
            <filter id="ckmh-bleed" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur in="SourceGraphic" stdDeviation="3" result="blur" />
              <feTurbulence
                type="fractalNoise"
                baseFrequency="1.4"
                numOctaves="2"
                seed="3"
                result="noise"
              />
              <feDisplacementMap
                in="blur"
                in2="noise"
                scale="6"
                xChannelSelector="R"
                yChannelSelector="G"
              />
            </filter>
          </defs>

          <!-- Threads (drawn between circle centers; opacity managed per scene) -->
          <g class="ckmh-venn__threads">
            <line ref="threadHK" x1="200" y1="225" x2="300" y2="225" class="ckmh-venn__thread" />
            <line ref="threadHM" x1="200" y1="225" x2="250" y2="320" class="ckmh-venn__thread" />
            <line ref="threadKM" x1="300" y1="225" x2="250" y2="320" class="ckmh-venn__thread" />
          </g>

          <g ref="heartG">
            <circle
              ref="heartFill"
              cx="200"
              cy="225"
              r="120"
              fill="url(#ckmh-wash-heart)"
              filter="url(#ckmh-bleed)"
            />
          </g>
          <g ref="kidneyG">
            <circle
              ref="kidneyFill"
              cx="300"
              cy="225"
              r="120"
              fill="url(#ckmh-wash-kidney)"
              filter="url(#ckmh-bleed)"
            />
          </g>
          <g ref="metabolicG">
            <circle
              ref="metabolicFill"
              cx="250"
              cy="320"
              r="120"
              fill="url(#ckmh-wash-metabolic)"
              filter="url(#ckmh-bleed)"
            />
          </g>

          <!-- Region labels — sit outside each circle, color-matched.
               Visibility is scene-driven via gsap (see VENN_STATES.labels). -->
          <g class="ckmh-venn__labels">
            <text
              ref="heartLabel"
              x="125"
              y="78"
              text-anchor="middle"
              class="ckmh-venn__label ckmh-venn__label--heart"
            >
              Heart
            </text>
            <text
              ref="kidneyLabel"
              x="375"
              y="78"
              text-anchor="middle"
              class="ckmh-venn__label ckmh-venn__label--kidney"
            >
              Kidneys
            </text>
            <text
              ref="metabolicLabel"
              x="250"
              y="475"
              text-anchor="middle"
              class="ckmh-venn__label ckmh-venn__label--metabolic"
            >
              Metabolism
            </text>
          </g>
        </svg>
      </div>

      <!-- ─── Scene 2: One body. One system. ─── -->
      <section
        ref="oneBodyScene"
        class="ckmh-scene ckmh-scene--one-body"
        :class="{ 'is-active': activeSceneKey === 'oneBody' }"
      >
        <div class="ckmh-scene__inner">
          <p class="ckmh-overline">{{ content.oneBody.overline }}</p>
          <h2 class="ckmh-headline">{{ content.oneBody.headline }}</h2>
          <p class="ckmh-welcome">{{ welcomeForPersona }}</p>
          <p class="ckmh-body">{{ content.oneBody.body }}</p>
          <button type="button" class="ckmh-cue" @click="scrollToNextScene">Continue ↓</button>
        </div>
      </section>

      <!-- ─── Scene 3: Three teammates (tap-to-explore) ─── -->
      <section
        ref="teammatesScene"
        class="ckmh-scene ckmh-scene--three-teammates"
        :class="{ 'is-active': activeSceneKey === 'teammates' }"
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
                Continue ↓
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
              Continue ↓
            </button>
          </div>
        </div>
      </section>

      <!-- ─── Scene 4.5: Introducing the CKM Venn diagram ─── -->
      <section
        ref="vennIntroScene"
        class="ckmh-scene ckmh-scene--venn-intro"
        :class="{ 'is-active': activeSceneKey === 'vennIntro' }"
      >
        <div class="ckmh-scene__inner ckmh-scene__inner--venn-intro">
          <p class="ckmh-overline">{{ content.vennIntro.overline }}</p>
          <h2 class="ckmh-headline">{{ content.vennIntro.headline }}</h2>
          <p class="ckmh-body">{{ content.vennIntro.body }}</p>
          <button type="button" class="ckmh-cue" @click="scrollToNextScene">Continue ↓</button>
        </div>
      </section>

      <!-- ─── Scenes 5–7: Three connections ─── -->
      <section
        ref="hkScene"
        class="ckmh-scene ckmh-scene--connection"
        data-region="hk"
        :class="{ 'is-active': activeSceneKey === 'hk' }"
      >
        <div class="ckmh-scene__inner ckmh-scene__inner--connection">
          <p class="ckmh-overline">{{ content.connections[0].overline }}</p>
          <h2 class="ckmh-headline">{{ content.connections[0].headline }}</h2>
          <p class="ckmh-body">{{ content.connections[0].body }}</p>
          <button type="button" class="ckmh-cue" @click="scrollToNextScene">Continue ↓</button>
        </div>
      </section>

      <section
        ref="hmScene"
        class="ckmh-scene ckmh-scene--connection"
        data-region="hm"
        :class="{ 'is-active': activeSceneKey === 'hm' }"
      >
        <div class="ckmh-scene__inner ckmh-scene__inner--connection">
          <p class="ckmh-overline">{{ content.connections[1].overline }}</p>
          <h2 class="ckmh-headline">{{ content.connections[1].headline }}</h2>
          <p class="ckmh-body">{{ content.connections[1].body }}</p>
          <button type="button" class="ckmh-cue" @click="scrollToNextScene">Continue ↓</button>
        </div>
      </section>

      <section
        ref="kmScene"
        class="ckmh-scene ckmh-scene--connection"
        data-region="km"
        :class="{ 'is-active': activeSceneKey === 'km' }"
      >
        <div class="ckmh-scene__inner ckmh-scene__inner--connection">
          <p class="ckmh-overline">{{ content.connections[2].overline }}</p>
          <h2 class="ckmh-headline">{{ content.connections[2].headline }}</h2>
          <p class="ckmh-body">{{ content.connections[2].body }}</p>
          <button type="button" class="ckmh-cue" @click="scrollToNextScene">Continue ↓</button>
        </div>
      </section>

      <!-- ─── Scene 8: The shift ─── -->
      <section
        ref="shiftScene"
        class="ckmh-scene ckmh-scene--shift"
        :class="{ 'is-active': activeSceneKey === 'shift' }"
      >
        <div class="ckmh-scene__inner ckmh-scene__inner--shift">
          <p class="ckmh-overline">{{ content.shift.overline }}</p>
          <h2 class="ckmh-headline">{{ content.shift.headline }}</h2>
          <div class="ckmh-shift__messages" aria-live="polite">
            <p ref="shiftMessageWarn" class="ckmh-shift__message ckmh-shift__message--warn">
              {{ content.shift.bodyWarn }}
            </p>
            <p ref="shiftMessageHope" class="ckmh-shift__message ckmh-shift__message--hope">
              {{ content.shift.bodyHope }}
            </p>
          </div>
          <button type="button" class="ckmh-cue" @click="scrollToNextScene">Continue ↓</button>
        </div>
      </section>

      <!-- ─── Scenes 8a–8f: CKM Syndrome Stages ─── -->
      <section
        ref="ckmStagesIntroScene"
        class="ckmh-scene ckmh-scene--ckm-stage"
        :class="{ 'is-active': activeSceneKey === 'ckmStagesIntro' }"
      >
        <div class="ckmh-scene__inner ckmh-scene__inner--ckm-stage">
          <p class="ckmh-overline">{{ content.ckmStages.intro.overline }}</p>
          <h2 class="ckmh-headline">{{ content.ckmStages.intro.headline }}</h2>
          <p class="ckmh-body">{{ content.ckmStages.intro.body }}</p>
          <button type="button" class="ckmh-cue" @click="scrollToNextScene">Continue ↓</button>
        </div>
      </section>

      <section
        ref="ckmStage0Scene"
        class="ckmh-scene ckmh-scene--ckm-stage"
        :class="{ 'is-active': activeSceneKey === 'ckmStage0' }"
      >
        <div class="ckmh-scene__inner ckmh-scene__inner--ckm-stage">
          <p class="ckmh-overline">{{ content.ckmStages.stages[0].overline }}</p>
          <h2 class="ckmh-headline">{{ content.ckmStages.stages[0].headline }}</h2>
          <p class="ckmh-body">{{ content.ckmStages.stages[0].body }}</p>
          <p class="ckmh-stage__what-helps">{{ content.ckmStages.stages[0].whatHelps }}</p>
          <button type="button" class="ckmh-cue" @click="scrollToNextScene">Continue ↓</button>
        </div>
      </section>

      <section
        ref="ckmStage1Scene"
        class="ckmh-scene ckmh-scene--ckm-stage"
        :class="{ 'is-active': activeSceneKey === 'ckmStage1' }"
      >
        <div class="ckmh-scene__inner ckmh-scene__inner--ckm-stage">
          <p class="ckmh-overline">{{ content.ckmStages.stages[1].overline }}</p>
          <h2 class="ckmh-headline">{{ content.ckmStages.stages[1].headline }}</h2>
          <p class="ckmh-body">{{ content.ckmStages.stages[1].body }}</p>
          <p class="ckmh-stage__what-helps">{{ content.ckmStages.stages[1].whatHelps }}</p>
          <button type="button" class="ckmh-cue" @click="scrollToNextScene">Continue ↓</button>
        </div>
      </section>

      <section
        ref="ckmStage2Scene"
        class="ckmh-scene ckmh-scene--ckm-stage"
        :class="{ 'is-active': activeSceneKey === 'ckmStage2' }"
      >
        <div class="ckmh-scene__inner ckmh-scene__inner--ckm-stage">
          <p class="ckmh-overline">{{ content.ckmStages.stages[2].overline }}</p>
          <h2 class="ckmh-headline">{{ content.ckmStages.stages[2].headline }}</h2>
          <p class="ckmh-body">{{ content.ckmStages.stages[2].body }}</p>
          <p class="ckmh-stage__what-helps">{{ content.ckmStages.stages[2].whatHelps }}</p>
          <button type="button" class="ckmh-cue" @click="scrollToNextScene">Continue ↓</button>
        </div>
      </section>

      <section
        ref="ckmStage3Scene"
        class="ckmh-scene ckmh-scene--ckm-stage"
        :class="{ 'is-active': activeSceneKey === 'ckmStage3' }"
      >
        <div class="ckmh-scene__inner ckmh-scene__inner--ckm-stage">
          <p class="ckmh-overline">{{ content.ckmStages.stages[3].overline }}</p>
          <h2 class="ckmh-headline">{{ content.ckmStages.stages[3].headline }}</h2>
          <p class="ckmh-body">{{ content.ckmStages.stages[3].body }}</p>
          <p class="ckmh-stage__what-helps">{{ content.ckmStages.stages[3].whatHelps }}</p>
          <button type="button" class="ckmh-cue" @click="scrollToNextScene">Continue ↓</button>
        </div>
      </section>

      <section
        ref="ckmStage4Scene"
        class="ckmh-scene ckmh-scene--ckm-stage"
        :class="{ 'is-active': activeSceneKey === 'ckmStage4' }"
      >
        <div class="ckmh-scene__inner ckmh-scene__inner--ckm-stage">
          <p class="ckmh-overline">{{ content.ckmStages.stages[4].overline }}</p>
          <h2 class="ckmh-headline">{{ content.ckmStages.stages[4].headline }}</h2>
          <p class="ckmh-body">{{ content.ckmStages.stages[4].body }}</p>
          <p class="ckmh-stage__what-helps">{{ content.ckmStages.stages[4].whatHelps }}</p>
          <p class="ckmh-stage__closing">{{ content.ckmStages.stages[4].closing }}</p>
          <button type="button" class="ckmh-cue" @click="scrollToNextScene">Continue ↓</button>
        </div>
      </section>

      <!-- ─── Scene 8g: Stages timeline (horizontal overview) ─── -->
      <section
        ref="stagesTimelineScene"
        class="ckmh-scene ckmh-scene--stages-timeline"
        :class="{ 'is-active': activeSceneKey === 'stagesTimeline' }"
      >
        <div class="ckmh-scene__inner ckmh-scene__inner--stages-timeline">
          <p class="ckmh-overline">{{ content.stagesTimeline.overline }}</p>
          <h2 class="ckmh-headline">{{ content.stagesTimeline.headline }}</h2>
          <p class="ckmh-body">{{ content.stagesTimeline.body }}</p>

          <!-- Nested oval diagram + detail wrapped together so Transition doesn't shift nth-child -->
          <div class="ckmh-stage-timeline-block">
            <div class="ckmh-nest-wrap">
              <!-- Diagram: rings + dots -->
              <div class="ckmh-nest-diagram" role="group" aria-label="CKM syndrome stages">
                <!-- Rings rendered outermost-first so inner rings paint on top -->
                <div
                  v-for="i in [4, 3, 2, 1]"
                  :key="'ring-' + i"
                  class="ckmh-nest-diagram__ring"
                  :data-stage="i"
                  :class="{ 'is-visible': i <= activeTimelineStageIndex }"
                ></div>
                <!-- Dot buttons -->
                <button
                  v-for="(stage, i) in content.stagesTimeline.stages"
                  :key="stage.id"
                  type="button"
                  class="ckmh-nest-diagram__dot-btn"
                  :data-stage="i"
                  :class="{ 'is-active': activeTimelineStage === stage.id }"
                  :aria-pressed="activeTimelineStage === stage.id"
                  :aria-label="stage.shortLabel"
                  @click="selectTimelineStage(stage.id)"
                ></button>
              </div>
              <!-- Label row aligned with dots -->
              <div class="ckmh-nest-diagram__labels" aria-hidden="true">
                <span
                  v-for="(stage, i) in content.stagesTimeline.stages"
                  :key="'label-' + stage.id"
                  class="ckmh-nest-diagram__label"
                  :class="{ 'is-active': activeTimelineStage === stage.id }"
                  :data-stage="i"
                  >{{ stage.shortLabel }}</span
                >
              </div>
            </div>

            <Transition name="ckmh-stage-detail">
              <div
                v-if="activeTimelineStageData"
                class="ckmh-nest-detail"
                :data-stage="activeTimelineStageIndex"
              >
                <p class="ckmh-nest-detail__stage-number">{{ activeTimelineStageData.stageNumber }}</p>
                <p class="ckmh-nest-detail__headline">{{ activeTimelineStageData.headline }}</p>
                <p class="ckmh-nest-detail__body">{{ activeTimelineStageData.body }}</p>
              </div>
            </Transition>

            <button type="button" class="ckmh-cue" @click="scrollToNextScene">Continue ↓</button>
          </div>
        </div>
      </section>

      <!-- ─── Scene 9: Take Action with interactive habit tiles ─── -->
      <section
        ref="takeActionScene"
        class="ckmh-scene ckmh-scene--take-action"
        :class="{ 'is-active': activeSceneKey === 'takeAction' }"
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
                    >{{ r.label }} ↗</a
                  >
                  <span
                    v-if="r.placeholder"
                    class="ckmh-habits__resource-flag"
                    title="Resource link placeholder — needs AHA validation"
                    >placeholder</span
                  >
                </li>
              </ul>
            </div>
          </Transition>
          <button type="button" class="ckmh-cue" @click="scrollToNextScene">Continue ↓</button>
        </div>
      </section>

      <!-- ─── Scene 10: Closing CTA (persona-tailored) ─── -->
      <section
        ref="ctaScene"
        class="ckmh-scene ckmh-scene--cta"
        :class="{ 'is-active': activeSceneKey === 'cta' }"
      >
        <div class="ckmh-scene__inner ckmh-scene__inner--cta">
          <p class="ckmh-overline ckmh-overline--accent">{{ content.cta.overline }}</p>
          <h2 class="ckmh-headline ckmh-headline--cta">{{ content.cta.headline }}</h2>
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
          <a
            class="ckmh-cta-secondary"
            :href="ctaForPersona.secondary.url"
            target="_blank"
            rel="noopener noreferrer"
          >
            {{ ctaForPersona.secondary.label }}
          </a>
          <p class="ckmh-cta__note" aria-label="Placeholder note">
            <span class="ckmh-habits__resource-flag">placeholder URLs</span>
            CTAs need AHA-validated destinations
          </p>
        </div>
      </section>

      <!-- Stub: end of ckmh narrative (kept as a final scene for spacing) -->
      <section ref="stubScene" class="ckmh-scene ckmh-scene--stub">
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
  </div>
</template>

<style>
.l-header,
.l-footer {
  display: none !important;
}
</style>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Public+Sans:ital,wght@0,300..900;1,300..900&display=swap');

.ckmh {
  --paper: #ffffff;
  --paper-alt: #f7f5f1;
  --ink: #2d2d2d;
  --ink-soft: #555;
  --ink-faint: #888;
  --rule: #e0dcd4;
  --heart: #c10e21;
  --kidney: #0a5c8a;
  --metabolic: #e2a52b;
  --accent: #c10e21;
  --accent-hover: #9c0c1a;

  position: relative;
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
  font-size: clamp(2rem, 8vw, 3.25rem);
  line-height: 1.1;
  letter-spacing: -0.02em;
  margin: 0 0 1.5rem;
  color: var(--ink);
  max-width: 18ch;
}

.ckmh-body {
  font-family: inherit;
  font-weight: 400;
  font-size: clamp(1rem, 2.6vw, 1.125rem);
  line-height: 1.6;
  margin: 0 0 1rem;
  color: var(--ink-soft);
  max-width: 36ch;
}

.ckmh-welcome {
  font-family: inherit;
  font-weight: 600;
  font-size: clamp(1.05rem, 2.7vw, 1.18rem);
  line-height: 1.45;
  color: var(--ink);
  margin: 0 0 1rem;
  max-width: 28ch;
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
  margin: 4rem 0 0;
  transition: color 250ms ease;
}

.ckmh-cue:hover,
.ckmh-cue:focus-visible {
  color: var(--accent);
  outline: none;
}

.ckmh-cue.is-ready {
  color: var(--accent);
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
  max-width: 14ch;
}

.ckmh-selector__body {
  font-family: inherit;
  font-weight: 400;
  font-size: clamp(1.05rem, 2.6vw, 1.18rem);
  line-height: 1.55;
  color: var(--ink-soft);
  margin: 0 0 1.75rem;
  max-width: 36ch;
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
  outline: none;
  border-color: var(--accent);
  box-shadow: 0 0 0 3px rgba(193, 14, 33, 0.18);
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

/* ── DEBUG persona switcher (bottom-right) ──── */
.ckmh-persona-switch {
  position: fixed;
  bottom: clamp(0.75rem, 2vh, 1.25rem);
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
}

.ckmh-persona-switch:hover,
.ckmh-persona-switch:focus-visible {
  opacity: 1;
  border-color: var(--accent);
  color: var(--ink);
  outline: none;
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
  position: relative;
}

/* ── Stage zones ──────────────────────────────────
   The viewport is split into two non-overlapping stage zones:
   - top 55vh: the Venn (always lives here, never crosses below).
   - bottom 45vh: scene copy (always lives here, never crosses above).
   This means the Venn and text can't visually overlap, so the
   choreography reads as "one stage, two performers." */
.ckmh-venn {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: 55vh;
  height: 55svh;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  z-index: 1;
  will-change: transform;
}

.ckmh-venn__svg {
  width: min(72vw, 460px);
  aspect-ratio: 1 / 1;
  height: auto;
  max-height: 92%;
}

.ckmh-venn__threads {
  pointer-events: none;
}

.ckmh-venn__thread {
  stroke: var(--ink);
  stroke-width: 1.5;
  stroke-linecap: round;
  fill: none;
  opacity: 0;
}

.ckmh-venn__labels {
  pointer-events: none;
}

.ckmh-venn__label {
  font-family: 'Public Sans', sans-serif;
  font-weight: 700;
  font-size: 22px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.ckmh-venn__label--heart {
  fill: var(--heart);
}

.ckmh-venn__label--kidney {
  fill: var(--kidney);
}

.ckmh-venn__label--metabolic {
  fill: var(--metabolic);
}

/* ── Scene base ────────────────────────────────── */
.ckmh-scene {
  position: relative;
  z-index: 2;
  min-height: 100vh;
  min-height: 100svh;
  display: flex;
  flex-direction: column;
  padding: clamp(2rem, 8vw, 4rem) clamp(1.25rem, 5vw, 2.5rem);
  padding-bottom: clamp(4rem, 10vh, 6rem);
}

/* Scene content is anchored to the bottom stage zone of the *viewport*,
   not the scene. This means it never crosses into the Venn pane regardless
   of scene height. All inactive scenes' content stacks here invisibly
   (opacity 0 via the staged-fade rule); only the active scene's content
   is visible and interactive at any moment. */
.ckmh-scene__inner {
  position: fixed;
  bottom: 0;
  left: 50%;
  transform: translateX(-50%);
  width: 100%;
  max-width: 36rem;
  padding: clamp(1.25rem, 4vh, 2.5rem) clamp(1.25rem, 5vw, 2.5rem) clamp(2.5rem, 6vh, 4rem);
  pointer-events: none;
  z-index: 2;
}

.ckmh-scene.is-active .ckmh-scene__inner {
  pointer-events: auto;
}

/* Tall-content scenes flow naturally instead of being fixed-positioned. */
.ckmh-scene--take-action .ckmh-scene__inner,
.ckmh-scene--stages-timeline .ckmh-scene__inner,
.ckmh-scene--cta .ckmh-scene__inner {
  position: relative;
  bottom: auto;
  left: auto;
  transform: none;
  pointer-events: auto;
  padding: 0;
}

/* stagesTimeline + takeAction — Venn is hidden; content sits near the top */
.ckmh-scene--stages-timeline .ckmh-scene__inner,
.ckmh-scene--take-action .ckmh-scene__inner {
  margin-top: clamp(2rem, 7vh, 4rem);
}

/* cta — the closing-hero Venn fills the top stage zone, so push the content
   below it just like the captioned scenes do. */
.ckmh-scene--cta .ckmh-scene__inner {
  margin-top: 56vh;
  margin-top: 56svh;
}

/* Connection scenes (5–7) — sized narrower for headline focus */
.ckmh-scene__inner--connection {
  max-width: 38rem;
}

/* Scene 4.5 — Venn intro: hero moment for the Venn diagram.
   With the split-pane stage, the saturated Venn fills the top zone
   and the copy fills the bottom zone — they no longer compete. */
.ckmh-scene__inner--venn-intro {
  max-width: 38rem;
}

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

/* ── Scene 4: stat reveal ─────────────────────── */
.ckmh-scene--guess .ckmh-scene__inner {
  /* Inner is fixed at viewport bottom; nothing scene-specific needed. */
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
  outline: none;
  box-shadow: 0 0 0 3px rgba(193, 14, 33, 0.28);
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
  max-width: 28ch;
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
  max-width: 32ch;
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
  max-width: 32ch;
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

/* ── Scene 8: shift ───────────────────────────── */
.ckmh-scene--shift .ckmh-scene__inner {
  /* Inner is fixed at viewport bottom; nothing scene-specific needed. */
}

.ckmh-scene__inner--shift {
  max-width: 38rem;
}

.ckmh-shift__messages {
  position: relative;
  width: 100%;
  min-height: 11rem;
  margin: 2.5rem 0 0;
}

.ckmh-shift__message {
  position: absolute;
  inset: 0;
  font-family: inherit;
  font-size: clamp(1.05rem, 2.6vw, 1.18rem);
  line-height: 1.6;
  margin: 0;
  padding-left: 1rem;
  border-left: 3px solid var(--rule);
  opacity: 0;
  transform: translateY(8px);
  max-width: 36ch;
}

.ckmh-shift__message--warn {
  color: #6e3a3f;
}

.ckmh-shift__message--hope {
  color: var(--ink);
  font-weight: 500;
  border-left-color: var(--accent);
}

/* ── Scenes 8a–8f: CKM Syndrome Stages ───────── */
.ckmh-scene__inner--ckm-stage {
  max-width: 38rem;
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
  max-width: 32ch;
  border-left: 3px solid var(--accent);
  padding-left: 0.85rem;
}

/* ── Scene 8g: Stages timeline ───────────────── */
.ckmh-scene__inner--stages-timeline {
  max-width: 42rem;
  margin-left: auto;
  margin-right: auto;
  padding: 0 clamp(1.25rem, 5vw, 2.5rem);
}

.ckmh-stage-timeline-block {
  margin-top: 1.5rem;
}

/* Detail card accent colors */
.ckmh-nest-detail[data-stage='0'] {
  --detail-color: #2e7d44;
}
.ckmh-nest-detail[data-stage='1'] {
  --detail-color: #c9a227;
}
.ckmh-nest-detail[data-stage='2'] {
  --detail-color: #e07a2f;
}
.ckmh-nest-detail[data-stage='3'] {
  --detail-color: #c42b1c;
}
.ckmh-nest-detail[data-stage='4'] {
  --detail-color: #8b0000;
}

/* ── Nested oval diagram ── */
.ckmh-nest-wrap {
  margin: 1.25rem 0 1.5rem;
}

/* Fixed-height zone for rings + dots */
.ckmh-nest-diagram {
  position: relative;
  width: 100%;
  height: 2.25rem;
}

/* Background oval rings — all left-anchored, varying widths.
   Inner rings have higher z-index and cover the inner portion of outer rings,
   leaving each outer ring's color visible only as a right-side band. */
.ckmh-nest-diagram__ring {
  position: absolute;
  top: 0;
  left: 0;
  height: 100%;
  border-radius: 999px;
  pointer-events: none;
  opacity: 0;
  transform: scaleX(0.96);
  transform-origin: left center;
  /* Disappear instantly when no longer active */
  transition:
    opacity 300ms ease,
    transform 300ms ease;
  transition-delay: 0ms;
}

.ckmh-nest-diagram__ring.is-visible {
  opacity: 1;
  transform: none;
}

/* Stagger ring appearance outermost-first so they "unfold" inward */
.ckmh-nest-diagram__ring.is-visible[data-stage='4'] {
  transition-delay: 0ms;
}
.ckmh-nest-diagram__ring.is-visible[data-stage='3'] {
  transition-delay: 60ms;
}
.ckmh-nest-diagram__ring.is-visible[data-stage='2'] {
  transition-delay: 120ms;
}
.ckmh-nest-diagram__ring.is-visible[data-stage='1'] {
  transition-delay: 180ms;
}

/* Ring widths: ring N covers dots 0..N (dot centers at 10%, 30%, 50%, 70%, 90%)
   Each ring's right edge sits 10% past its rightmost dot center. */
.ckmh-nest-diagram__ring[data-stage='1'] {
  width: 40%;
  background: #f5e4a0;
  z-index: 4;
}
.ckmh-nest-diagram__ring[data-stage='2'] {
  width: 60%;
  background: #f2c090;
  outline: 5px solid #f2c090;
  z-index: 3;
}
.ckmh-nest-diagram__ring[data-stage='3'] {
  width: 80%;
  background: #e89080;
  outline: 10px solid #e89080;
  z-index: 2;
}
.ckmh-nest-diagram__ring[data-stage='4'] {
  width: 100%;
  background: #d86060;
  outline: 15px solid #d86060;
  z-index: 1;
}

/* Dot buttons — colored circles, absolutely positioned, above rings */
.ckmh-nest-diagram__dot-btn {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 2rem;
  height: 2rem;
  border-radius: 50%;
  border: 2.5px solid var(--paper);
  background: var(--dot-color);
  cursor: pointer;
  z-index: 10;
  transition:
    transform 250ms cubic-bezier(0.34, 1.56, 0.64, 1),
    box-shadow 200ms ease;
}

.ckmh-nest-diagram__dot-btn:hover {
  transform: translateY(-50%) scale(1.15);
}

.ckmh-nest-diagram__dot-btn.is-active {
  transform: translateY(-50%) scale(1.22);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.22);
}

.ckmh-nest-diagram__dot-btn:focus-visible {
  outline: none;
  box-shadow:
    0 0 0 3px var(--dot-color),
    0 0 0 5px rgba(255, 255, 255, 0.8);
}

/* Dot positions (centered at 10%, 30%, 50%, 70%, 90%) and colors */
.ckmh-nest-diagram__dot-btn[data-stage='0'] {
  --dot-color: #2e7d44;
  left: calc(10% - 1rem);
}
.ckmh-nest-diagram__dot-btn[data-stage='1'] {
  --dot-color: #c9a227;
  left: calc(30% - 1rem);
}
.ckmh-nest-diagram__dot-btn[data-stage='2'] {
  --dot-color: #e07a2f;
  left: calc(50% - 1rem);
}
.ckmh-nest-diagram__dot-btn[data-stage='3'] {
  --dot-color: #c42b1c;
  left: calc(70% - 1rem);
}
.ckmh-nest-diagram__dot-btn[data-stage='4'] {
  --dot-color: #8b0000;
  left: calc(90% - 1rem);
}

/* Label row — 5 equal columns aligned with dot centers */
.ckmh-nest-diagram__labels {
  display: flex;
  margin-top: 20px;
}

.ckmh-nest-diagram__label {
  flex: 1;
  text-align: center;
  font-family: inherit;
  font-weight: 600;
  font-size: 0.7rem;
  line-height: 1.3;
  color: var(--ink-faint);
  transition: color 200ms ease;
}

.ckmh-nest-diagram__label.is-active {
  color: var(--ink);
}

/* Detail panel */
.ckmh-nest-detail {
  margin-top: 0.25rem;
  border-left: 3px solid var(--detail-color, var(--rule));
  padding-left: 1rem;
}

.ckmh-nest-detail__stage-number {
  font-family: inherit;
  font-weight: 700;
  font-size: 0.7rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--detail-color, var(--ink-faint));
  margin: 0 0 0.3rem;
}

.ckmh-nest-detail__headline {
  font-family: inherit;
  font-weight: 700;
  font-size: clamp(0.95rem, 2.4vw, 1.05rem);
  color: var(--detail-color, var(--ink));
  margin: 0 0 0.6rem;
}

.ckmh-nest-detail__body {
  font-family: inherit;
  font-size: clamp(0.9rem, 2.3vw, 1rem);
  line-height: 1.6;
  color: var(--ink-soft);
  margin: 0 0 0.75rem;
}

.ckmh-nest-detail__helps {
  font-family: inherit;
  font-weight: 600;
  font-size: clamp(0.88rem, 2.2vw, 0.97rem);
  line-height: 1.5;
  color: var(--ink);
  margin: 0;
}

.ckmh-stage-detail-enter-active,
.ckmh-stage-detail-leave-active {
  transition:
    opacity 280ms ease,
    transform 280ms ease;
}
.ckmh-stage-detail-enter-from {
  opacity: 0;
  transform: translateY(8px);
}
.ckmh-stage-detail-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

/* ── Scene 9: Take Action ─────────────────────── */
.ckmh-scene--take-action .ckmh-scene__inner {
  margin-top: clamp(2rem, 7vh, 4rem);
}

.ckmh-scene__inner--take-action {
  max-width: 36rem;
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

.ckmh-cta-button:hover,
.ckmh-cta-button:focus-visible {
  transform: translateY(-2px);
  background: var(--accent-hover);
  box-shadow: 0 8px 24px rgba(193, 14, 33, 0.32);
  outline: none;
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

.ckmh-cta__note {
  margin-top: 2rem;
  font-family: inherit;
  font-size: 0.78rem;
  color: var(--ink-faint);
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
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

/* ── Desktop layout (≥ 960px) ─────────────────────
   Switch from stacked (Venn top / text bottom) to side-by-side
   (text left / Venn right). This is the editorial-scrollytelling
   layout: a fixed visual pane on the right, copy that scrolls
   through fixed positions on the left. */
@media (min-width: 960px) {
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

  /* Scene copy lives in the left pane, vertically centered for the
     editorial caption feel. Mobile's bottom-anchored layout is replaced. */
  .ckmh-scene__inner {
    position: fixed;
    top: 50%;
    left: 0;
    right: 50vw;
    bottom: auto;
    transform: translateY(-50%);
    width: auto;
    max-width: none;
    padding: 0 clamp(2rem, 4vw, 4rem) 0 clamp(3rem, 6vw, 6rem);
  }

  /* Inner content stays at a comfortable text measure within the pane,
     anchored toward the right edge of the left pane so it sits closer
     to the Venn. */
  .ckmh-scene__inner > * {
    max-width: 38rem;
    margin-left: auto;
  }

  /* Tall-content scenes: natural-flow layout. cta keeps the left-pane
     constraint so its hero Venn has the right pane. takeAction and
     stagesTimeline have no Venn so their content spans the full viewport. */
  .ckmh-scene--take-action .ckmh-scene__inner,
  .ckmh-scene--stages-timeline .ckmh-scene__inner,
  .ckmh-scene--cta .ckmh-scene__inner {
    position: relative;
    top: auto;
    left: auto;
    right: auto;
    bottom: auto;
    transform: none;
    margin-top: clamp(3rem, 8vh, 6rem);
    padding: 0;
  }

  .ckmh-scene--take-action .ckmh-scene__inner > *,
  .ckmh-scene--stages-timeline .ckmh-scene__inner > *,
  .ckmh-scene--cta .ckmh-scene__inner > * {
    margin-left: 0;
  }

  /* cta keeps left-pane constraint (Venn lives in right pane) */
  .ckmh-scene--cta .ckmh-scene__inner {
    margin-left: clamp(3rem, 6vw, 6rem);
    margin-right: 50vw;
    padding: 0 clamp(2rem, 4vw, 4rem) 0 0;
    max-width: 38rem;
  }

  /* takeAction + stagesTimeline: no Venn — content centers on full viewport */
  .ckmh-scene--take-action .ckmh-scene__inner,
  .ckmh-scene--stages-timeline .ckmh-scene__inner {
    margin-left: auto;
    margin-right: auto;
    padding: 0 clamp(2rem, 5vw, 4rem);
    max-width: 42rem;
  }

  /* Persona switcher — move to bottom-left so it doesn't sit over the Venn pane */
  .ckmh-persona-switch {
    right: auto;
    left: clamp(0.75rem, 2vw, 1.25rem);
  }

  /* Guess scenes — Venn is hidden, so center content across full viewport. */
  .ckmh-scene--guess .ckmh-scene__inner,
  .ckmh-scene--guess-stats .ckmh-scene__inner {
    left: 50%;
    right: auto;
    transform: translate(-50%, -50%);
    width: 100%;
    max-width: 38rem;
    padding: 0 clamp(2rem, 5vw, 4rem);
  }

  .ckmh-scene--guess .ckmh-scene__inner > *,
  .ckmh-scene--guess-stats .ckmh-scene__inner > * {
    margin-left: 0;
    margin-right: 0;
  }
}

/* ── Visual flair: dot patterns ───────────────────
   Two related additions echoing the AHA flyer's dotted motif:
   1. ckmh-progress: a bottom-fixed row of 10 dots showing journey progress.
   2. ckmh-stat-dots: a row of 10 dots used to visualize the "9 in 10" stat. */

.ckmh-progress {
  position: fixed;
  bottom: clamp(0.85rem, 2vh, 1.4rem);
  left: 50%;
  transform: translateX(-50%);
  z-index: 30;
  pointer-events: none;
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
  background: transparent;
  border: 1px solid var(--ink-faint);
  opacity: 0.55;
  transition:
    background 350ms ease,
    border-color 350ms ease,
    transform 350ms cubic-bezier(0.34, 1.56, 0.64, 1),
    opacity 350ms ease;
}

.ckmh-progress__dot.is-visited {
  background: var(--ink-faint);
  border-color: var(--ink-faint);
  opacity: 0.55;
}

.ckmh-progress__dot.is-current {
  background: var(--accent);
  border-color: var(--accent);
  opacity: 1;
  transform: scale(1.5);
}

/* Color backdrop wash — three soft radial gradients using the heart, kidney,
   and metabolic brand colors. Lives behind everything (z-index 0) and only
   shows on its scene. Creates an atmospheric, warm opening. */
.ckmh-bg-tint {
  position: fixed;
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

.ckmh-bg-tint.is-shown {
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
  .ckmh-selector__option,
  .ckmh-selector__headline,
  .ckmh-selector__body,
  .ckmh-selector .ckmh-overline {
    animation: none !important;
  }
  .ckmh-teammates-expand-enter-active,
  .ckmh-teammates-expand-leave-active {
    transition: none !important;
  }
}
</style>
