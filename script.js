const modelInstances = [];
const merozygoteExpressionElements = {
  Y: {
    result: document.querySelector("#merozygote-permease-expression"),
    caption: document.querySelector("#merozygote-permease-caption"),
    gene: "lacY",
    product: "permease"
  },
  Z: {
    result: document.querySelector("#merozygote-beta-gal-expression"),
    caption: document.querySelector("#merozygote-beta-gal-caption"),
    gene: "lacZ",
    product: "beta-galactosidase"
  }
};
// Section 1 and section 3 each have their own lactose/glucose conditions.
const environments = {
  single: { lactoseOn: true, glucoseOn: true },
  merozygote: { lactoseOn: true, glucoseOn: true }
};
const merozygoteSwitches = {
  lactose: {
    button: document.querySelector("#mero-lactose"),
    state: document.querySelector("#mero-lactose-state")
  },
  glucose: {
    button: document.querySelector("#mero-glucose"),
    state: document.querySelector("#mero-glucose-state")
  }
};
const merozygoteResetButton = document.querySelector("#mero-reset");
let addPlasmidButton;
let removePlasmidButton;
let activeAnimationCount = 0;

function updateMerozygoteReadouts() {
  const copies = modelInstances
    .filter((model) => model.group === "merozygote")
    .map((model) => ({
      label: model.label,
      genotype: model.getGenotype(),
      state: model.getModelState()
    }));

  for (const [locus, elements] of Object.entries(merozygoteExpressionElements)) {
    const transcribedCopies = copies.filter(({ state }) =>
      state.promoterFunctional && !state.repressorBound
    );
    const expressingCopies = transcribedCopies.filter(({ genotype }) =>
      genotype[locus] === `${locus}+`
    );
    // No expression: nothing functional is transcribed (P-, repressor bound, or Z-/Y-).
    // Enhanced: a functional product is made AND functional CAP can act on the CAP site
    //           (CAP+ on either copy, glucose off). Low: made, but CAP is not enhancing.
    const capEnhancing = expressingCopies.some(({ state }) => state.capActive);

    elements.result.textContent = expressingCopies.length === 0
      ? "No expression"
      : capEnhancing
        ? "Enhanced expression"
        : "Low expression";

    if (expressingCopies.length > 0) {
      const sourceLabels = expressingCopies.map(({ label }) => label.toLowerCase());
      const sources = sourceLabels.length === 2
        ? `${sourceLabels[0]} and ${sourceLabels[1]}`
        : `the ${sourceLabels[0]}`;
      const capState = expressingCopies[0].state;
      const capNote = capState.capActive
        ? "Active CAP boosts transcription."
        : !capState.functionalCAPPresent
          ? "No functional CAP is available to activate transcription."
          : "Glucose limits CAP activation.";
      elements.caption.textContent = `Functional ${elements.product} is produced from ${sources} ${sourceLabels.length === 1 ? "copy" : "copies"}. ${capNote}`;
    } else if (transcribedCopies.length > 0) {
      elements.caption.textContent = `Only nonfunctional ${elements.gene} copies are transcribed; no functional ${elements.product} is produced.`;
    } else {
      elements.caption.textContent = `No functional ${elements.product} is produced from either DNA copy.`;
    }
  }
}

function syncMerozygoteSwitches() {
  const { lactoseOn, glucoseOn } = environments.merozygote;
  for (const [name, isOn] of [["lactose", lactoseOn], ["glucose", glucoseOn]]) {
    merozygoteSwitches[name].button.setAttribute("aria-pressed", String(isOn));
    merozygoteSwitches[name].state.textContent = isOn ? "On" : "Off";
  }
}

function updateEnvironment(group, lactoseOn, glucoseOn) {
  environments[group] = { lactoseOn, glucoseOn };
  const groupModels = modelInstances.filter((model) => model.group === group);
  for (const model of groupModels) {
    model.setEnvironment(lactoseOn, glucoseOn);
  }
  if (group === "merozygote") {
    syncMerozygoteSwitches();
  }
  for (const model of groupModels) {
    model.updateModel();
  }
}

function refreshModelGroup(group) {
  for (const model of modelInstances) {
    if (model.group === group) {
      model.updateModel();
    }
  }
}

function getMerozygoteModels() {
  return modelInstances.filter((model) => model.group === "merozygote");
}

