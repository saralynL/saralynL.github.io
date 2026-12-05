const lactose = document.querySelector("#lactose");
const glucose = document.querySelector("#glucose");
const lactoseState = document.querySelector("#lactose-state");
const glucoseState = document.querySelector("#glucose-state");
const expressionResult = document.querySelector("#expression-result");
const expressionCaption = document.querySelector("#expression-caption");
const repressor = document.querySelector("#repressor");
const capProtein = document.querySelector("#cap-protein");
const operon = document.querySelector("#operon");
const diagramStatus = document.querySelector("#diagram-status");
const playButton = document.querySelector("#play-transcription");
const playLabel = document.querySelector("#play-label");
const animationStatus = document.querySelector("#animation-status");
const polymerase = document.querySelector("#transcription-polymerase");
const nascentRna = document.querySelector("#nascent-rna");
const rnaLabel = document.querySelector("#rna-label");
const resetButton = document.querySelector("#reset");
const capGene = document.querySelector("#cap-gene");
const laciGene = document.querySelector("#laci-gene");
const capSite = document.querySelector("#cap-site");
const promoter = document.querySelector("#promoter");
const operator = document.querySelector("#operator");
const geneY = document.querySelector("#gene-y");
const proteinSynthesisNote = document.querySelector("#protein-synthesis-note");
const previousStepButton = document.querySelector("#previous-step");
const nextStepButton = document.querySelector("#next-step");
const genotypeButtons = [...document.querySelectorAll(".genotype-allele")];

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

function getModelState() {
  const lactoseOn = lactose.getAttribute("aria-pressed") === "true";
  const glucoseOn = glucose.getAttribute("aria-pressed") === "true";
  const repressorBound = genotype.I !== "I-"
    && genotype.O === "O+"
    && (genotype.I === "I^s" || !lactoseOn);
  return {
    lactoseOn,
    glucoseOn,
    repressorBound,
    repressorInduced: genotype.I === "I+" && lactoseOn,
    capActive: genotype.CAP === "CAP+" && !glucoseOn,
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
  for (const control of [lactose, glucose, resetButton, ...genotypeButtons, playButton]) {
    control.disabled = busy;
  }
  updateStepButtons();
}

function resetTranscription() {
  for (const element of [polymerase, nascentRna, rnaLabel, capProtein, repressor]) {
    for (const animation of element.getAnimations()) {
      animation.cancel();
    }
  }
  operon.classList.remove("is-producing");
  proteinSynthesisNote.hidden = true;
  proteinSynthesisNote.textContent = "";
  sequenceStarted = false;
  currentStep = 0;
  sequenceStepCount = 4;
  isAnimating = false;
  stepAnimations.clear();
  stepStatuses.clear();
  playLabel.textContent = "Start animation";
  animationStatus.textContent = "Ready to begin protein synthesis.";
  updateStepButtons();
  for (const control of [lactose, glucose, resetButton, ...genotypeButtons, playButton]) {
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
  const capText = genotype.CAP === "CAP-"
    ? "CAP− is nonfunctional and cannot activate transcription"
    : state.capActive
      ? "CAP binds the CAP site"
      : "CAP stays unbound while glucose is present";
  let repressorText;
  if (genotype.O === "O^c") {
    repressorText = "O^c prevents repressor I from binding the operator";
  } else if (genotype.I === "I-") {
    repressorText = "I− is nonfunctional and cannot bind the operator";
  } else if (genotype.I === "I^s") {
    repressorText = "I^s binds the O+ operator despite lactose";
  } else if (state.lactoseOn) {
    repressorText = "I binds allolactose and stays off the operator";
  } else {
    repressorText = "I binds the O+ operator";
  }
  return `${capText}. ${repressorText}.`;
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
      proteinSynthesisNote.hidden = false;
      proteinSynthesisNote.textContent = "The crp and lacI genes are transcribed, then translated to produce CAP and repressor I.";
      setStepStatus(step, "Watch the proteins form, then press Next step when ready.");
      await Promise.all([
        addAnimation(animations, animateProteinFromGene(capProtein, capGene, capGene, 2100, "none", 1)).finished,
        addAnimation(animations, animateProteinFromGene(repressor, laciGene, laciGene, 2100, "none", 1)).finished
      ]);
      setStepStatus(step, "CAP and repressor I are ready. Press Next step to see where they bind.");
      return;
    }

    if (step === 2) {
      operon.classList.add("is-producing");
      proteinSynthesisNote.hidden = false;
      proteinSynthesisNote.textContent = "The proteins move to their regulatory sites according to the genotype and cell conditions.";
      setStepStatus(step, "CAP and repressor I are moving to their sites.");
      await Promise.all([
        addAnimation(animations, animateProteinFromGene(
          capProtein,
          capGene,
          capSite,
          1600,
          state.capActive ? "translateY(0)" : "translateY(-27px)",
          state.capActive ? 1 : 0.15
        )).finished,
        addAnimation(animations, animateProteinFromGene(
          repressor,
          laciGene,
          operator,
          1600,
          state.repressorBound ? "none" : "translateY(-35px) scale(.9)",
          genotype.I === "I-" ? 0.3 : 1
        )).finished
      ]);
      operon.classList.remove("is-producing");
      proteinSynthesisNote.textContent = describeProteinBinding(state);
      setStepStatus(step, "Protein binding is shown. Press Next step to bring in RNA polymerase.");
      return;
    }

    if (step === 3) {
      setStepStatus(step, "RNA polymerase approaches the promoter.");
      const arrival = addAnimation(animations, animateElement(polymerase, [
        { left: "-8%", top: promoterPosition.top, opacity: 0, transform: "scale(.8)" },
        { ...promoterPosition, opacity: 1, transform: "scale(1)" }
      ], 850));
      await arrival.finished;

      if (!state.promoterFunctional) {
        const fallOff = addAnimation(animations, animateElement(polymerase, [
          { ...promoterPosition, opacity: 1, transform: "scale(1)" },
          { ...promoterPosition, opacity: 1, transform: "translateY(-46px) scale(.8)" }
        ], 550));
        await fallOff.finished;
        setStepStatus(step, "P− prevents polymerase from binding; transcription cannot start.");
        return;
      }

      const promoterPause = addAnimation(animations, animateElement(polymerase, [
        { ...promoterPosition, transform: "scale(1)" },
        { ...promoterPosition, transform: "scale(1)" }
      ], 550));
      await promoterPause.finished;
      setStepStatus(step, "RNA polymerase is at the promoter. Press Next step to begin transcription.");
      return;
    }

    if (state.repressorBound) {
      setStepStatus(step, "RNA polymerase moves toward the operator.");
      await addAnimation(animations, animateElement(polymerase, [
        { ...promoterPosition, opacity: 1, transform: "scale(1)" },
        { ...operatorPosition, opacity: 1, transform: "scale(1)", offset: 0.72 },
        { ...operatorPosition, opacity: 1, transform: "translateY(-46px) scale(.8)" }
      ], 1150)).finished;
      setStepStatus(step, "Repressor I blocks transcription; polymerase falls off and no RNA is made.");
      return;
    }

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
    setStepStatus(step, "Transcription is complete; an RNA molecule has been produced.");
  } finally {
    setAnimationBusy(false);
  }
}

