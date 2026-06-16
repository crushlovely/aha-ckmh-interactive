export const syndromeStages = [
  {
    id: 0,
    label: 'Stage 0',
    title: 'Ideal CKM Health',
    description:
      'People at Stage 0 have no known CKM risk factors and ideal cardiovascular health. This is the goal: a life built on Life\'s Essential 8 — eight evidence-based behaviors and health factors that lower the risk of heart disease, stroke, and related conditions. They include eating well, being physically active, not smoking, getting healthy sleep, managing weight, controlling blood sugar, blood pressure, and cholesterol. Maintaining Stage 0 health throughout life dramatically reduces the risk of ever advancing to later CKM stages.',
    factors: [],
  },
  {
    id: 1,
    label: 'Stage 1',
    title: 'Early Metabolic Risk',
    description:
      'Stage 1 is characterized by the earliest metabolic risk factors — conditions that, on their own, may seem mild, but signal that the body\'s cardiometabolic balance is beginning to shift. These include excess body weight and early blood sugar irregularities. At this stage, lifestyle changes are highly effective: weight loss, increased physical activity, and dietary improvements can reverse prediabetes and normalize metabolic markers before more serious conditions develop.',
    factors: [
      {
        id: 'adiposity',
        label: 'Excess Adiposity',
        description:
          'Excess body weight — particularly visceral fat around the abdomen — is one of the earliest signs of cardiometabolic risk. A BMI of 25 or higher, or an elevated waist circumference, indicates adiposity-related risk. Visceral fat actively releases inflammatory signals and disrupts insulin signaling, setting the stage for prediabetes, dyslipidemia, and elevated blood pressure.',
        position: { x: 24.0, y: 59.6 },
      },
      {
        id: 'dysglycemia',
        label: 'Dysglycemia / Prediabetes',
        description:
          'Prediabetes — fasting blood glucose between 100–125 mg/dL or an A1C of 5.7–6.4% — reflects early insulin resistance. It affects more than one in three American adults, most of whom don\'t know they have it. Without intervention, prediabetes frequently progresses to type 2 diabetes and greatly increases cardiovascular risk. Lifestyle modifications including a reduced-calorie diet and regular aerobic exercise can return blood sugar to normal.',
        position: { x: 27.6, y: 82.6 },
      },
    ],
  },
  {
    id: 2,
    label: 'Stage 2',
    title: 'Established Metabolic Disease',
    description:
      'Stage 2 marks the presence of established metabolic disease — conditions that significantly raise the long-term risk of heart disease, heart failure, and kidney disease. These include type 2 diabetes, metabolic syndrome, chronic kidney disease, and significant dyslipidemia or hypertension. At this stage, medical management becomes essential alongside lifestyle measures. Early detection and aggressive treatment of Stage 2 conditions can prevent or delay progression to subclinical and clinical cardiovascular disease.',
    factors: [
      {
        id: 'adiposity-s2',
        label: 'Excess Adiposity (Severe)',
        description:
          'At Stage 2, excess weight has progressed to a degree that causes systemic metabolic disruption — including insulin resistance, chronic inflammation, and dyslipidemia. BMI of 30 or higher, or clinically significant central obesity, is associated with elevated risk of type 2 diabetes and cardiorenal disease.',
        position: { x: 42.3, y: 54.2 },
      },
      {
        id: 'diabetes',
        label: 'Type 2 Diabetes',
        description:
          'Type 2 diabetes is a major driver of CKM syndrome at Stage 2. Chronically elevated blood glucose damages blood vessels and nerves, accelerating atherosclerosis and kidney disease. Diabetes roughly doubles the risk of heart disease and is a leading cause of kidney failure. Management includes glucose-lowering medications, lifestyle therapy, and — in appropriate patients — GLP-1 receptor agonists or SGLT2 inhibitors, which have proven heart and kidney benefits.',
        position: { x: 49.7, y: 54.1 },
      },
      {
        id: 'dyslipidemia',
        label: 'Dyslipidemia / Hypertriglyceridemia',
        description:
          'Severely elevated triglycerides (≥175 mg/dL) and low HDL cholesterol are hallmarks of cardiometabolic disease. These lipid abnormalities promote atherogenesis and are closely linked to insulin resistance. Statin therapy, fibrates, and omega-3 fatty acids — combined with dietary changes and physical activity — help normalize lipids and reduce cardiovascular risk.',
        position: { x: 39.9, y: 71.2 },
      },
      {
        id: 'hypertension',
        label: 'Hypertension',
        description:
          'Stage 1 or Stage 2 hypertension (blood pressure ≥130/80 mmHg) is a key feature of established metabolic disease. High blood pressure stresses the heart and kidneys, accelerating organ damage. Blood pressure-lowering medications — particularly ACE inhibitors, ARBs, and calcium channel blockers — combined with sodium restriction and exercise are the cornerstones of treatment.',
        position: { x: 52.5, y: 71.3 },
      },
      {
        id: 'ckd',
        label: 'Chronic Kidney Disease (CKD)',
        description:
          'Chronic kidney disease at Stage 2 (GFR 60–89 mL/min, with markers of kidney damage) reflects early structural kidney injury — often driven by diabetes and hypertension. CKD amplifies cardiovascular risk and creates a harmful cycle: kidney disease worsens blood pressure and metabolic control, which in turn speeds kidney decline. SGLT2 inhibitors have emerged as a key treatment to slow CKD progression and reduce heart failure risk simultaneously.',
        position: { x: 46.2, y: 81.7 },
      },
    ],
  },
  {
    id: 3,
    label: 'Stage 3',
    title: 'Silent Cardiovascular Damage',
    description:
      'Stage 3 is defined by subclinical cardiovascular disease — structural and functional damage that is detectable on imaging or biomarker testing, but has not yet caused symptoms. At this stage, atherosclerosis may be building in the arteries, and the heart muscle may be stiffening or enlarging in response to metabolic stress. Without treatment, Stage 3 frequently progresses to symptomatic heart disease. Aggressive risk factor control and evidence-based medications can slow or halt this progression.',
    factors: [
      {
        id: 'ascvd',
        label: 'Subclinical Atherosclerotic CVD',
        description:
          'Atherosclerosis — plaque buildup in the arteries — can develop silently for decades. Imaging tests like coronary artery calcium (CAC) scoring or carotid ultrasound can detect this plaque before it causes symptoms. A high CAC score is one of the strongest predictors of future heart attack. Statin therapy, blood pressure control, and lifestyle change remain the foundation of treatment, with newer agents like PCSK9 inhibitors for high-risk patients.',
        position: { x: 63.2, y: 59.6 },
      },
      {
        id: 'hf-subclinical',
        label: 'Subclinical Heart Failure',
        description:
          'Subclinical heart failure involves measurable changes in heart structure or function — like increased wall stiffness (diastolic dysfunction) or mild enlargement — before any symptoms appear. These changes are often detected by echocardiogram or elevated BNP/NT-proBNP levels. Diabetes, hypertension, and obesity are the primary drivers. Treatment includes optimizing metabolic risk factors, blood pressure control, and in some cases, medications like SGLT2 inhibitors that have proven benefit in preventing heart failure progression.',
        position: { x: 68.4, y: 80.9 },
      },
    ],
  },
  {
    id: 4,
    label: 'Stage 4',
    title: 'Clinical Cardiovascular Disease',
    description:
      'Stage 4 represents symptomatic, clinically evident cardiovascular disease. At this stage, years of cardiometabolic risk have resulted in heart attacks, heart failure, strokes, atrial fibrillation, or peripheral artery disease. While this stage is serious, modern medicine offers a wide range of evidence-based treatments that can significantly improve outcomes, reduce symptoms, and extend life. Multidisciplinary care — combining cardiologists, nephrologists, endocrinologists, and primary care — is essential at this stage.',
    factors: [
      {
        id: 'chd',
        label: 'Coronary Heart Disease (CHD)',
        description:
          'Coronary heart disease includes heart attacks, angina, and coronary artery narrowing severe enough to cause symptoms. It is the leading cause of death in the United States. Treatment includes antiplatelet medications, statins, beta-blockers, revascularization procedures (stenting or bypass surgery), and aggressive risk factor modification. Cardiac rehabilitation programs further improve outcomes.',
        position: { x: 80.7, y: 54.6 },
      },
      {
        id: 'heart-failure',
        label: 'Heart Failure',
        description:
          'Heart failure — the heart\'s inability to pump enough blood to meet the body\'s needs — is the most common hospital discharge diagnosis in adults over 65. It may involve reduced ejection fraction (HFrEF) or preserved ejection fraction (HFpEF). Treatment has advanced significantly, with quadruple therapy (ACE inhibitors/ARBs/ARNIs, beta-blockers, MRAs, and SGLT2 inhibitors) dramatically improving survival and quality of life in patients with HFrEF.',
        position: { x: 78.3, y: 72.0 },
      },
      {
        id: 'afib',
        label: 'Atrial Fibrillation',
        description:
          'Atrial fibrillation is the most common sustained cardiac arrhythmia, increasing stroke risk fivefold. It is closely linked to obesity, diabetes, hypertension, and sleep apnea — the same metabolic drivers of CKM syndrome. Treatment includes anticoagulation to prevent stroke, rate or rhythm control medications, and catheter ablation. Managing the underlying CKM risk factors is essential to prevent recurrence.',
        position: { x: 84.6, y: 80.6 },
      },
      {
        id: 'stroke',
        label: 'Stroke / Cerebrovascular Disease',
        description:
          'Stroke — caused by blocked or ruptured brain arteries — is the fifth leading cause of death in the U.S. and a leading cause of disability. Hypertension is the single most important modifiable risk factor. Other contributors include atrial fibrillation, diabetes, high cholesterol, and obesity. Immediate treatment with clot-busting medications (tPA) or mechanical thrombectomy, followed by aggressive secondary prevention, can minimize long-term disability.',
        position: { x: 87.8, y: 54.6 },
      },
      {
        id: 'pad',
        label: 'Peripheral Artery Disease (PAD)',
        description:
          'Peripheral artery disease is atherosclerosis affecting the arteries of the legs, arms, or other organs. It causes pain with walking (claudication), poor wound healing, and — in severe cases — limb-threatening ischemia. PAD is a marker of systemic atherosclerosis: people with PAD have a dramatically elevated risk of heart attack and stroke. Treatment includes antiplatelet medications, statins, supervised exercise therapy, and revascularization for severe cases.',
        position: { x: 90.9, y: 72.0 },
      },
    ],
  },
]