function describeMerozygoteStep(step, copies) {
  if (step === 1) {
    const sourcesFor = (selector) => copies
      .filter((copy) => selector(copy.getGenotype()))
      .map((copy) => copy.label.toLowerCase());
    const describeSources = (protein, sources) => {
      if (sources.length === 0) {
        return `No functional ${protein} is produced`;
      }
      const sourceText = sources.length === 2
        ? `${sources[0]} and ${sources[1]}`
        : `the ${sources[0]}`;
      return `Functional ${protein} is produced from ${sourceText}`;
    };
    const capSources = sourcesFor((genotype) => genotype.CAP === "CAP+");
    const repressorSources = sourcesFor((genotype) => genotype.I !== "I-");
    return `${describeSources("CAP", capSources)}; ${describeSources("repressor I", repressorSources)}.`;
  }

  if (step === 2) {
    const crossCopyMoves = [];
    for (const target of copies) {
      const targetGenotype = target.getGenotype();
      const targetState = target.getModelState();
      const capDonor = copies.find((copy) =>
        copy !== target && copy.getGenotype().CAP === "CAP+"
      );
      if (targetGenotype.CAP === "CAP-" && targetState.capActive && capDonor) {
        crossCopyMoves.push(`CAP from the ${capDonor.label.toLowerCase()} binds the ${target.label.toLowerCase()} CAP site`);
      }

      const repressorDonor = copies.find((copy) =>
        copy !== target && copy.getGenotype().I !== "I-"
      );
      if (targetGenotype.I === "I-" && targetState.repressorBound && repressorDonor) {
        crossCopyMoves.push(`repressor I from the ${repressorDonor.label.toLowerCase()} binds the ${target.label.toLowerCase()} operator`);
      }
    }

    return crossCopyMoves.length > 0
      ? `${crossCopyMoves.join("; ")}.`
      : copies.length > 1
        ? "CAP and repressor I move to their regulatory sites; functional proteins can act in trans between copies."
        : "Available CAP and repressor I move to the chromosome's regulatory sites according to genotype and cell conditions.";
  }

  if (step === 3) {
    const promoterCopies = copies.filter((copy) => copy.getModelState().promoterFunctional);
    if (promoterCopies.length === 0) {
      return "P− prevents RNA polymerase from binding either promoter.";
    }
    const names = promoterCopies.map((copy) => copy.label.toLowerCase());
    const sources = names.length === 2 ? `${names[0]} and ${names[1]} copies` : `the ${names[0]} copy`;
    return `RNA polymerase binds the functional promoter on ${sources}.`;
  }

  if (step === 4) {
    const activeCopies = copies.filter((copy) => {
      const state = copy.getModelState();
      return state.promoterFunctional && !state.repressorBound;
    });
    const blockedCopies = copies.filter((copy) => {
      const state = copy.getModelState();
      return state.promoterFunctional && state.repressorBound;
    });
    const promoterBlockedCopies = copies.filter((copy) => !copy.getModelState().promoterFunctional);
    if (activeCopies.length === 0) {
      return "No DNA copy produces RNA; transcription is blocked by its promoter or operator state.";
    }

    const activeNames = activeCopies.map((copy) => copy.label.toLowerCase());
    const activeSource = activeNames.length === 2
      ? `${activeNames[0]} and ${activeNames[1]} copies`
      : `the ${activeNames[0]} copy`;
    let note = `RNA polymerase transcribes ${activeSource}.`;
    if (blockedCopies.length > 0) {
      note += " Repressor I blocks transcription on the other copy.";
    }
    if (promoterBlockedCopies.length > 0) {
      note += " P− prevents transcription on the other copy.";
    }
    return note;
  }

  const activeCopies = copies.filter((copy) => {
    const state = copy.getModelState();
    return state.promoterFunctional && !state.repressorBound;
  });
  const describeProduct = (locus, product) => {
    const producingCopies = activeCopies.filter((copy) => copy.getGenotype()[locus] === `${locus}+`);
    if (producingCopies.length === 0) {
      return `no functional ${product} is produced`;
    }
    const sources = producingCopies.map((copy) => copy.label.toLowerCase());
    const sourceText = sources.length === 2
      ? `${sources[0]} and ${sources[1]}`
      : `the ${sources[0]}`;
    return `functional ${product} is produced from ${sourceText}`;
  };
  return `Overall expression is ${merozygoteExpressionElements.Y.result.textContent} for permease and ${merozygoteExpressionElements.Z.result.textContent} for beta-galactosidase; ${describeProduct("Y", "permease")} and ${describeProduct("Z", "beta-galactosidase")}.`;
}

function summarizeMerozygoteStep(step, copies) {
  const master = copies[0];
  master.summarizeStep(step, describeMerozygoteStep(step, copies));
}

function startMerozygoteAnimation() {
  const copies = getMerozygoteModels();
  if (copies.length === 0 || copies.some((copy) => copy.isAnimating())) {
    return;
  }

  for (const copy of copies) {
    copy.prepareSequence(5);
  }
  if (copies.length > 1) {
    copies[0].recordTransitionNote(1, "Functional CAP and repressor I can move between the chromosome and plasmid.");
  } else {
    copies[0].recordTransitionNote(1, "CAP and repressor I move to their regulatory sites according to the genotype and cell conditions.");
  }

  Promise.all(copies.map((copy) => copy.enterStep(1))).then(() => summarizeMerozygoteStep(1, copies));
}

async function advanceMerozygoteAnimation() {
  const copies = getMerozygoteModels();
  if (copies.length === 0 || copies.some((copy) => copy.isAnimating())) {
    return;
  }
  const nextStep = copies[0].getCurrentStep() + 1;
  if (nextStep > 5 || copies.some((copy) => copy.getCurrentStep() !== nextStep - 1)) {
    return;
  }

  const actions = copies.map((copy) => copy.enterStep(nextStep));
  if (nextStep === 2 && copies.length > 1) {
    copies[0].recordTransitionNote(
      1,
      "Functional CAP and repressor I move between copies and bind where genotype and cell conditions allow."
    );
    for (const target of copies) {
      const state = target.getModelState();
      const genotype = target.getGenotype();
      if (genotype.CAP === "CAP-" && state.functionalCAPPresent) {
        const donor = copies.find((copy) => copy !== target && copy.getGenotype().CAP === "CAP+");
        if (donor) {
          actions.push(donor.animateTransActingProteinTo(target, "CAP", state.capActive));
        }
      }
      if (genotype.I === "I-" && state.functionalRepressorPresent) {
        const donor = copies.find((copy) => copy !== target && copy.getGenotype().I !== "I-");
        if (donor) {
          actions.push(donor.animateTransActingProteinTo(target, "I", state.repressorBound));
        }
      }
    }
  }
  if (nextStep === 4) {
    const activeCopies = copies.filter((copy) => {
      const state = copy.getModelState();
      return state.promoterFunctional && !state.repressorBound;
    });
    const activeNames = activeCopies.map((copy) => copy.label.toLowerCase());
    const transition = activeNames.length === 0
      ? "RNA polymerase cannot transcribe a copy blocked by P− or repressor I."
      : `RNA polymerase proceeds to transcribe the ${activeNames.join(" and ")} ${activeNames.length === 1 ? "copy" : "copies"}.`;
    copies[0].recordTransitionNote(3, transition);
  }
  await Promise.all(actions);
  summarizeMerozygoteStep(nextStep, copies);
}

async function rewindMerozygoteAnimation() {
  const copies = getMerozygoteModels();
  if (copies.length === 0 || copies.some((copy) => copy.isAnimating()) || copies[0].getCurrentStep() <= 1) {
    return;
  }

  await Promise.all(copies.map((copy) => copy.moveToPreviousStep()));
  const currentStep = copies[0].getCurrentStep();
  summarizeMerozygoteStep(currentStep, copies);
  if (currentStep === 1) {
    for (const copy of copies) {
      copy.clearTransActingProteins();
    }
  }
}

