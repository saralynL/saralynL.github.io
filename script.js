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

function resetTranscription() {
  for (const element of [polymerase, nascentRna, rnaLabel]) {
    for (const animation of element.getAnimations()) {
      animation.cancel();
    }
  }
  playLabel.textContent = "Play transcription";
  animationStatus.textContent = "Ready to transcribe";
}

function animateElement(element, keyframes, duration) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return element.animate(keyframes, {
    duration: reducedMotion ? 1 : duration,
    easing: "ease-in-out",
    fill: "forwards"
  }).finished;
}

async function playTranscription() {
  const repressorBound = lactose.getAttribute("aria-pressed") !== "true";
  const controls = [lactose, glucose, resetButton, playButton];

  resetTranscription();
  for (const control of controls) {
    control.disabled = true;
  }
  playLabel.textContent = "Playing...";
  animationStatus.textContent = "RNA polymerase is approaching the promoter.";

  try {
    await animateElement(polymerase, [
      { left: "-8%", opacity: 0, transform: "scale(.8)" },
      { left: "38%", opacity: 1, transform: "scale(1)" }
    ], 700);
    await animateElement(polymerase, [
    { left: "38%", transform: "scale(1)" },
    { left: "38%", transform: "scale(1)" }
    ], 450);

    if (repressorBound) {
      animationStatus.textContent = "RNA polymerase is transcribing toward the operator.";
      await animateElement(polymerase, [
      { left: "38%", opacity: 1, transform: "scale(1)" },
      { left: "57%", opacity: 1, transform: "scale(1)", offset: 0.72 },
      { left: "57%", opacity: 0, transform: "translateY(-12px) scale(.7)" }
      ], 950);
    animationStatus.textContent = "Repressor I blocked transcription; RNA polymerase fell off.";
      playLabel.textContent = "Play again";
      return;
    }

    animationStatus.textContent = "RNA polymerase is transcribing lacZ and lacY.";
    await Promise.all([
      animateElement(polymerase, [
        { left: "38%" },
        { left: "89%" }
      ], 2600),
      animateElement(nascentRna, [
        { width: "0%", opacity: 0 },
        { width: "49%", opacity: 1 }
      ], 2600),
      animateElement(rnaLabel, [
        { left: "40%", opacity: 0 },
        { left: "89%", opacity: 1 }
      ], 2600)
    ]);
    animationStatus.textContent = "Transcription complete; an RNA molecule has been produced.";
    playLabel.textContent = "Play again";
  } finally {
    for (const control of controls) {
      control.disabled = false;
    }
  }
}

function updateModel() {
  resetTranscription();
  const lactoseOn = lactose.getAttribute("aria-pressed") === "true";
  const glucoseOn = glucose.getAttribute("aria-pressed") === "true";

  lactoseState.textContent = lactoseOn ? "On" : "Off";
  glucoseState.textContent = glucoseOn ? "On" : "Off";

  const repressorReleased = lactoseOn;
  const capActive = !glucoseOn;
  repressor.classList.toggle("is-released", repressorReleased);
  capProtein.classList.toggle("is-active", capActive);
  operon.classList.toggle("is-transcribing", lactoseOn);
  diagramStatus.textContent = repressorReleased
    ? "I bound to allolactose"
    : "I bound to operator";

  if (!lactoseOn) {
    expressionResult.textContent = "No expression";
    expressionCaption.textContent = "The repressor is blocking transcription at the operator.";
  } else if (glucoseOn) {
    expressionResult.textContent = "Low level expression";
    expressionCaption.textContent = "Lactose releases the repressor, but glucose limits CAP activation.";
  } else {
    expressionResult.textContent = "Enhanced expression";
    expressionCaption.textContent = "Lactose is available and low glucose favors transcription.";
  }
}

for (const toggle of [lactose, glucose]) {
  toggle.addEventListener("click", () => {
    const isOn = toggle.getAttribute("aria-pressed") === "true";
    toggle.setAttribute("aria-pressed", String(!isOn));
    updateModel();
  });
}

playButton.addEventListener("click", playTranscription);
resetButton.addEventListener("click", () => {
  lactose.setAttribute("aria-pressed", "true");
  glucose.setAttribute("aria-pressed", "true");
  updateModel();
});

updateModel();
