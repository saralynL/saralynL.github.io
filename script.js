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

function updateModel() {
  const lactoseOn = lactose.getAttribute("aria-pressed") === "true";
  const glucoseOn = glucose.getAttribute("aria-pressed") === "true";

  lactoseState.textContent = lactoseOn ? "On" : "Off";
  glucoseState.textContent = glucoseOn ? "On" : "Off";

  const repressorReleased = lactoseOn;
  const capActive = !glucoseOn;
  repressor.classList.toggle("is-released", repressorReleased);
  capProtein.classList.toggle("is-active", capActive);
  operon.classList.toggle("is-transcribing", lactoseOn);
  diagramStatus.textContent = repressorReleased ? "Repressor released" : "Repressor bound";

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

document.querySelector("#reset").addEventListener("click", () => {
  lactose.setAttribute("aria-pressed", "true");
  glucose.setAttribute("aria-pressed", "true");
  updateModel();
});

updateModel();