async function startAnimation() {
  resetTranscription();
  sequenceStepCount = genotype.P === "P-" ? 3 : 4;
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
    if (currentStep === 1) {
      operon.classList.add("is-producing");
      proteinSynthesisNote.textContent = "The crp and lacI genes are transcribed, then translated to produce CAP and repressor I.";
    } else {
      operon.classList.remove("is-producing");
      proteinSynthesisNote.textContent = describeProteinBinding(getModelState());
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
    button.textContent = genotype[locus];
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

  repressor.classList.toggle("is-released", state.repressorInduced);
  repressor.classList.toggle("is-unbound", !state.repressorBound);
  repressor.classList.toggle("is-inactive", genotype.I === "I-");
  repressor.style.transform = state.repressorBound ? "" : "translateY(-35px) scale(.9)";
  repressor.style.opacity = genotype.I === "I-" ? "0.35" : "";
  capProtein.classList.toggle("is-active", state.capActive);
  operon.classList.toggle("is-transcribing", state.promoterFunctional && !state.repressorBound);

  if (state.repressorBound) {
    diagramStatus.textContent = genotype.I === "I^s"
      ? "I^s bound to operator"
      : "I bound to operator";
  } else if (genotype.I === "I-") {
    diagramStatus.textContent = "I− cannot bind operator";
  } else if (genotype.O === "O^c") {
    diagramStatus.textContent = "O^c resists repressor binding";
  } else if (state.repressorInduced) {
    diagramStatus.textContent = "I bound to allolactose";
  }

  const nonfunctionalProducts = [];
  if (genotype.Z === "Z-") {
    nonfunctionalProducts.push("lacZ");
  }
  if (genotype.Y === "Y-") {
    nonfunctionalProducts.push("lacY");
  }
  const productNote = nonfunctionalProducts.length
    ? ` ${nonfunctionalProducts.join(" and ")} ${nonfunctionalProducts.length === 1 ? "is" : "are"} nonfunctional, preventing functional products even when transcription is permitted.`
    : "";

  if (!state.promoterFunctional) {
    expressionResult.textContent = "No expression";
    expressionCaption.textContent = `P− prevents transcription from starting.${productNote}`;
  } else if (state.repressorBound) {
    expressionResult.textContent = "No expression";
    expressionCaption.textContent = genotype.I === "I^s"
      ? `I^s remains bound to O+ even when lactose is present.${productNote}`
      : `I binds O+ and blocks transcription while lactose is absent.${productNote}`;
  } else if (state.capActive) {
    expressionResult.textContent = "Enhanced expression";
    expressionCaption.textContent = `Transcription is permitted and active CAP boosts it.${productNote}`;
  } else {
    expressionResult.textContent = "Basal expression";
    expressionCaption.textContent = genotype.CAP === "CAP-"
      ? `Transcription is permitted, but CAP− cannot activate it.${productNote}`
      : `Transcription is permitted, but glucose limits CAP activation.${productNote}`;
  }
}

for (const toggle of [lactose, glucose]) {
  toggle.addEventListener("click", () => {
    const isOn = toggle.getAttribute("aria-pressed") === "true";
    toggle.setAttribute("aria-pressed", String(!isOn));
    updateModel();
  });
}

for (const button of genotypeButtons) {
  button.addEventListener("click", () => {
    const locus = button.dataset.locus;
    const options = genotypeOptions[locus];
    const currentIndex = options.indexOf(genotype[locus]);
    genotype[locus] = options[(currentIndex + 1) % options.length];
    updateModel();
  });
}

playButton.addEventListener("click", startAnimation);
previousStepButton.addEventListener("click", moveToPreviousStep);
nextStepButton.addEventListener("click", () => {
  if (sequenceStarted && !isAnimating && currentStep < sequenceStepCount) {
    enterStep(currentStep + 1);
  }
});
resetButton.addEventListener("click", () => {
  lactose.setAttribute("aria-pressed", "true");
  glucose.setAttribute("aria-pressed", "true");
  updateModel();
});

updateModel();