function setSharedAnimationBusy(busy) {
  activeAnimationCount = Math.max(0, activeAnimationCount + (busy ? 1 : -1));
  const animationBusy = activeAnimationCount > 0;
  for (const model of modelInstances) {
    model.setControlsDisabled(animationBusy);
  }
  for (const control of [merozygoteSwitches.lactose.button, merozygoteSwitches.glucose.button, merozygoteResetButton]) {
    control.disabled = animationBusy;
  }
  for (const button of [addPlasmidButton, removePlasmidButton]) {
    if (button) {
      button.disabled = animationBusy;
    }
  }
}

function initializeModel(root, idPrefix, modelGroup, label) {
  const find = (id) => root.querySelector(`#${idPrefix}${id}`);
  const lactose = find("lactose");
  const glucose = find("glucose");
  const lactoseState = find("lactose-state");
  const glucoseState = find("glucose-state");
  const permeaseExpression = find("permease-expression");
  const permeaseCaption = find("permease-caption");
  const betaGalExpression = find("beta-gal-expression");
  const betaGalCaption = find("beta-gal-caption");
  const repressor = find("repressor");
  const capProtein = find("cap-protein");
  const operon = find("operon");
  // Short explanations beside a CAP / repressor that is functional but not acting. Merozygote strands only.
  const capNote = document.createElement("span");
  capNote.className = "operon-note cap-note";
  capNote.textContent = "CAP is functional, but does not enhance transcription, since cAMP is low.";
  capNote.hidden = true;
  const repressorNote = document.createElement("span");
  repressorNote.className = "operon-note repressor-note";
  repressorNote.textContent = "Repressor is functional, but bound to allolactose, so it cannot bind the operator.";
  repressorNote.hidden = true;
  if (modelGroup === "merozygote") {
    operon.append(capNote, repressorNote);
  }

  // Shown when idle and from step 2 on (proteins have gone to their sites); hidden at step 1 while they are made.
  function updateOperonNotes() {
    const state = getModelState();
    const visibleNow = modelGroup === "merozygote" && (currentStep === 0 || currentStep >= 2);
    capNote.hidden = !(visibleNow && state.functionalCAPPresent && !state.capActive);
    repressorNote.hidden = !(visibleNow && state.repressorInduced);
  }
  const diagramStatus = find("diagram-status");
  const playButton = find("play-transcription");
  const playLabel = find("play-label");
  const animationStatus = find("animation-status");
  const polymerase = find("transcription-polymerase");
  const nascentRna = find("nascent-rna");
  const rnaLabel = find("rna-label");
  const resetButton = find("reset");
  const capGene = find("cap-gene");
  const laciGene = find("laci-gene");
  const capSite = find("cap-site");
  const promoter = find("promoter");
  const operator = find("operator");
  const geneY = find("gene-y");
  const proteinSynthesisNote = find("protein-synthesis-note");
  const stepTranscript = find("step-transcript");
  const stepTranscriptList = find("step-transcript-list");
  const previousStepButton = find("previous-step");
  const nextStepButton = find("next-step");
  const genotypeButtons = [...root.querySelectorAll(".genotype-allele")];
  const interactiveControls = [lactose, glucose, resetButton, ...genotypeButtons, playButton];

  const genotype = {
    CAP: "CAP+",
    I: "I+",
    P: "P+",
    O: "O+",
    Z: "Z+",
    Y: "Y+"
  };
  const genotypeOptions = {
    CAP: ["CAP+", "CAP-"],
    I: ["I+", "I-", "I^s"],
    P: ["P+", "P-"],
    O: ["O+", "O^c"],
    Z: ["Z+", "Z-"],
    Y: ["Y+", "Y-"]
  };

  let sequenceStarted = false;
  let isAnimating = false;
  let currentStep = 0;
  let sequenceStepCount = 4;
  const stepAnimations = new Map();
  const stepStatuses = new Map();
  const stepNotes = new Map();
  const transitionNotes = new Map();
  const transActingProteins = new Set();

  function setFormattedText(element, text) {
    const notation = /([IO])\^([sc])/g;
    let previousIndex = 0;
    let match;
    element.replaceChildren();
    while ((match = notation.exec(text)) !== null) {
      element.append(document.createTextNode(text.slice(previousIndex, match.index)));
      element.append(document.createTextNode(match[1]));
      const superscript = document.createElement("sup");
      superscript.textContent = match[2];
      element.append(superscript);
      previousIndex = notation.lastIndex;
    }
    element.append(document.createTextNode(text.slice(previousIndex)));
  }

  function renderStepNotes() {
    stepTranscriptList.replaceChildren();
    for (const [step, note] of stepNotes) {
      const item = document.createElement("li");
      if (step === currentStep) {
        item.setAttribute("aria-current", "step");
      }
      setFormattedText(item, note);
      if (transitionNotes.has(step)) {
        const transitionList = document.createElement("ul");
        transitionList.className = "step-transition-list";
        const transitionItem = document.createElement("li");
        setFormattedText(transitionItem, transitionNotes.get(step));
        transitionList.append(transitionItem);
        item.append(transitionList);
      }
      stepTranscriptList.append(item);
    }
    stepTranscript.hidden = stepNotes.size === 0;
  }

  function recordStepNote(step, note) {
    stepNotes.set(step, note);
    renderStepNotes();
  }

  function recordTransitionNote(afterStep, note) {
    transitionNotes.set(afterStep, note);
    renderStepNotes();
  }

  function getModelState() {
    const lactoseOn = lactose.getAttribute("aria-pressed") === "true";
    const glucoseOn = glucose.getAttribute("aria-pressed") === "true";
    const sharedGenotypes = modelInstances
      .filter((model) => model.group === modelGroup)
      .map((model) => model.getGenotype());
    const functionalRepressorPresent = sharedGenotypes.some((copy) => copy.I !== "I-");
    const superRepressorPresent = sharedGenotypes.some((copy) => copy.I === "I^s");
    const functionalCAPPresent = sharedGenotypes.some((copy) => copy.CAP === "CAP+");
    const repressorBound = genotype.O === "O+"
      && (superRepressorPresent || (!lactoseOn && functionalRepressorPresent));
    return {
      lactoseOn,
      glucoseOn,
      repressorBound,
      repressorInduced: !superRepressorPresent
        && sharedGenotypes.some((copy) => copy.I === "I+")
        && lactoseOn,
      functionalRepressorPresent,
      superRepressorPresent,
      functionalCAPPresent,
      capActive: functionalCAPPresent && !glucoseOn,
      promoterFunctional: genotype.P === "P+"
    };
  }

  function updateStepButtons() {
    playLabel.textContent = sequenceStarted ? "Restart animation" : "Start animation";
    previousStepButton.hidden = !sequenceStarted;
    nextStepButton.hidden = !sequenceStarted;
    previousStepButton.disabled = isAnimating || currentStep <= 1;
    nextStepButton.disabled = isAnimating || currentStep >= sequenceStepCount;
  }

  function setAnimationBusy(busy) {
    isAnimating = busy;
    setSharedAnimationBusy(busy);
    updateStepButtons();
  }

  function resetTranscription() {
    for (const element of [polymerase, nascentRna, rnaLabel, capProtein, repressor]) {
      for (const animation of element.getAnimations()) {
        animation.cancel();
      }
    }
    for (const protein of transActingProteins) {
      for (const animation of protein.getAnimations()) {
        animation.cancel();
      }
      protein.remove();
    }
    transActingProteins.clear();
    operon.classList.remove("is-producing");
    capNote.hidden = true;
    repressorNote.hidden = true;
    capProtein.style.opacity = genotype.CAP === "CAP+" ? "" : "0";
    repressor.style.opacity = genotype.I !== "I-" ? "" : "0";
    proteinSynthesisNote.hidden = true;
    proteinSynthesisNote.textContent = "";
    sequenceStarted = false;
    currentStep = 0;
    sequenceStepCount = 4;
    isAnimating = false;
    stepAnimations.clear();
    stepStatuses.clear();
    stepNotes.clear();
    transitionNotes.clear();
    renderStepNotes();
    playLabel.textContent = "Start animation";
    animationStatus.textContent = "Ready to begin protein synthesis.";
    updateStepButtons();
    for (const control of interactiveControls) {
      control.disabled = false;
    }
  }

  function animateElement(element, keyframes, duration) {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    return element.animate(keyframes, {
      duration: reducedMotion ? 1 : duration,
      easing: "ease-in-out",
      fill: "forwards"
    });
  }

  function centerPositionInOperon(source, protein) {
    const operonBounds = operon.getBoundingClientRect();
    const sourceBounds = source.getBoundingClientRect();
    return {
      left: `${sourceBounds.left + sourceBounds.width / 2 - operonBounds.left - protein.offsetWidth / 2}px`,
      top: `${sourceBounds.top + sourceBounds.height / 2 - operonBounds.top - protein.offsetHeight / 2}px`
    };
  }

  function addAnimation(animations, animation) {
    animations.push(animation);
    return animation;
  }

  function animateProteinFromGene(protein, gene, bindingSite, duration, finalTransform, finalOpacity) {
    const sourcePosition = centerPositionInOperon(gene, protein);
    const targetPosition = centerPositionInOperon(bindingSite, protein);
    return animateElement(protein, [
      { ...sourcePosition, opacity: 0, transform: "none" },
      { ...targetPosition, opacity: finalOpacity, transform: finalTransform }
    ], duration);
  }

  function describeProteinBinding(state) {
    const capText = state.capActive
      ? "CAP binds the CAP site"
      : state.functionalCAPPresent
        ? "CAP stays unbound while glucose is present"
        : "No functional CAP is available to activate transcription";
    let repressorText;
    if (genotype.O === "O^c") {
      repressorText = "O^c prevents repressor I from binding the operator";
    } else if (state.repressorBound && state.superRepressorPresent) {
      repressorText = state.lactoseOn
        ? "I^s binds the O+ operator despite lactose"
        : "I^s binds the O+ operator";
    } else if (state.repressorBound) {
      repressorText = "I binds the O+ operator";
    } else if (!state.functionalRepressorPresent) {
      repressorText = "No functional repressor is available to bind the operator";
    } else if (state.lactoseOn) {
      repressorText = "I binds allolactose and stays off the operator";
    } else {
      repressorText = "The repressor is not bound to the operator";
    }
    return `${capText}. ${repressorText}.`;
  }

  function describeTranslation() {
    const state = getModelState();
    if (!state.promoterFunctional || state.repressorBound) {
      return `No RNA was produced from the ${label.toLowerCase()} copy, so lacY and lacZ were not translated.`;
    }
    const permeaseFunction = genotype.Y === "Y+" ? "functional" : "nonfunctional";
    const betaGalFunction = genotype.Z === "Z+" ? "functional" : "nonfunctional";
    const yAllele = genotype.Y.replace("-", "−");
    const zAllele = genotype.Z.replace("-", "−");
    return `The ${label.toLowerCase()} lacY transcript is translated into permease, which is ${permeaseFunction} with ${yAllele}. The lacZ transcript is translated into beta-galactosidase, which is ${betaGalFunction} with ${zAllele}.`;
  }

  function updateProductReadout(resultElement, captionElement, locus, gene, product, expression, state) {
    const allele = genotype[locus];
    const transcriptionBlocked = !state.promoterFunctional || state.repressorBound;
    resultElement.textContent = allele === `${locus}-` ? "No expression" : expression;

    if (transcriptionBlocked) {
      const reason = !state.promoterFunctional
        ? "P− prevents transcription."
        : state.superRepressorPresent
          ? "I^s remains bound to O+."
          : "I binds O+ while lactose is absent.";
      const productStatus = allele === `${locus}-`
        ? `${gene}− would not produce functional ${product}.`
        : `No ${product} is produced.`;
      setFormattedText(captionElement, `${reason} ${productStatus}`);
    } else {
      const activationNote = state.capActive
        ? "Active CAP boosts transcription."
        : !state.functionalCAPPresent
          ? "No functional CAP is available to activate transcription."
          : "Glucose limits CAP activation.";
      const productStatus = allele === `${locus}-`
        ? `${gene}− is transcribed, but the ${product} it encodes is nonfunctional.`
        : `${gene}+ produces functional ${product}.`;
      setFormattedText(captionElement, `${productStatus} ${activationNote}`);
    }
  }

  function setStepStatus(step, message) {
    const status = `Step ${step} of ${sequenceStepCount}: ${message}`;
    animationStatus.textContent = status;
    stepStatuses.set(step, status);
  }

  async function enterStep(step) {
    const state = getModelState();
    const animations = [];
    currentStep = step;
    updateOperonNotes();
    stepAnimations.set(step, animations);
    setAnimationBusy(true);

    const promoterPosition = centerPositionInOperon(promoter, polymerase);
    const operatorPosition = centerPositionInOperon(operator, polymerase);
    const geneYPosition = centerPositionInOperon(geneY, polymerase);
    const rnaStartPosition = centerPositionInOperon(promoter, nascentRna);
    const rnaEndPosition = centerPositionInOperon(geneY, nascentRna);
    const rnaStartLabel = centerPositionInOperon(promoter, rnaLabel);
    const rnaEndLabel = centerPositionInOperon(geneY, rnaLabel);
    const rnaLength = `${parseFloat(rnaEndPosition.left) - parseFloat(rnaStartPosition.left)}px`;

    try {
      if (step === 1) {
        operon.classList.add("is-producing");
        recordStepNote(step, "The crp and lacI genes are transcribed, then translated to produce CAP and repressor I.");
        proteinSynthesisNote.hidden = false;
        proteinSynthesisNote.textContent = "The crp and lacI genes are transcribed, then translated to produce CAP and repressor I.";
        setStepStatus(step, "Watch the proteins form, then press Next step when ready.");
        const productionAnimations = [];
        if (genotype.CAP === "CAP+") {
          productionAnimations.push(addAnimation(
            animations,
            animateProteinFromGene(capProtein, capGene, capGene, 2100, "none", 1)
          ).finished);
        } else {
          capProtein.style.opacity = "0";
        }
        if (genotype.I !== "I-") {
          productionAnimations.push(addAnimation(
            animations,
            animateProteinFromGene(repressor, laciGene, laciGene, 2100, "none", 1)
          ).finished);
        } else {
          repressor.style.opacity = "0";
        }
        await Promise.all(productionAnimations);
        setStepStatus(step, "CAP and repressor I are ready. Press Next step to see where they bind.");
        return;
      }

      if (step === 2) {
        operon.classList.add("is-producing");
        if (modelGroup !== "merozygote") {
          recordTransitionNote(1, "The proteins move to their regulatory sites according to the genotype and cell conditions.");
        }
        recordStepNote(step, "CAP and repressor I move to their sites. Whether they bind depends on the genotype and cell conditions.");
        proteinSynthesisNote.hidden = false;
        proteinSynthesisNote.textContent = "The proteins move to their regulatory sites according to the genotype and cell conditions.";
        setStepStatus(step, "CAP and repressor I are moving to their sites.");
        const bindingAnimations = [];
        if (genotype.CAP === "CAP+") {
          bindingAnimations.push(addAnimation(animations, animateProteinFromGene(
            capProtein,
            capGene,
            capSite,
            1600,
            state.capActive ? "translateY(0)" : "translateY(-27px)",
            state.capActive ? 1 : 0.15
          )).finished);
        }
        if (genotype.I !== "I-") {
          bindingAnimations.push(addAnimation(animations, animateProteinFromGene(
            repressor,
            laciGene,
            operator,
            1600,
            state.repressorBound ? "none" : "translateY(-35px) scale(.9)",
            1
          )).finished);
        }
        await Promise.all(bindingAnimations);
        operon.classList.remove("is-producing");
        recordStepNote(step, describeProteinBinding(state));
        setFormattedText(proteinSynthesisNote, describeProteinBinding(state));
        setStepStatus(step, "Protein binding is shown. Press Next step to bring in RNA polymerase.");
        return;
      }

      if (step === 3) {
        recordTransitionNote(2, "RNA polymerase approaches the promoter.");
        recordStepNote(step, state.promoterFunctional
          ? "RNA polymerase binds to the functional P+ promoter."
          : "The P− promoter allele prevents RNA polymerase binding, so transcription cannot start.");
        setStepStatus(step, "RNA polymerase approaches the promoter.");
        const polymeraseStagingPosition = { left: promoterPosition.left, top: "54px" };
        const arrival = addAnimation(animations, animateElement(polymerase, [
          { left: "-8%", top: polymeraseStagingPosition.top, opacity: 0, transform: "scale(.8)" },
          { ...polymeraseStagingPosition, opacity: 1, transform: "scale(1)" }
        ], 850));
        await arrival.finished;

        if (!state.promoterFunctional) {
          const fallOff = addAnimation(animations, animateElement(polymerase, [
            { ...polymeraseStagingPosition, opacity: 1, transform: "scale(1)" },
            { left: "-8%", top: polymeraseStagingPosition.top, opacity: 0, transform: "scale(.8)" }
          ], 550));
          await fallOff.finished;
          setStepStatus(step, "P− prevents polymerase from binding; transcription cannot start.");
          return;
        }

        const promoterBinding = addAnimation(animations, animateElement(polymerase, [
          { ...polymeraseStagingPosition, opacity: 1, transform: "scale(1)" },
          { ...promoterPosition, opacity: 1, transform: "scale(1)" }
        ], 350));
        await promoterBinding.finished;

        const promoterPause = addAnimation(animations, animateElement(polymerase, [
          { ...promoterPosition, transform: "scale(1)" },
          { ...promoterPosition, transform: "scale(1)" }
        ], 550));
        await promoterPause.finished;
        setStepStatus(step, "RNA polymerase is at the promoter. Press Next step to begin transcription.");
        return;
      }

      if (step === 5) {
        const translationNote = describeTranslation();
        proteinSynthesisNote.hidden = false;
        setFormattedText(proteinSynthesisNote, translationNote);
        recordStepNote(step, translationNote);
        setStepStatus(step, "Translation is complete; see whether both proteins are functional.");
        return;
      }

      if (!state.promoterFunctional) {
        if (modelGroup !== "merozygote") {
          recordTransitionNote(3, "P− prevents transcription from this DNA copy.");
        }
        recordStepNote(step, "The P− promoter prevents RNA polymerase from transcribing this copy; no RNA is produced.");
        setStepStatus(step, "P− prevents transcription; no RNA is made from this copy.");
        return;
      }

      if (state.repressorBound) {
        if (modelGroup !== "merozygote") {
          recordTransitionNote(3, "RNA polymerase moves toward the operator.");
        }
        recordStepNote(step, "The repressor blocks polymerase, which falls off without producing RNA.");
        setStepStatus(step, "RNA polymerase moves toward the operator.");
        await addAnimation(animations, animateElement(polymerase, [
          { ...promoterPosition, opacity: 1, transform: "scale(1)" },
          { ...operatorPosition, opacity: 1, transform: "scale(1)", offset: 0.72 },
          { ...operatorPosition, opacity: 1, transform: "translateY(-46px) scale(.8)" }
        ], 1150)).finished;
        setStepStatus(step, "Repressor I blocks transcription; polymerase falls off and no RNA is made.");
        return;
      }

      if (modelGroup !== "merozygote") {
        recordTransitionNote(3, "RNA polymerase transcribes lacZ and lacY.");
      }
      recordStepNote(step, "RNA polymerase transcribes lacZ and lacY, building an RNA molecule.");
      setStepStatus(step, "RNA polymerase transcribes lacZ and lacY.");
      await Promise.all([
        addAnimation(animations, animateElement(polymerase, [
          { ...promoterPosition },
          { ...geneYPosition }
        ], 3200)).finished,
        addAnimation(animations, animateElement(nascentRna, [
          { ...rnaStartPosition, top: "70px", width: "0px", opacity: 0 },
          { ...rnaStartPosition, top: "70px", width: rnaLength, opacity: 1 }
        ], 3200)).finished,
        addAnimation(animations, animateElement(rnaLabel, [
          { ...rnaStartLabel, opacity: 0 },
          { ...rnaEndLabel, opacity: 1 }
        ], 3200)).finished
      ]);
      recordStepNote(step, "The transcription run is complete and an RNA molecule has been produced.");
      setStepStatus(step, "Transcription is complete; an RNA molecule has been produced.");
    } finally {
      setAnimationBusy(false);
    }
  }

  async function startAnimation() {
    resetTranscription();
    const state = getModelState();
    sequenceStepCount = !state.promoterFunctional ? 3 : state.repressorBound ? 4 : 5;
    sequenceStarted = true;
    updateStepButtons();
    await enterStep(1);
  }

  async function moveToPreviousStep() {
    if (isAnimating || currentStep <= 1) {
      return;
    }

    setAnimationBusy(true);
    const leavingStep = currentStep;
    const animations = stepAnimations.get(leavingStep) || [];
    const animationsByElement = new Map();
    for (const animation of animations) {
      const target = animation.effect.target;
      if (!animationsByElement.has(target)) {
        animationsByElement.set(target, []);
      }
      animationsByElement.get(target).push(animation);
    }

    try {
      await Promise.all([...animationsByElement.values()].map(async (elementAnimations) => {
        for (const animation of elementAnimations.reverse()) {
          animation.reverse();
          await animation.finished;
        }
      }));
      for (const animation of animations) {
        animation.cancel();
      }
      stepAnimations.delete(leavingStep);
      currentStep -= 1;
      updateOperonNotes();
      renderStepNotes();
      if (currentStep === 1) {
        operon.classList.add("is-producing");
        proteinSynthesisNote.textContent = "The crp and lacI genes are transcribed, then translated to produce CAP and repressor I.";
      } else {
        operon.classList.remove("is-producing");
        setFormattedText(proteinSynthesisNote, describeProteinBinding(getModelState()));
      }
      proteinSynthesisNote.hidden = false;
      animationStatus.textContent = stepStatuses.get(currentStep);
    } finally {
      setAnimationBusy(false);
    }
  }

  function updateGenotypeButtons() {
    for (const button of genotypeButtons) {
      const locus = button.dataset.locus;
      const options = genotypeOptions[locus];
      const currentIndex = options.indexOf(genotype[locus]);
      const nextAllele = options[(currentIndex + 1) % options.length];
      setFormattedText(button, genotype[locus]);
      button.classList.toggle("is-mutant", genotype[locus] !== `${locus}+`);
      button.setAttribute("aria-label", `${locus} allele ${genotype[locus]}; activate to change to ${nextAllele}`);
      button.title = `Change ${locus} to ${nextAllele}`;
    }
  }

  function updateModel() {
    resetTranscription();
    const state = getModelState();

    lactoseState.textContent = state.lactoseOn ? "On" : "Off";
    glucoseState.textContent = state.glucoseOn ? "On" : "Off";
    updateGenotypeButtons();

    // A copy with I- or CAP- has no protein of its own, but functional protein made by the
    // other copy acts on it in trans. Show it in place now, as the animation does at step 2.
    // Functional repressor acts in trans, so every copy shows it: on the operator when it binds,
    // raised (with allolactose, if released) when it cannot.
    const repressorShown = state.functionalRepressorPresent;
    // Functional CAP acts in trans, so every copy shows it. It is faint unless glucose is off.
    const capShown = state.functionalCAPPresent;

    repressor.classList.toggle("is-released", repressorShown && state.repressorInduced);
    repressor.classList.toggle("is-unbound", !state.repressorBound);
    repressor.classList.toggle("is-inactive", !repressorShown);
    repressor.style.transform = state.repressorBound && repressorShown ? "" : "translateY(-35px) scale(.9)";
    repressor.style.opacity = repressorShown ? "" : "0";
    capProtein.classList.toggle("is-active", capShown && state.capActive);
    capProtein.style.opacity = capShown ? "" : "0";
    updateOperonNotes();
    operon.classList.toggle("is-transcribing", state.promoterFunctional && !state.repressorBound);

    if (state.repressorBound) {
      setFormattedText(diagramStatus, state.superRepressorPresent
        ? "I^s bound to operator"
        : "I bound to operator");
    } else if (!state.functionalRepressorPresent) {
      diagramStatus.textContent = "I− cannot bind operator";
    } else if (genotype.O === "O^c") {
      setFormattedText(diagramStatus, "O^c resists repressor binding");
    } else if (state.repressorInduced) {
      diagramStatus.textContent = "I bound to allolactose";
    }

    const transcriptionBlocked = !state.promoterFunctional || state.repressorBound;
    const expression = transcriptionBlocked
      ? "No expression"
      : state.capActive
        ? "Enhanced expression"
        : "Low expression";
    if (modelGroup === "single") {
      updateProductReadout(
        permeaseExpression,
        permeaseCaption,
        "Y",
        "lacY",
        "permease",
        expression,
        state
      );
      updateProductReadout(
        betaGalExpression,
        betaGalCaption,
        "Z",
        "lacZ",
        "beta-galactosidase",
        expression,
        state
      );
    } else {
      updateMerozygoteReadouts();
    }
  }

  for (const toggle of [lactose, glucose]) {
    toggle.addEventListener("click", () => {
      const isOn = toggle.getAttribute("aria-pressed") === "true";
      const nextValue = !isOn;
      const current = environments[modelGroup];
      updateEnvironment(
        modelGroup,
        toggle === lactose ? nextValue : current.lactoseOn,
        toggle === glucose ? nextValue : current.glucoseOn
      );
    });
  }

  for (const button of genotypeButtons) {
    button.addEventListener("click", () => {
      const locus = button.dataset.locus;
      const options = genotypeOptions[locus];
      const currentIndex = options.indexOf(genotype[locus]);
      genotype[locus] = options[(currentIndex + 1) % options.length];
      if (locus === "I" || locus === "CAP") {
        refreshModelGroup(modelGroup);
      } else {
        updateModel();
      }
    });
  }

  playButton.addEventListener("click", () => {
    if (modelGroup === "merozygote") {
      startMerozygoteAnimation();
    } else {
      startAnimation();
    }
  });
  previousStepButton.addEventListener("click", () => {
    if (modelGroup === "merozygote") {
      rewindMerozygoteAnimation();
    } else {
      moveToPreviousStep();
    }
  });
  nextStepButton.addEventListener("click", () => {
    if (sequenceStarted && !isAnimating && currentStep < sequenceStepCount) {
      if (modelGroup === "merozygote") {
        advanceMerozygoteAnimation();
      } else {
        enterStep(currentStep + 1);
      }
    }
  });
  resetButton.addEventListener("click", () => {
    updateEnvironment(modelGroup, true, true);
  });

  return {
    group: modelGroup,
    label,
    updateModel,
    getGenotype() {
      return genotype;
    },
    getModelState,
    getCurrentStep() {
      return currentStep;
    },
    isAnimating() {
      return isAnimating;
    },
    enterStep,
    moveToPreviousStep,
    prepareSequence(stepCount) {
      resetTranscription();
      sequenceStepCount = stepCount;
      sequenceStarted = true;
      updateStepButtons();
    },
    summarizeStep(step, note) {
      proteinSynthesisNote.hidden = false;
      setFormattedText(proteinSynthesisNote, note);
      recordStepNote(step, note);
      setStepStatus(step, note);
    },
    recordTransitionNote,
    getBindingSite(proteinType) {
      return proteinType === "CAP" ? capSite : operator;
    },
    async animateTransActingProteinTo(targetModel, proteinType, engaged = true) {
      const sourceProtein = proteinType === "CAP" ? capProtein : repressor;
      const sourceGene = proteinType === "CAP" ? capGene : laciGene;
      const movingProtein = sourceProtein.cloneNode(true);
      movingProtein.removeAttribute("id");
      movingProtein.classList.add("trans-acting-protein");
      movingProtein.style.opacity = "1";
      movingProtein.style.transform = "none";
      operon.append(movingProtein);
      transActingProteins.add(movingProtein);

      const sourcePosition = centerPositionInOperon(sourceGene, movingProtein);
      const targetPosition = centerPositionInOperon(
        targetModel.getBindingSite(proteinType),
        movingProtein
      );
      // Where it rests matches a protein made on this copy: CAP without cAMP is faint and raised;
      // a repressor that is not bound to the operator is raised.
      let resting = { opacity: 1, transform: "none" };
      if (!engaged) {
        resting = proteinType === "CAP"
          ? { opacity: 0.15, transform: "translateY(-27px)" }
          : { opacity: 1, transform: "translateY(-35px) scale(.9)" };
      }
      const animation = animateElement(movingProtein, [
        { ...sourcePosition, opacity: 0, transform: "none" },
        { ...targetPosition, ...resting }
      ], 1600);
      const animations = stepAnimations.get(2) || [];
      animations.push(animation);
      stepAnimations.set(2, animations);

      setSharedAnimationBusy(true);
      try {
        await animation.finished;
      } finally {
        setSharedAnimationBusy(false);
      }
    },
    clearTransActingProteins() {
      for (const protein of transActingProteins) {
        for (const animation of protein.getAnimations()) {
          animation.cancel();
        }
        protein.remove();
      }
      transActingProteins.clear();
    },
    setControlsDisabled(disabled) {
      for (const control of interactiveControls) {
        control.disabled = disabled;
      }
      if (disabled) {
        previousStepButton.disabled = true;
        nextStepButton.disabled = true;
      } else {
        updateStepButtons();
      }
    },
    setEnvironment(lactoseOn, glucoseOn) {
      lactose.setAttribute("aria-pressed", String(lactoseOn));
      glucose.setAttribute("aria-pressed", String(glucoseOn));
    }
  };
}

