// Content for the CKMH connections experience — unified body, audience-aware,
// scale-anchored Venn.
//
// Resource URLs marked `placeholder: true` are best-guess heart.org destinations
// that need stakeholder validation before launch. Every persona-tailored CTA URL
// also currently points to heart.org/myCKMhealth — those will be replaced with
// real persona-specific destinations once the AHA team confirms.

export const PERSONAS = {
  novice: {
    id: 'novice',
    label: "I'm new to this topic",
    short: 'New',
  },
  familiar: {
    id: 'familiar',
    label: 'I know the basics',
    short: 'Familiar',
  },
  professional: {
    id: 'professional',
    label: 'I want detailed / professional info',
    short: 'Pro',
  },
}

export const PERSONA_ORDER = ['novice', 'familiar', 'professional']

export const ckmhContent = {
  // Scene 1 — Audience selector
  whoAreYou: {
    overline: 'Welcome',
    headline: 'Tell us about you.',
    body: 'A quick question so we can shape what comes next. You can change this anytime.',
  },

  // Scene 2 — One body. One system.
  oneBody: {
    overline: 'CKM Health',
    headline: 'One body. One system.',
    body: 'Your heart, kidneys, and the way your body creates energy work together. When you take care of one, the others benefit too.',
    welcome: {
      novice:
        "You're going to learn how your body works as a team — step by step, in plain language. Each screen focuses on one idea. You set the pace.",
      familiar: "You know the basics. Here's a deeper look at how the pieces connect.",
      professional:
        'A consumer-facing primer on CKM health and the cardiovascular-kidney-metabolic connection.',
    },
  },

  // Scene 3 — Three teammates (tap-to-explore)
  threeTeammates: {
    overline: 'Three teammates',
    headline: 'Heart. Kidneys. Metabolism.',
    body: 'Three systems, each with its own job, sharing the work. Tap each to see what it does.',
    continueCue: "Continue when you're ready",
    teammates: [
      {
        id: 'heart',
        region: 'heart',
        name: 'Heart',
        what: 'Pumps blood through your body, delivering oxygen and nutrients to every cell.',
      },
      {
        id: 'kidney',
        region: 'kidney',
        name: 'Kidneys',
        what: 'Filter waste from your blood, balance fluids, and help control your blood pressure.',
      },
      {
        id: 'metabolic',
        region: 'metabolic',
        name: 'Metabolism',
        what: 'Turns food into energy. Manages blood sugar, weight, and how you fuel your body.',
      },
    ],
  },

  // Scene 4 — Stat reveal (pinned interactive)
  guess: {
    overline: 'A quick question',
    framing: {
      novice: "Here's something most people don't realize.",
      familiar: 'You may know the basics — but the scale of it might surprise you.',
      professional: 'Patient-facing prevalence framing for context.',
    },
    question: 'How many U.S. adults have at least one risk factor for CKM syndrome?',
    revealCue: 'Tap to reveal',
    answer: '9 in 10',
    answerLine: 'Yes — nearly 9 in 10 of us have at least one risk factor.',
    answerSubLine:
      'Most adults are in the same boat. The connection between heart, kidney, and metabolic health means small changes can have big effects.',
    moreStats: [
      {
        big: '1 in 7',
        qual: "U.S. adults have kidney disease — and most don't know it.",
      },
      {
        big: 'More than half',
        qual: 'of U.S. adults have prediabetes or diabetes.',
      },
      { big: 'Nearly half', qual: 'of U.S. adults have high blood pressure.' },
      {
        big: 'Only 10%',
        qual: 'of U.S. adults have excellent CKM health today.',
      },
    ],
    closing: 'The good news: these factors can improve — together.',
  },

  // Scene 4.5 — Introducing the CKM Venn diagram
  vennIntro: {
    overline: 'A picture of the connection',
    headline: 'Introducing the CKM Venn diagram.',
    body: "Three circles — one each for heart, kidneys, and metabolism. Where they overlap is where they share the work. Next, we'll walk through the three connections, one pair at a time.",
  },

  // Scenes 5–7 — Connections
  connections: [
    {
      id: 'hk',
      overline: 'Connection 1 of 3',
      headline: 'Your heart and kidneys help each other.',
      body: 'When your heart is healthy, your kidneys work better. And when your kidneys are healthy, your heart has less to work against. Caring for one supports the other.',
    },
    {
      id: 'hm',
      overline: 'Connection 2 of 3',
      headline: 'Energy fuels your heart.',
      body: "How your body creates and uses energy directly shapes your heart's health. Steady blood sugar and a healthy weight keep the arteries that feed your heart strong.",
    },
    {
      id: 'km',
      overline: 'Connection 3 of 3',
      headline: 'Your kidneys filter what you eat.',
      body: 'Steady blood sugar and healthy blood pressure keep your kidneys filtering well. Take care of these, and your kidneys take care of you.',
    },
  ],

  // Scenes 8a–8f — CKM Syndrome stages
  ckmStages: {
    intro: {
      overline: 'CKM Syndrome',
      headline: 'CKM syndrome is described in stages.',
      body: "It's not a single disease — it's several connected conditions that can build on each other over time.",
    },
    stages: [
      {
        id: 'stage0',
        shortLabel: 'Healthy',
        systems: [],
        overline: 'An example CKM story - part 1',
        headline: 'Healthy.',
        body: 'No CKM risk factors. No kidney disease. No cardiovascular disease. Starting from a strong place.',
        whatHelps: "Regular checkups and Life's Essential 8 habits keep you here.",
      },
      {
        id: 'stage1',
        shortLabel: 'At risk',
        systems: ['metabolic'],
        overline: 'An example CKM story - part 2',
        headline: 'Risk factors present.',
        body: 'Early metabolic signals — elevated blood pressure, blood sugar, weight, or cholesterol — but no organ damage yet. This stage affects most U.S. adults.',
        whatHelps: 'Lifestyle changes now can often reverse this stage entirely.',
      },
      {
        id: 'stage2',
        shortLabel: 'Kidneys',
        systems: ['metabolic', 'kidney'],
        overline: 'An example CKM story - part 3',
        headline: 'Kidney involvement.',
        body: 'Kidney function begins to decline, or metabolic risk factors have become more severe. The kidneys and heart are beginning to feel the strain together.',
        whatHelps:
          'Monitoring all five numbers, working with your care team, and medication when needed can slow progression.',
      },
      {
        id: 'stage3',
        shortLabel: 'Heart',
        systems: ['metabolic', 'kidney', 'heart'],
        overline: 'An example CKM story - part 4',
        headline: 'Early heart signals.',
        body: 'Imaging or tests show early signs of cardiovascular disease — often with no symptoms yet. This is still a window for meaningful action.',
        whatHelps: 'Treatment plus lifestyle changes can slow or stop progression from here.',
      },
      {
        id: 'stage4',
        shortLabel: 'CVD',
        systems: ['metabolic', 'kidney', 'heart'],
        overline: 'An example CKM story - part 5',
        headline: 'Cardiovascular disease.',
        body: 'A heart attack, stroke, heart failure, or another cardiovascular event has occurred alongside CKM risk factors. Managing all three systems together is critical.',
        whatHelps:
          'Comprehensive care with your full care team, ongoing treatment, and lifestyle support.',
        closing:
          'Many aspects of CKM syndrome are preventable, treatable, and sometimes reversible.',
      },
    ],
  },

  // Scene 8g — Stages timeline (horizontal overview)
  // Separate from ckmStages.stages — condensed, reference-card tone for the
  // tap-to-explore overview (vs. the narrative story walk of scenes 8a–8f).
  stagesTimeline: {
    overline: 'CKM Staging Model',
    headline: 'The stages, connected.',
    body: 'Tap any stage to see what it means — and what can help.',
    stages: [
      {
        id: 'stage0',
        shortLabel: 'Ideal CKM Health',
        stageNumber: 'Stage 0',
        headline: 'No Risk Factors.',
        body: "Healthy metabolic markers, well-functioning kidneys, strong cardiovascular health. This is the foundation CKM care aims to protect — and Life's Essential 8 habits are what keep you here.",
      },
      {
        id: 'stage1',
        shortLabel: 'Early Signs',
        stageNumber: 'Stage 1',
        headline: 'Excess Weight and/or Prediabetes.',
        body: "Excess weight — especially around the waist — and prediabetes are early signs that the body's blood sugar regulation and metabolic balance are shifting. The heart and kidneys are still unaffected at this stage. Lifestyle changes can often reverse it entirely.",
      },
      {
        id: 'stage2',
        shortLabel: 'Increasing Risk',
        stageNumber: 'Stage 2',
        headline: 'Metabolic Risk Factors and/or CKD.',
        body: 'Metabolic syndrome, type 2 diabetes, high blood pressure, abnormal cholesterol, or chronic kidney disease — or a combination — mean the body is under significant metabolic and renal strain. Each condition amplifies the others, raising cardiovascular risk. Medication, close monitoring, and a strong care team can slow progression.',
      },
      {
        id: 'stage3',
        shortLabel: 'Silent Damage',
        stageNumber: 'Stage 3',
        headline: 'Subclinical CVD or Very High-Risk CVD.',
        body: 'Imaging and tests reveal early cardiovascular disease — arterial plaque buildup (subclinical ASCVD) or early structural heart changes (subclinical heart failure) — often with no symptoms yet. These are signs that years of metabolic and kidney stress are affecting the heart and arteries. Treatment combined with lifestyle changes can still stop or slow further damage.',
      },
      {
        id: 'stage4',
        shortLabel: 'Advanced Damage',
        stageNumber: 'Stage 4',
        headline: 'Clinical CVD.',
        body: 'Coronary heart disease, heart failure, atrial fibrillation, stroke, or peripheral artery disease has occurred alongside kidney disease and metabolic risk factors. All three systems are now affecting each other. A coordinated care team managing heart, kidney, and metabolic health together offers the strongest path forward.',
      },
    ],
  },

  // Scene 8 — The shift
  shift: {
    overline: 'It can shift — both ways',
    headline: 'Connected health factors worsen together. They also improve together.',
    bodyWarn:
      'Risk factors compound. Heart problems, kidney problems, and metabolic problems often progress together — quietly, with few early symptoms.',
    bodyHope:
      'But the connection works in your favor too. Treating one factor often improves the others. CKM syndrome is preventable, treatable, and sometimes reversible.',
  },

  // Scene 9 — Take action with resources (Life's Essential 8)
  takeAction: {
    overline: 'Take action',
    headline: 'Eight habits. One body.',
    body: 'Improving even one helps your whole body. Tap any habit to see where to start.',
    habits: [
      {
        id: 'eat-better',
        name: 'Eat Better',
        why: 'What you eat shapes your blood pressure, blood sugar, weight, and cholesterol — all at once.',
        firstStep: 'Add one vegetable to a meal today. Choose water over soda.',
        resources: [
          {
            label: 'Healthy eating basics',
            url: 'https://www.heart.org/healthy-living/healthy-eating',
            placeholder: true,
          },
        ],
      },
      {
        id: 'be-active',
        name: 'Be Active',
        why: 'Moving your body lowers blood pressure, balances blood sugar, and protects your heart.',
        firstStep: 'Move 30 minutes most days. Walks count. Stairs count.',
        resources: [
          {
            label: 'Fitness basics',
            url: 'https://www.heart.org/healthy-living/fitness',
            placeholder: true,
          },
        ],
      },
      {
        id: 'quit-tobacco',
        name: 'Quit Tobacco',
        why: 'Smoking damages every artery in your body. Quitting helps your heart, kidneys, and energy systems recover.',
        firstStep: 'If you smoke or vape, ask your doctor about quitting.',
        resources: [
          {
            label: 'Quit smoking & tobacco',
            url: 'https://www.heart.org/healthy-living/healthy-lifestyle/quit-smoking-tobacco',
            placeholder: true,
          },
        ],
      },
      {
        id: 'sleep',
        name: 'Get Healthy Sleep',
        why: 'Poor sleep raises blood pressure, disturbs blood sugar, and stresses your heart.',
        firstStep: 'Aim for 7 to 9 hours. Same bedtime each night.',
        resources: [
          {
            label: 'Sleep & heart health',
            url: 'https://www.heart.org/healthy-living/healthy-lifestyle/sleep',
            placeholder: true,
          },
        ],
      },
      {
        id: 'weight',
        name: 'Manage Weight',
        why: 'Weight around your waist drives high blood pressure, diabetes risk, and kidney strain.',
        firstStep: 'Small, consistent changes beat crash diets. Track your waist size.',
        resources: [
          {
            label: 'Losing weight',
            url: 'https://www.heart.org/healthy-living/healthy-eating/losing-weight',
            placeholder: true,
          },
        ],
      },
      {
        id: 'cholesterol',
        name: 'Control Cholesterol',
        why: 'Cholesterol clogs the arteries that feed your heart, brain, and kidneys.',
        firstStep: 'Eat fish twice a week. Limit fried food. Get a lipid panel.',
        resources: [
          {
            label: 'Cholesterol overview',
            url: 'https://www.heart.org/health-topics/cholesterol',
            placeholder: true,
          },
        ],
      },
      {
        id: 'glucose',
        name: 'Manage Blood Sugar',
        why: 'High blood sugar damages your blood vessels, kidneys, and nerves over years.',
        firstStep: 'Watch added sugars. Move after meals. Get a blood glucose test.',
        resources: [
          {
            label: 'Diabetes overview',
            url: 'https://www.heart.org/health-topics/diabetes',
            placeholder: true,
          },
        ],
      },
      {
        id: 'bp',
        name: 'Manage Blood Pressure',
        why: 'Untreated high blood pressure is a leading cause of stroke and kidney damage.',
        firstStep: 'Less salt. More potassium-rich foods. Check your numbers.',
        resources: [
          {
            label: 'High blood pressure overview',
            url: 'https://www.heart.org/health-topics/high-blood-pressure',
            placeholder: true,
          },
        ],
      },
    ],
  },

  // Scene 10 — CTA (persona-tailored)
  cta: {
    overline: 'Take the next step',
    headline: 'Early detection is strong protection.',
    body: 'Most adults already have at least one CKM risk factor. A checkup of your heart, kidney, and metabolic health can catch quiet risks early — and start the connections working in your favor.',
    recap: 'Five things to measure. Eight habits to start. One conversation with your care team.',
    stages: {
      label: 'Learn about the stages of CKM syndrome',
    },
    byPersona: {
      novice: {
        primary: {
          label: 'Schedule a checkup',
          url: 'https://www.heart.org/myCKMhealth',
          placeholder: true,
        },
        secondary: {
          label: 'Or learn more about CKM health',
          url: 'https://www.heart.org/myCKMhealth',
          placeholder: true,
        },
      },
      familiar: {
        primary: {
          label: 'Bring this to your care team',
          url: 'https://www.heart.org/myCKMhealth',
          placeholder: true,
        },
        secondary: {
          label: 'Know your five numbers',
          url: 'https://www.heart.org/myCKMhealth',
          placeholder: true,
        },
      },
      professional: {
        primary: {
          label: 'Patient education materials',
          url: 'https://www.heart.org/myCKMhealth',
          placeholder: true,
        },
        secondary: {
          label: 'CME & professional resources',
          url: 'https://www.heart.org/myCKMhealth',
          placeholder: true,
        },
      },
    },
  },
}

// Persona cookie helpers (light wrapper around document.cookie)
const COOKIE_NAME = 'ckmh_persona'
const COOKIE_DAYS = 30

export function readPersonaCookie(cookieName = COOKIE_NAME) {
  if (typeof document === 'undefined') return null
  const match = document.cookie.match(new RegExp('(?:^|; )' + cookieName + '=([^;]+)'))
  if (!match) return null
  const val = decodeURIComponent(match[1])
  return PERSONA_ORDER.includes(val) ? val : null
}

export function writePersonaCookie(personaId, cookieName = COOKIE_NAME) {
  if (typeof document === 'undefined') return
  if (!PERSONA_ORDER.includes(personaId)) return
  const expires = new Date(Date.now() + COOKIE_DAYS * 24 * 60 * 60 * 1000).toUTCString()
  document.cookie = `${cookieName}=${encodeURIComponent(personaId)}; expires=${expires}; path=/; SameSite=Lax`
}
