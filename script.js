const lactose = document.querySelector("#lactose");
const glucose = document.querySelector("#glucose");
const lactoseValue = document.querySelector("#lactose-value");
const glucoseValue = document.querySelector("#glucose-value");
const expressionValue = document.querySelector("#expression-value");
const expressionState = document.querySelector("#expression-state");
const expressionCaption = document.querySelector("#expression-caption");
const expressionMeter = document.querySelector("#expression-meter");
const meterFill = document.querySelector("#meter-fill");
const repressor = document.querySelector("#repressor");
const capProtein = document.querySelector("#cap-protein");
const operon = document.querySelector("#operon");
const diagramStatus = document.querySelector("#diagram-status");

function updateModel() {
  const lactoseLevel = Number(lactose.value);
  const glucoseLevel = Number(glucose.value);

  // Conceptual Hill-like curves: only the direction of each signal is illustrative.
  const repressorBinding = 1 / (1 + (lactoseLevel / 25) ** 2);
  const capActivation = 1 / (1 + (glucoseLevel / 25) ** 2);
  const expression = Math.round((1 - repressorBinding) * (0.15 + 0.85 * capActivation) * 100);

  lactoseValue.value = `${lactoseLevel}%`;
  lactoseValue.textContent = `${lactoseLevel}%`;
  glucoseValue.value = `${glucoseLevel}%`;
  glucoseValue.textContent = `${glucoseLevel}%`;
  lactose.style.setProperty("--range", `${lactoseLevel}%`);
  glucose.style.setProperty("--range", `${glucoseLevel}%`);
  expressionValue.textContent = expression;
  expressionMeter.setAttribute("aria-valuenow", String(expression));
  meterFill.style.width = `${expression}%`;

  const repressorReleased = lactoseLevel > 10;
  const capActive = glucoseLevel < 45;
  repressor.classList.toggle("is-released", repressorReleased);
  capProtein.classList.toggle("is-active", capActive);
  operon.classList.toggle("is-transcribing", expression >= 20);
  diagramStatus.textContent = repressorReleased ? "Repressor released" : "Repressor bound";

  if (expression < 20) {
    expressionState.textContent = "LOW";
    expressionCaption.textContent = lactoseLevel <= 10
      ? "The repressor is blocking transcription at the operator."
      : "The operon is unlocked, but glucose limits activation.";
  } else if (expression < 65) {
    expressionState.textContent = "MODERATE";
    expressionCaption.textContent = capActive
      ? "The repressor is released; CAP is helping transcription."
      : "The repressor is released, but glucose limits activation.";
  } else {
    expressionState.textContent = "HIGH";
    expressionCaption.textContent = "Lactose is available and low glucose favors transcription.";
  }
}

lactose.addEventListener("input", updateModel);
glucose.addEventListener("input", updateModel);
document.querySelector("#reset").addEventListener("click", () => {
  lactose.value = "65";
  glucose.value = "30";
  updateModel();
});

updateModel();