function prefixModelIds(root, prefix) {
  const elements = [root, ...root.querySelectorAll("*")];
  const idMap = new Map();
  for (const element of elements) {
    if (element.id) {
      idMap.set(element.id, `${prefix}${element.id}`);
      element.id = `${prefix}${element.id}`;
    }
  }

  const idReferenceAttributes = ["aria-labelledby", "aria-describedby", "aria-controls", "for"];
  for (const element of elements) {
    for (const attribute of idReferenceAttributes) {
      const value = element.getAttribute(attribute);
      if (value) {
        element.setAttribute(attribute, value.split(/\s+/).map((id) => idMap.get(id) || id).join(" "));
      }
    }
  }
}

function cloneModelRoot(sourceRoot, prefix, className, eyebrow, heading, tag, dnaLabel, genotypeLabel) {
  const modelRoot = sourceRoot.cloneNode(true);
  prefixModelIds(modelRoot, prefix);
  modelRoot.classList.add(className);
  modelRoot.querySelector(".readout-grid").remove();
  modelRoot.querySelector(".model-heading .eyebrow").textContent = eyebrow;
  modelRoot.querySelector(".model-heading h2").textContent = heading;
  modelRoot.querySelector(".model-tag").textContent = tag;
  modelRoot.querySelector(".diagram-label span:last-child").textContent = dnaLabel;
  modelRoot.querySelector(".genotype-control > .control-label").textContent = genotypeLabel;
  modelRoot.querySelector(".genotype-loci").setAttribute(
    "aria-label",
    `${genotypeLabel}; click an allele to cycle its variant`
  );
  return modelRoot;
}

