/* Form definitions for the HCDFRS EMT practical exam evaluator sheets.
   Text markup: {i:italic} {b:bold} {u:bold underline}. "\n" starts a new line.
   To revise a sheet, edit its rows here. Point totals are added up from the rows. */
(function () {
  'use strict';

  var S = function (t) { return { k: 'sec', t: t }; };
  var BAR = function (t) { return { k: 'bar', t: t || '' }; };
  var INFO = function (t) { return { k: 'info', t: t }; };
  var FIELD = function (t) { return { k: 'field', t: t }; };
  var R = function (pts, t, o) { var r = { k: 'row', pts: pts, t: t }; if (o) for (var p in o) r[p] = o[p]; return r; };
  var I = function (t, pts, lbl, o) { var it = { t: t }; if (pts != null) it.pts = pts; if (lbl) it.lbl = lbl; if (o) for (var p in o) it[p] = o[p]; return it; };
  var G = function (pts, title, cols, o) { var g = { k: 'grp', pts: pts, title: title, cols: cols }; if (o) for (var p in o) g[p] = o[p]; return g; };
  var C = function (t, o) { var c = { t: t }; if (o) for (var p in o) c[p] = o[p]; return c; };

  var P1 = '(1 point)';
  var HALF = '(0.5 point)';
  var P02 = '(0.20 point)';

  /* ---------- shared blocks ---------- */

  function sizeUp(team) {
    return [
      S('SCENE SIZE UP' + (team ? ' (TEAM)' : '')),
      R(1, 'Determines the scene is safe {u:AND} verbalizes/has BSI'),
      R(1, 'Determines number of patients'),
      R(1, 'Determines Mechanism of Injury/ Nature of Illness'),
      R(1, 'Requests additional resources, {i:if needed}'),
      R(1, 'Verbalizes consideration for C-Spine (Point awarded if verbalized or if C-spine not necessary)')
    ];
  }

  function airway() {
    return G(2, 'Airway', [
      { head: 'Assesses for an Open Airway', hn: P1, pts: 1, mode: 'any',
        items: [I('Airway Patent'), I('Head Tilt Chin Lift'), I('Jaw Thrust')] },
      { head: 'Airway Interventions', hn: P1, pts: 1, mode: 'any',
        items: [I('Airway Patent'), I('Suction, {i:if needed}'), I('Inserts Adjunct, {i:if needed}')] }
    ]);
  }

  function breathing(cpr) {
    var iv = [I('Initiates oxygen therapy, {i:if needed}'), I('Ventilates patient, {i:if needed}')];
    if (!cpr) iv.unshift(I('Patient maintains adequate breathing'));
    return G(2, 'Breathing', [
      { head: 'Assesses Breathing', hn: P1, pts: 1, mode: 'any', items: [I('Rate, Rhythm, Quality')] },
      { head: 'Breathing Interventions', hn: P1, pts: 1, mode: 'any', items: iv }
    ]);
  }

  function circulation(cpr) {
    if (cpr) {
      return G(2, 'Circulation', [
        { head: 'Assesses for Circulation', hn: '(Total- 2 points)', pts: 2, mode: 'sum',
          items: [I('Rate, Rhythm, Quality', 1, P1), I('Checks for Dense Bleeding', 1, P1)] },
        { head: 'Circulation Interventions', hn: P1, pts: 1, mode: 'any',
          items: [I('No interventions needed'), I('Controls bleeding')] }
      ]);
    }
    return G(5, 'Circulation', [
      { head: 'Assesses for Circulation', hn: '(Total- 4 points)', pts: 4, mode: 'sum',
        items: [I('Rate, Rhythm, Quality', 1, P1), I('Assesses Skin; Color, Temperature, Condition', 1, P1),
          I('Checks Capillary Refill', 1, P1), I('Checks for Dense Bleeding', 1, P1)] },
      { head: 'Circulation Interventions', hn: P1, pts: 1, mode: 'any',
        items: [I('No interventions needed'), I('Controls bleeding')] }
    ]);
  }

  function priority() {
    return R(1, 'Determines Transport Priority', { boxes: [I('High'), I('Low')], excl: true });
  }

  function primary() {
    return [
      S('PRIMARY ASSESSMENT'),
      R(1, 'Verbalizes general impression of patient'),
      R(1, 'Introduces themselves/Determines Responsiveness/AVPU'),
      airway(), breathing(false), circulation(false), priority()
    ];
  }

  function chiefComplaint(kind) {
    return R(1, 'Determines the Chief Complaint and Performs Proper Assessment based on scenario given',
      { boxes: [I('Rapid ' + kind + ' Assessment'), I('Focused ' + kind + ' Assessment')], excl: true });
  }

  function sampleOpqrst(opHead, opNote, opSub) {
    var op = { head: opHead, hn: opNote, pts: 3, mode: 'sum', grid: 2,
      items: [I('Onset', 0.5, HALF), I('Radiates', 0.5, HALF), I('Provokes/Palliates', 0.5, HALF),
        I('Severity', 0.5, HALF), I('Quality', 0.5, HALF), I('Time', 0.5, HALF)] };
    if (opSub) op.sub = opSub;
    return G(9, '', [
      { head: 'Obtains SAMPLE', hn: '(Total- 6 points)', pts: 6, mode: 'sum', grid: 2,
        items: [I('Signs & Symptoms', 1, P1), I('Medical Hx', 1, P1), I('Allergies', 1, P1),
          I('Oral Intake', 1, P1), I('Medications', 1, P1), I('Events', 1, P1)] },
      op
    ]);
  }

  function vitals(title, note, each, lbl) {
    var names = ['Blood Pressure:', 'Heart Rate:', 'Respirations:', 'O2 Sat:', 'BGL:'];
    return G(each === 1 ? 5 : 1, '{b:' + title + '} {i:' + note + '}', [
      { pts: each === 1 ? 5 : 1, mode: 'sum', grid: 5,
        items: names.map(function (n) { return I(n, each, lbl, { field: true }); }) }
    ], { titleAlign: 'c', plainTitle: true });
  }

  function reassessment(hyphen) {
    var hp = hyphen ? 'high-priority' : 'high priority';
    var lp = hyphen ? 'low-priority' : 'low priority';
    return [
      S('REASSESSMENT'),
      R(1, 'Verbalizes repeating primary assessment, assessment of patient complaint, and vital signs'),
      R(1, 'Verbalizes reassessment interval:', { inline: true, excl: true,
        boxes: [I('5 minutes for ' + hp), I('15 minutes for ' + lp)] })
    ];
  }

  var LIFE = function (t) {
    return C(t, { sub: ['Airway', 'Breathing', 'Circulation', 'Bleeding'] });
  };
  var COMPETENT = 'Failure to manage patient as competent EMT {i:(Action/procedure has potential to adversely affect patient condition)}';
  var AFFECT = 'Exhibits unacceptable affect with patient or other personnel';
  var PMS = 'Failure to assess Pulse, Motor, and Sensory {u:BEFORE AND AFTER splinting}';
  var HANDFOOT = 'Did not immobilize hand/foot in the position of function';

  /* ---------- CPR (all mods) ---------- */

  var cpr = {
    id: 'cpr', exam: 'CPR', short: 'CPR',
    header: ['MODULE EXAM - CPR'],
    title: 'CARDIOPULMONARY RESUSCITATION',
    revised: 'Revised December 2026',
    limitMin: 0,
    rows: [].concat(
      sizeUp(true),
      [
        S('PRIMARY ASSESSMENT (TEAM)'),
        R(1, 'Verbalizes general impression of patient'),
        R(1, 'Introduces themselves/Determines Responsiveness/AVPU'),
        circulation(true), airway(), breathing(true), priority(),
        S('COMPRESSIONS (INDIVIDUAL)'),
        R(1, 'Proper hand placement and compresses chest to appropriate depth based on patient'),
        R(1, 'Chest compressions with a rate of 100-120 per minute'),
        R(1, 'Verbally counts compressions out loud'),
        R(1, 'Allow complete recoil between compressions'),
        S('VENTILATIONS (INDIVIDUAL)'),
        R(1, 'Opens airway with appropriate technique'),
        R(1, 'Give 1 breath/10 compressions'),
        R(1, 'Breath is delivered on “Recoil/Decompression” over 1 second'),
        S('DEFIBRILLIATION (INDIVIDUAL)'),
        R(1, 'Clears patient when the AED starts to analyze'),
        R(1, 'Verbally {u:AND} visually clears patient prior to shocking'),
        S('ROSC/REASSESSMENT (TEAM)'),
        R(1, 'Reassesses patient breathing status (ventilate if necessary)'),
        R(1, 'Verbalizes transportation of patient and attempt rendezvous with ALS'),
        R(1, 'Verbalizes reassessing patient at interval:', { inline: true, excl: true,
          boxes: [I('5 minutes for high priority'), I('15 minutes for low priority')] }),
        S('TEAM COMPONENTS'),
        R(1, 'Initiates NO-DeSAT Protocol (Adult- NC flowed at 10-12 LPM) (Child/Infant- NC flowed at 6 LPM)'),
        R(1, 'Applies filter between mask and BVM'),
        R(1, 'Switches compressors every 2 minutes (When the AED analyzes/shocks)'),
        R(1, 'Inserts airway adjunct'),
        R(1, 'Immediately Checks for pulse after “No Shock Advised”')
      ]),
    crit: [{ title: 'CRITICAL FAILS:', rows: [
      [[C('Failure to take BSI')], [C('Uses or orders a dangerous or inappropriate intervention')]],
      [[C('Failure to determine scene safety before approaching patient')], [C('Failure to clear all individuals prior to delivering shock')]],
      [[LIFE('Failure to Find/Address Life Threats')], [C(COMPETENT)]],
      [[C('Delayed initiating CPR')], [C('Failure to provide tight mask seal to patient’s face')]],
      [[C('Improper CPR technique including compression depth, rate, and/or ratio')], [C('Performed inappropriate or dangerous airway adjunct and or/suctioning technique')]],
      [[C('Failure to take C-Spine, {i:if applicable}')], [C('Inappropriate or dangerous technique with AED')]],
      [[C('Failure to initiate No-DeSAT Protocol')], [C('Interrupts CPR for more than 10 seconds at any point')]],
      [[C('Did not provide proper rate or volume for ventilations')], [C(AFFECT)]],
      [[C('Failure to obtain {u:%PASS%} out of %TOTAL% total points', { auto: true })], []]
    ] }]
  };

  /* ---------- Medical, Mods 2 and 3 ---------- */

  var med23 = {
    id: 'med23', exam: 'Medical', short: 'Medical',
    header: ['MODULE EXAM – MEDICAL PATIENT'],
    title: 'MEDICAL PATIENT ASSESSMENT & MANAGEMENT',
    revised: 'Revised December 2026',
    limitMin: 15,
    rows: [].concat(
      sizeUp(false), primary(),
      [
        S('SECONDARY ASSESSMENT'),
        chiefComplaint('Medical'),
        sampleOpqrst('Obtains OPQRST', '(Total- 3 point)'),
        vitals('Requests Vital Signs', '(Total- 5 points)', 1, ''),
        S('MEDICATION ADMINISTRATION'),
        G(1, 'Selects the correct medication:', [
          { pts: 1, mode: 'any', grid: 4, items: [I('Acetaminophen'), I('Activated Charcoal'), I('Albuterol'), I('Aspirin'),
            I('Epinephrine'), I('Naloxone'), I('Nitroglycerin'), I('Glucose')] }
        ], { titleAlign: 'l', plainTitle: true }),
        R(1, 'Consult with Medical Control/Poison Control, {i:if indicated} (if not indicated, award point)\n* Critical failure if required but not done; {i:refer to attached MMP}'),
        G(6, 'Verifies the 6 Rights prior to medication administration (RPM-DDD) {i:(Total: 6 points)}', [
          { pts: 6, mode: 'sum', grid: 3, items: [I('Route', 1), I('Medication', 1), I('Date (expiration)', 1),
            I('Person', 1), I('Dose', 1), I('Documentation', 1)] }
        ], { titleAlign: 'l', plainTitle: true })
      ],
      reassessment(true)),
    crit: [{ title: 'CRITICAL FAILS:', rows: [
      [[C('Failure to take BSI'), C('Failure to determine scene safety before approaching patient')],
        [C('Failure to initiate transport of the patient within {u:15-minute} time limit. {i:Please document time it took to initiate transport.}')]],
      [[LIFE('Failure to Find/Address Life Threats')],
        [C('Failure to administer medication in a safe/appropriate manner:', { nobox: true,
          sub: ['Any RPM-DDD that is incorrect', 'Administered in the presence of a contraindication',
            'Handled in an unsafe manner i.e. sharps, risk of aspiration'],
          tail: '{i:Refer to attached MMP & document below.}' })]],
      [[C('Failure to find and/or address chief complaint')], [C('Completing Secondary Assessment before Primary Assessment')]],
      [[C('Failure to initiate oxygen therapy; {i:see scenario sheet}')], [C('Failure to obtain baseline vitals')]],
      [[C('Failure to take C-Spine; {i:see scenario sheet}')], [C('Orders dangerous/inappropriate intervention/medication error')]],
      [[C(COMPETENT)], [C('Failure to obtain SAMPLE History')]],
      [[C(AFFECT)], [C('Failure to achieve 70% of total available points (%PASS% out of %TOTAL% total points)', { auto: true })]]
    ] }]
  };

  /* ---------- Module 1 Medical ---------- */

  var m1med = {
    id: 'm1med', exam: 'Medical', short: 'Medical',
    header: ['MODULE 1 EXAM', 'MEDICAL ASSESSMENT'],
    title: 'PATIENT ASSESSMENT- MEDICAL',
    revised: '',
    limitMin: 15,
    rows: [].concat(
      sizeUp(false), primary(),
      [
        S('SECONDARY ASSESSMENT'),
        chiefComplaint('Medical'),
        sampleOpqrst('Obtains OPQRST (Pain Assessment Only)', '(Total- 3 point)', 'If no complaints of pain, award points'),
        vitals('Takes Vital Signs', '(Total- 5 points)', 1, '')
      ],
      reassessment(false)),
    crit: [{ title: 'CRITICAL FAILS:', rows: [
      [[C('Failure to take BSI')], [C('Failure to initiate transport of the patient within 15-minute time limit')]],
      [[C('Failure to determine scene safety before approaching patient')], [C('Completing Secondary Assessment before Primary Assessment')]],
      [[LIFE('Failure to Find/Address Life Threats')], [C(COMPETENT)]],
      [[C('Failure to find and/or address chief complaint')], [C('Failure to obtain baseline vitals')]],
      [[C('Failure to initiate oxygen therapy, {i:if applicable}')], [C('Orders dangerous/inappropriate intervention/medication error')]],
      [[C('Failure to take C-Spine, {i:if applicable}')], [C('Failure to obtain SAMPLE History')]],
      [[C('Failure to administer medication in a safe manner (Please attach Critical Fail Points-Medication Administration Form)')], [C(AFFECT)]],
      [[C('Failure to obtain %PASS% out of %TOTAL% total points', { auto: true })], []]
    ] }]
  };

  /* ---------- Module 1 Trauma ---------- */

  function dcap() {
    return G(8, 'Able to verbally identify what DCAP-BTLS is: {i:(Total-8 points)}', [
      { pts: 8, mode: 'sum', grid: 3, items: [I('Deformities', 1, P1), I('Punctures/Penetrations', 1, P1), I('Lacerations', 1, P1),
        I('Contusions', 1, P1), I('Burns', 1, P1), I('Swelling', 1, P1), I('Abrasions', 1, P1), I('Tenderness', 1, P1)] }
    ], { titleAlign: 'l', plainTitle: true });
  }

  function area(pts, name, tail, grid, items) {
    return G(pts, 'Assess & Palpates {b:' + name + '} looking for ' + tail, [
      { pts: pts, mode: 'sum', grid: grid, items: items.map(function (t) { return I(t, 1, P1); }) }
    ], { titleAlign: 'c', plainTitle: true });
  }

  var m1tr = {
    id: 'm1tr', exam: 'Trauma', short: 'Trauma',
    header: ['MODULE EXAM 1', 'PATIENT ASSESSMENT'],
    title: 'PATIENT ASSESSMENT- TRAUMA',
    revised: '',
    limitMin: 20,
    rows: [].concat(
      sizeUp(false), primary(),
      [
        S('SECONDARY ASSESSMENT'),
        chiefComplaint('Trauma'),
        dcap(),
        area(5, 'HEAD', 'DCAP-BTLS AND:', 3, ['Skull- Deformities', 'Ears- Blood/CSF', 'Mouth- Missing teeth? Secretions? Blood? Vomit?', 'Eyes- PERRL', 'Nose- Blood/CSF']),
        area(5, 'NECK', 'DCAP-BTLS AND:', 3, ['JVD', 'Stoma', 'Medic Alert', 'Tracheal Deviation', 'Back of Neck']),
        R(1, 'Assesses/Palpates both clavicles and sternum to ensure stability BEFORE applying cervical collar'),
        R(1, 'Measures and applies cervical collar correctly'),
        area(1, 'CHEST', 'DCAP-BTLS AND:', 2, ['Equal rise and fall', 'Lung sounds']),
        area(6, 'ABDOMEN', 'DCAP-BTLS/G-TERDS:', 3, ['Guarding', 'Evisceration', 'Distention', 'Tenderness', 'Rigidity', 'Swelling']),
        area(1, 'PELVIS', 'DCAP-BTLS AND:', 1, ['Checks pubis symphysis {u:FIRST}, If pelvis is stable then in and down']),
        area(5, 'GENITOURINARY', 'DCAP-BTLS AND:', 3, ['Blood', 'Feces', 'Priapism', 'Urine', 'Foreign Materials/Objects']),
        area(3, 'LOWER EXTREMITIES', 'DCAP-BTLS AND:', 3, ['Pulse', 'Motor', 'Sensory']),
        area(4, 'UPPER EXTREMITIES', 'DCAP-BTLS AND:', 4, ['Pulse', 'Motor', 'Sensory', 'Medical ID']),
        area(2, 'POSTERIOR', 'DCAP-BTLS AND:', 3, ['Step-Offs', 'BUFF']),
        S('SPINAL IMMOBILIZATION'),
        R(1, 'Directs movement of the patient onto device without compromising the integrity of the spine'),
        R(1, 'Applies padding to all voids as necessary'),
        R(1, 'Immobilizes the patient’s torso and extremities to the device'),
        R(1, 'Immobilizes the patient’s head to the device'),
        R(1, 'Reassess pulse, motor, and sensory, after immobilization'),
        BAR(''),
        INFO('{b:Assessments Below can be complete while “transporting” to the hospital in the back of the unit}'),
        sampleOpqrst('Obtains OPQRST (Pain Assessment Only)', '(Total- 3 points)', 'If no complaints of pain, award points'),
        vitals('Requests/Delegates Partner to take Vital Signs', '(Total- 1 point)', 0.2, P02)
      ],
      reassessment(false)),
    crit: [
      { title: 'CRITICAL FAILS:', rows: [
        [[C('Failure to verbalize/take BSI precautions and ensure scene safety')], [C('Failure to have patient secured to LSB and transporting critical patient within {u:20 mins}')]],
        [[LIFE('Failure to find/address Life Threats')], [C('Completing Secondary Assessment before Primary Assessment')]],
        [[C('Failure to initiate oxygen, {i:if applicable}')], [C('Failure to assess Pulse, Motor, and Sensory prior to immobilization')]],
        [[C('Failure to take c-spine, {i:if applicable}')], [C(COMPETENT)]],
        [[C('Failure to measure and apply cervical collar')], [C(AFFECT)]],
        [[C('Failure to keep head in neutral alignment')], [C('Uses or orders a dangerous or inappropriate intervention')]],
        [[C('Excessive manipulation and movement of the patient')], [C('Failure to achieve {u:%PASS%} points out of %TOTAL% total points', { auto: true })]]
      ] },
      { title: 'SPINAL IMMOBILIZATION', rows: [
        [[C('Failure to coordinate with the person holding c-spine when turning')], [C('Head is immobilized prior to the torso')]],
        [[C('Failure to keep head in neutral alignment')], [C('Released or ordered the release of manual stabilization before immobilized')]],
        [[C('Excessive manipulation and movement of the patient')], [C('Excessive manipulation and movement of the patient')]],
        [[C('Head is not in neutral position upon completion of the scenario')], [C('Failure to assess Pulse, Motor, and Sensory after immobilization')]]
      ] }
    ]
  };

  /* ---------- Module 1 Vital Signs ---------- */

  var m1vs = {
    id: 'm1vs', exam: 'Vital Signs', short: 'Vital Signs',
    header: ['MODULE 1 EXAM', 'MEDICAL ASSESSMENT'],
    title: 'VITAL SIGNS',
    revised: '',
    limitMin: 5,
    rows: [
      S('PATIENT PREPERATION'),
      R(1, 'Has appropriate BSI on'),
      R(1, 'Introduces self to patient and explains the procedure that is going to be done'),
      R(1, 'Positions patient\n    • Exposes arm, palm up, legs uncrossed, and feet flat on floor'),
      S('OBTAINS BLOOD PRESSURE'),
      R(1, 'Selects the appropriate size blood pressure cuff'),
      R(1, 'Applies the cuff snugly'),
      R(1, 'Palpates for radial artery'),
      R(1, 'Closes the valve, and pump to 20 mm Hg (2 pumps) above the point at which you stop feeling a radial pulse'),
      R(1, 'Places stethoscope over brachial artery'),
      R(1, 'Slowly opens the valve to allow air to escape and note the systolic and diastolic pressures'),
      FIELD('Blood Pressure Reading:'),
      S('OBTAINS PULSE RATE'),
      R(1, 'Places index and middle finger along patient’s radial artery'),
      R(1, 'Applies gentle pressure, enough to feel the pulsating artery'),
      R(1, 'Counts pulse rate for 30 seconds and multiplies by two to get the rate per minute.  If there are any abnormalities in the pulse, counts the rate for one full minute.'),
      FIELD('Pulse Rate:'),
      S('OBTAINS RESPIRATIONS'),
      R(1, 'Counts respiration rate for 30 seconds and multiplies by two to get the rate per minute.  If there are any abnormalities in the breathing, counts the rate for one full minute.'),
      FIELD('Respiration Rate:')
    ],
    crit: [{ title: 'CRITICAL FAILS:', rows: [
      [[C('Failure to take BSI')], [C('Failure to obtain blood pressure, pulse, and respiration rate of patient within {u:5-minute} time limit')]],
      [[C('Blood pressure reading {u:must be + or – 10 mm Hg} of recorded patient reading')], [C(AFFECT)]],
      [[C('Pulse reading {u:must be + or – 4 beats per minute} of recorded patient reading')], [C(COMPETENT)]],
      [[C('Respiration reading {u:must be + or – 2 breaths per minute} of recorded patient reading')], [C('Failure to obtain %PASS% out of %TOTAL% total points', { auto: true })]]
    ] }]
  };

  /* ---------- Trauma, Mods 2 and 3 (one sheet per injury) ---------- */

  function trauma(o) {
    var sec = [S('SECONDARY ASSESSMENT'), chiefComplaint('Trauma')];
    if (o.manual) sec.push(R(1, 'Directs application of manual stabilization of the injury'));
    sec.push(R(1, 'Exposes, Assesses, and Palpates injured area'));
    sec.push(dcap());
    sec.push(BAR(o.bar));
    if (o.pre) sec = sec.concat(o.pre);
    o.steps.forEach(function (t) { sec.push(R(1, t)); });
    sec.push(sampleOpqrst('Obtains OPQRST (Pain Assessment Only)', '(Total- 3 points)'));
    sec.push(vitals('Requests/Delegates Partner to take Vital Signs', '(Total- 1 point)', 0.2, P02));
    return {
      id: o.id, exam: 'Trauma', short: 'Trauma - ' + o.name, injury: o.name,
      header: ['MODULE EXAM – TRAUMA'],
      title: 'TRAUMA PATIENT ASSESSMENT & MANAGEMENT – ' + o.titleTail,
      revised: 'Revised December 2026',
      limitMin: 20,
      rows: [].concat(sizeUp(false), primary(), sec, reassessment(false)),
      crit: [{ title: 'CRITICAL FAILS:', rows: [
        [[C('Failure to verbalize/take BSI precautions and ensure scene safety')],
          [C('Failure to have patient assessed, stabilized, and transporting critical patient within {u:20 mins}')]],
        [[LIFE('Failure to find/address Life Threats')],
          [C('Incorrect management of the injury (' + o.cfName + '):', { nobox: true, sub: o.cfSub })]],
        [[C('Failure to initiate oxygen, {i:if applicable}')], [C('Uses or orders a dangerous or inappropriate intervention')]],
        [[C('Completing Secondary Assessment before Primary Assessment')], [C(COMPETENT)]],
        [[C('Failure to achieve 70% of total available points {i:(%PASS% out of %TOTAL% pts)}', { auto: true })], [C(AFFECT)]]
      ] }]
    };
  }

  var PRE = 'Assess distal pulse, motor, and sensation prior to splinting';
  var POST = 'Reassesses distal pulse, motor, and sensation after splinting';

  var trEvis = trauma({
    id: 'tr-evis', name: 'Evisceration', titleTail: 'EVISCERATION', bar: 'Evisceration', manual: false,
    steps: ['Places patient into supine position knees flexed',
      'Covers wound with occlusive dressing and secures all 4 sides with tape',
      'Covers occlusive dressing with trauma pads to prevent heat loss',
      'Bandages trauma pads',
      'Treats for hypoperfusion, covers patient with blanket, and provides oxygen',
      'Places pillow or blanket under knees for support and comfort',
      'Verbalizes moving and securing patient to a long board'],
    cfName: 'evisceration',
    cfSub: ['Uses a dry dressing on the wound', 'Attempts to clean eviscerated organs', 'Manually reinserts organs',
      'Bandage puts pressure on the evisceration']
  });

  var trImp = trauma({
    id: 'tr-impaled', name: 'Impaled Object', titleTail: 'IMPALED OBJECT', bar: 'Impaled Object', manual: true,
    steps: ['Exposes wound', 'Evaluates for exit wound',
      'Controls bleeding, if required (If not, point should be awarded)',
      'Applies dressings to stabilize wounds',
      'Bandages dressings to maintain stabilization of impaled object',
      'Verbalizes moving patient onto a long board for transfer to stretcher'],
    cfName: 'impaled object',
    cfSub: ['Removal of impaled object', 'Bandage puts pressure on the wound', 'Pushing of impaled object further into patient']
  });

  var trJlb = trauma({
    id: 'tr-jlb', name: 'Joint and Long Bone', titleTail: 'SPLINTING', bar: 'PROPERLY STABILIZES INJURY', manual: true,
    pre: [{ k: 'rec', title: 'Skill Performed:', lines: [
      { label: 'Joint Injury:', items: ['Bent Elbow', 'Bent Knee', 'Straight Knee', 'Straight Elbow'] },
      { label: 'Long Bone Injury', items: ['Tibia/Fibula', 'Humerus', 'Radius/Ulna', 'Crushed Femur'] }
    ] }],
    steps: [PRE, 'Selects proper splinting material', 'Immobilizes the site of the injury',
      'Immobilizes bone above the joint', 'Immobilizes bone below the joint',
      'Immobilizes hand/foot in position of function', POST],
    cfName: 'joint/long bone fracture',
    cfSub: ['Did not immobilize bone above and below injured joint', PMS, 'Grossly moves the injured extremity', HANDFOOT]
  });

  var trFemur = trauma({
    id: 'tr-femur', name: 'Femur Fracture', titleTail: 'FEMUR FRACTURE', bar: 'PROPER STABILIZATION OF FEMUR', manual: true,
    steps: [PRE, 'Applies the ankle strap', 'Applies the ischial strap, high and tight',
      'Extends the rod into the stopper in the ankle, locks it into place with coarse adjustment knob',
      'Pulls traction until patient feels relief, locks it into place with fine adjustment knob',
      'Secures legs together with provided leg straps', POST],
    cfName: 'femur fracture',
    cfSub: ['Did not immediately stabilize the femur manually or released stabilization prior to application of traction splint',
      'Excessive movement of femur throughout scenario', 'Traction was not applied to femur', HANDFOOT, PMS]
  });

  var trHip = trauma({
    id: 'tr-hip', name: 'Hip Dislocation', titleTail: 'HIP STABILIZATION', bar: 'PROPER STABILIZATION OF HIP', manual: true,
    steps: [PRE, 'Places cravats under the legs (two above and two below the knee)', 'Places blanket between the legs',
      'Secures cravats (Ties proximal to distal)', 'Sizes orthopedic stretcher', 'Places patient onto orthopedic stretcher', POST],
    cfName: 'hip stabilization',
    cfSub: ['Manual stabilization is not maintained or taken', 'Excessive movement of hip throughout scenario',
      'Immobilization allows for excessive movement of the hip', PMS, HANDFOOT]
  });

  var trPelvis = trauma({
    id: 'tr-pelvis', name: 'Pelvis Injury', titleTail: 'PELVIS INJURY', bar: 'PROPER STABILIZATION OF PELVIS', manual: true,
    steps: [PRE, 'Empty the patient’s pockets and remove items attached to his belt',
      'Pass the binder behind the thighs and slide it upward to the correct position at the greater trochanters',
      'Cut or fold the belt to meet the edge of the plates in front leaving room to tighten binder (strings should be completely open)',
      'Attach the plates to the belt using the Velcro backing',
      'Pull the cord slowly to tighten the binder, then slide the lock into place.',
      'Secure the ankles with a cravat only tightly enough to minimize external rotation of the thighs.',
      'Reassess distal pulse, motor, and sensation after splinting',
      'Verbalizes use/ uses a scoop stretcher to move the patient'],
    cfName: 'pelvis fracture',
    cfSub: ['Manual stabilization is not maintained or taken', 'Excessive movement of pelvis throughout scenario',
      'Immobilization allows for excessive movement', PMS, HANDFOOT]
  });

  /* ---------- finish: ids, totals, pass marks ---------- */

  var FORMS = {};
  [cpr, med23, m1med, m1tr, m1vs, trEvis, trImp, trJlb, trFemur, trHip, trPelvis].forEach(function (f) {
    var total = 0;
    f.rows.forEach(function (r, i) {
      r.id = 'r' + i;
      if (r.k === 'row' || r.k === 'grp') total += r.pts;
    });
    f.total = total;
    f.pass = Math.ceil(total * 0.7 - 1e-9);
    f.scenarios = [1, 2, 3, 4];
    f.crit.forEach(function (tb, ti) {
      tb.rows.forEach(function (pair, ri) {
        pair.forEach(function (cell, ci) {
          cell.forEach(function (c, k) {
            c.id = 'cf' + ti + '_' + ri + (ci ? 'R' : 'L') + k;
            c.t = c.t.replace('%PASS%', f.pass).replace('%TOTAL%', f.total);
          });
        });
      });
    });
    FORMS[f.id] = f;
  });

  /* Which sheet each mod and exam uses. */
  var MODS = [
    { mod: 1, exams: [
      { label: 'CPR', form: 'cpr' },
      { label: 'Medical', form: 'm1med' },
      { label: 'Trauma', form: 'm1tr' },
      { label: 'Vital Signs', form: 'm1vs' }
    ] },
    { mod: 2, exams: [
      { label: 'CPR', form: 'cpr' },
      { label: 'Medical', form: 'med23' },
      { label: 'Trauma', pick: [
        { label: 'Evisceration', form: 'tr-evis' },
        { label: 'Impaled Object', form: 'tr-impaled' },
        { label: 'Joint and Long Bone', form: 'tr-jlb' }
      ] }
    ] },
    { mod: 3, exams: [
      { label: 'CPR', form: 'cpr' },
      { label: 'Medical', form: 'med23' },
      { label: 'Trauma', pick: [
        { label: 'Femur Fracture', form: 'tr-femur' },
        { label: 'Hip Dislocation', form: 'tr-hip' },
        { label: 'Joint and Long Bone', form: 'tr-jlb' },
        { label: 'Pelvis Injury', form: 'tr-pelvis' }
      ] }
    ] }
  ];

  var api = { FORMS: FORMS, MODS: MODS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.EVAL_FORMS = api;
})();