const chromosomeRoot = document.querySelector("#model");
const chromosomeModel = initializeModel(chromosomeRoot, "", "single", "Cell");
modelInstances.push(chromosomeModel);
chromosomeModel.updateModel();

const merozygoteChromosomeContainer = document.querySelector("#merozygote-chromosome-container");
const merozygoteChromosomeRoot = cloneModelRoot(
  chromosomeRoot,
  "mero-chromosome-",
  "merozygote-chromosome",
  "THE CHROMOSOME",
  "Chromosome lac operon",
  "CHROMOSOME DNA",
  "CHROMOSOME LAC OPERON",
  "Chromosome genotype"
);
merozygoteChromosomeContainer.append(merozygoteChromosomeRoot);

const merozygoteChromosomeModel = initializeModel(
  merozygoteChromosomeRoot,
  "mero-chromosome-",
  "merozygote",
  "Chromosome"
);
modelInstances.push(merozygoteChromosomeModel);
merozygoteChromosomeModel.setEnvironment(environments.merozygote.lactoseOn, environments.merozygote.glucoseOn);
refreshModelGroup("merozygote");

const merozygoteDiagramContainer = document.querySelector("#merozygote-diagram-container");
const sharedDiagram = merozygoteChromosomeRoot.querySelector(".diagram-wrap");
const sharedTranscript = merozygoteChromosomeRoot.querySelector(".step-transcript");
const sharedStrands = document.createElement("div");
sharedStrands.className = "merozygote-strands";
sharedDiagram.querySelector(".diagram-label span:first-child").textContent = "MEROZYGOTE";
sharedDiagram.querySelector(".diagram-label span:last-child").textContent = "CHROMOSOME ONLY";
sharedDiagram.insertBefore(sharedStrands, merozygoteChromosomeRoot.querySelector(".operon"));

function appendMerozygoteStrand(modelRoot, strandName) {
  const strand = document.createElement("div");
  strand.className = "merozygote-strand";
  const strandLabel = document.createElement("div");
  strandLabel.className = "merozygote-strand-label";
  strandLabel.textContent = strandName;
  const strandHeader = document.createElement("div");
  strandHeader.className = "merozygote-strand-header";
  strandHeader.append(strandLabel, modelRoot.querySelector(".genotype-control"));
  strand.append(
    strandHeader,
    modelRoot.querySelector(".operon"),
    modelRoot.querySelector(".diagram-legend")
  );
  sharedStrands.append(strand);
  strand.dataset.strand = strandName;
  // Everything useful has been moved into the shared diagram; hide the leftover shell.
  modelRoot.hidden = true;
  return strand;
}

appendMerozygoteStrand(merozygoteChromosomeRoot, "CHROMOSOME DNA");
merozygoteDiagramContainer.append(sharedDiagram, sharedTranscript);

for (const [name, { button }] of Object.entries(merozygoteSwitches)) {
  button.addEventListener("click", () => {
    const current = environments.merozygote;
    updateEnvironment(
      "merozygote",
      name === "lactose" ? !current.lactoseOn : current.lactoseOn,
      name === "glucose" ? !current.glucoseOn : current.glucoseOn
    );
  });
}
merozygoteResetButton.addEventListener("click", () => {
  updateEnvironment("merozygote", true, true);
});

addPlasmidButton = document.querySelector("#add-plasmid");
removePlasmidButton = document.querySelector("#remove-plasmid");
const plasmidStatus = document.querySelector("#plasmid-status");
const plasmidContainer = document.querySelector("#plasmid-model-container");
let plasmidModel = null;
let plasmidRoot = null;
let plasmidStrand = null;

function setPlasmidPresent(present) {
  addPlasmidButton.hidden = present;
  removePlasmidButton.hidden = !present;
  addPlasmidButton.setAttribute("aria-expanded", String(present));
  removePlasmidButton.setAttribute("aria-expanded", String(present));
  sharedDiagram.querySelector(".diagram-label span:last-child").textContent = present
    ? "CHROMOSOME + PLASMID"
    : "CHROMOSOME ONLY";
  plasmidStatus.textContent = present
    ? "The plasmid has its own editable genotype; both DNA copies share one animation."
    : "Add a plasmid to create a partial diploid cell.";
}

addPlasmidButton.addEventListener("click", () => {
  if (plasmidModel) {
    return;
  }
  plasmidRoot = cloneModelRoot(
    chromosomeRoot,
    "plasmid-",
    "plasmid-model",
    "THE ADDED PLASMID",
    "Plasmid lac operon",
    "PLASMID DNA",
    "PLASMID LAC OPERON",
    "Plasmid genotype"
  );
  plasmidContainer.append(plasmidRoot);

  plasmidModel = initializeModel(plasmidRoot, "plasmid-", "merozygote", "Plasmid");
  modelInstances.push(plasmidModel);
  plasmidModel.setEnvironment(environments.merozygote.lactoseOn, environments.merozygote.glucoseOn);
  refreshModelGroup("merozygote");

  plasmidStrand = appendMerozygoteStrand(plasmidRoot, "PLASMID DNA");
  plasmidRoot.querySelector(".diagram-wrap").remove();
  plasmidRoot.querySelector(".step-transcript").remove();
  const plasmidDisclaimer = plasmidRoot.querySelector(".model-disclaimer");
  if (plasmidDisclaimer) {
    plasmidDisclaimer.remove();
  }

  setPlasmidPresent(true);
  removePlasmidButton.focus();
});

removePlasmidButton.addEventListener("click", () => {
  if (!plasmidModel) {
    return;
  }
  modelInstances.splice(modelInstances.indexOf(plasmidModel), 1);
  plasmidStrand.remove();
  plasmidRoot.remove();
  plasmidModel = null;
  plasmidRoot = null;
  plasmidStrand = null;

  setPlasmidPresent(false);
  // Re-evaluate the chromosome alone; this also resets any animation in progress.
  refreshModelGroup("merozygote");
  addPlasmidButton.focus();
});
