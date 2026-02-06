/**
 * Rock-Paper-Scissors Teachable Machine
 * A browser-based gesture recognition trainer using TensorFlow.js
 */

// Global variables
let webcam;
let model;
let isPredicting = false;
let isTraining = false;
let isWebcamActive = false;

// Training data storage
const trainingData = {
  rock: [],
  paper: [],
  scissors: [],
};

// Sample counts
const sampleCounts = {
  rock: 0,
  paper: 0,
  scissors: 0,
};

// DOM Elements
const elements = {
  // Webcam
  webcamPlaceholder: document.getElementById("webcam-placeholder"),
  webcamCanvas: document.getElementById("canvas"),
  startWebcamBtn: document.getElementById("start-webcam"),

  // Training buttons
  addRockBtn: document.getElementById("add-rock"),
  addPaperBtn: document.getElementById("add-paper"),
  addScissorsBtn: document.getElementById("add-scissors"),

  // Sample counts
  rockCount: document.getElementById("rock-count"),
  paperCount: document.getElementById("paper-count"),
  scissorsCount: document.getElementById("scissors-count"),

  // Training
  trainModelBtn: document.getElementById("train-model"),
  trainingProgress: document.getElementById("training-progress"),
  progressBar: document.getElementById("progress-bar"),
  progressText: document.getElementById("progress-text"),
  trainingStatus: document.getElementById("training-status"),

  // Results
  predictionLabel: document.getElementById("prediction-label"),
  predictionIcon: document.getElementById("prediction-icon"),
  rockConfidence: document.getElementById("rock-confidence"),
  paperConfidence: document.getElementById("paper-confidence"),
  scissorsConfidence: document.getElementById("scissors-confidence"),
  rockBar: document.getElementById("rock-bar"),
  paperBar: document.getElementById("paper-bar"),
  scissorsBar: document.getElementById("scissors-bar"),
  resultsPlaceholder: document.querySelector(".results-placeholder"),
};

/**
 * Initialize the application
 */
async function init() {
  console.log("Initializing Rock-Paper-Scissors Teachable Machine...");

  // Set up event listeners
  setupEventListeners();

  // Initialize the model
  initializeModel();

  showStatus('Ready! Click "Start Webcam" to begin.', "info");
}

/**
 * Initialize the KNN Classifier model
 */
function initializeModel() {
  try {
    // Create a KNN classifier
    model = knnClassifier.create();
    console.log("KNN Classifier initialized successfully");
  } catch (error) {
    console.error("Error initializing model:", error);
    showStatus("Error initializing model. Please refresh the page.", "error");
  }
}

/**
 * Set up all event listeners
 */
function setupEventListeners() {
  // Webcam control
  elements.startWebcamBtn.addEventListener("click", startWebcam);

  // Training buttons - hold to capture
  setupTrainingButton(elements.addRockBtn, "rock");
  setupTrainingButton(elements.addPaperBtn, "paper");
  setupTrainingButton(elements.addScissorsBtn, "scissors");

  // Train model button
  elements.trainModelBtn.addEventListener("click", trainModel);
}

/**
 * Set up training button with hold-to-capture functionality
 */
function setupTrainingButton(button, className) {
  let capturing = false;
  let captureInterval;

  // Mouse events
  button.addEventListener("mousedown", () => startCapturing(className));
  button.addEventListener("mouseup", stopCapturing);
  button.addEventListener("mouseleave", stopCapturing);

  // Touch events for mobile
  button.addEventListener("touchstart", (e) => {
    e.preventDefault();
    startCapturing(className);
  });
  button.addEventListener("touchend", (e) => {
    e.preventDefault();
    stopCapturing();
  });

  function startCapturing(cls) {
    if (!isWebcamActive || capturing) return;

    capturing = true;
    button.style.opacity = "0.7";
    button.style.transform = "scale(0.95)";

    // Capture frame immediately
    captureFrame(cls);

    // Continue capturing every 100ms while held
    captureInterval = setInterval(() => {
      captureFrame(cls);
    }, 100);
  }

  function stopCapturing() {
    capturing = false;
    button.style.opacity = "1";
    button.style.transform = "scale(1)";
    clearInterval(captureInterval);
  }
}

/**
 * Start the webcam
 */
async function startWebcam() {
  try {
    elements.startWebcamBtn.disabled = true;
    elements.startWebcamBtn.innerHTML =
      '<i class="fas fa-spinner fa-spin"></i> Starting...';

    showStatus("Requesting webcam access...", "info");

    // Create webcam instance
    const flip = true; // Mirror the webcam
    webcam = new tmImage.Webcam(320, 240, flip);
    await webcam.setup();
    await webcam.play();

    // Replace placeholder with webcam
    const container = elements.webcamPlaceholder.parentElement;
    elements.webcamPlaceholder.style.display = "none";
    webcam.canvas.id = "webcam";
    container.insertBefore(webcam.canvas, elements.webcamCanvas);

    isWebcamActive = true;

    // Update button
    elements.startWebcamBtn.innerHTML =
      '<i class="fas fa-check"></i> Webcam Active';
    elements.startWebcamBtn.style.background =
      "linear-gradient(135deg, #10b981, #059669)";

    // Enable gesture buttons
    elements.addRockBtn.disabled = false;
    elements.addPaperBtn.disabled = false;
    elements.addScissorsBtn.disabled = false;

    showStatus(
      "Webcam started! Hold gesture buttons to collect samples.",
      "success",
    );

    // Start webcam update loop
    window.requestAnimationFrame(updateWebcam);
  } catch (error) {
    console.error("Error starting webcam:", error);
    showStatus(
      "Error accessing webcam. Please allow camera permissions and try again.",
      "error",
    );
    elements.startWebcamBtn.disabled = false;
    elements.startWebcamBtn.innerHTML =
      '<i class="fas fa-camera"></i> Start Webcam';
  }
}

/**
 * Update webcam continuously
 */
async function updateWebcam() {
  if (webcam && isWebcamActive) {
    webcam.update();
    window.requestAnimationFrame(updateWebcam);
  }
}

/**
 * Capture a frame from webcam and add to training data
 */
async function captureFrame(className) {
  if (!webcam || !isWebcamActive) return;

  try {
    // Get the webcam image as a tensor
    const image = tf.browser.fromPixels(webcam.canvas);
    const resized = tf.image.resizeBilinear(image, [224, 224]);
    const normalized = resized.div(255.0);

    // Store tensor
    trainingData[className].push(normalized);
    sampleCounts[className]++;

    // Clean up intermediate tensors
    image.dispose();
    resized.dispose();

    // Update UI
    updateSampleCount(className);

    // Enable train button if we have samples in all classes
    checkTrainButtonState();

    // Add visual feedback
    addCaptureFlash();
  } catch (error) {
    console.error("Error capturing frame:", error);
    showStatus("Error capturing frame. Please try again.", "error");
  }
}

/**
 * Update sample count display
 */
function updateSampleCount(className) {
  const countElement = elements[`${className}Count`];
  countElement.textContent = sampleCounts[className];

  // Add animation
  countElement.style.transform = "scale(1.3)";
  setTimeout(() => {
    countElement.style.transform = "scale(1)";
  }, 200);
}

/**
 * Add visual flash when capturing
 */
function addCaptureFlash() {
  const flash = document.createElement("div");
  flash.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(255, 255, 255, 0.3);
        pointer-events: none;
        z-index: 9999;
        animation: flash 0.2s ease-out;
    `;
  document.body.appendChild(flash);

  setTimeout(() => {
    if (flash.parentNode) {
      document.body.removeChild(flash);
    }
  }, 200);
}

/**
 * Check if train button should be enabled
 */
function checkTrainButtonState() {
  const hasAllSamples =
    sampleCounts.rock > 0 &&
    sampleCounts.paper > 0 &&
    sampleCounts.scissors > 0;

  elements.trainModelBtn.disabled = !hasAllSamples || isTraining;

  if (hasAllSamples && !isTraining) {
    showStatus(
      `Ready to train! You have ${sampleCounts.rock + sampleCounts.paper + sampleCounts.scissors} total samples.`,
      "success",
    );
  }
}

/**
 * Train the model
 */
async function trainModel() {
  if (isTraining || isPredicting) return;

  try {
    isTraining = true;
    elements.trainModelBtn.disabled = true;
    elements.trainModelBtn.innerHTML =
      '<i class="fas fa-spinner fa-spin"></i> Training...';
    elements.trainingProgress.style.display = "block";

    showStatus("Training model... Please wait.", "info");

    // Clear existing model
    model.clearAllClasses();

    // Calculate total samples
    const totalSamples =
      sampleCounts.rock + sampleCounts.paper + sampleCounts.scissors;
    let processedSamples = 0;

    // Add samples to model with progress updates
    for (const [className, samples] of Object.entries(trainingData)) {
      console.log(`Adding ${samples.length} samples for class: ${className}`);

      for (const sample of samples) {
        // Add example to KNN classifier
        model.addExample(sample, className);

        processedSamples++;
        const progress = (processedSamples / totalSamples) * 100;
        updateProgress(progress);

        // Small delay to allow UI updates
        await new Promise((resolve) => setTimeout(resolve, 5));
      }
    }

    // Training complete
    updateProgress(100);
    elements.trainModelBtn.innerHTML =
      '<i class="fas fa-check"></i> Training Complete';
    elements.trainModelBtn.style.background =
      "linear-gradient(135deg, #10b981, #059669)";

    showStatus(
      "Training complete! Model is now predicting gestures.",
      "success",
    );

    // Hide progress after a delay
    setTimeout(() => {
      elements.trainingProgress.style.display = "none";
    }, 2000);

    // Hide results placeholder
    if (elements.resultsPlaceholder) {
      elements.resultsPlaceholder.style.display = "none";
    }

    // Start prediction loop
    isPredicting = true;
    predictLoop();
  } catch (error) {
    console.error("Error training model:", error);
    showStatus("Error training model. Please try again.", "error");
    elements.trainModelBtn.innerHTML =
      '<i class="fas fa-play"></i> Train Model';
    elements.trainModelBtn.disabled = false;
  } finally {
    isTraining = false;
  }
}

/**
 * Update training progress bar
 */
function updateProgress(percentage) {
  elements.progressBar.style.width = `${percentage}%`;
  elements.progressText.textContent = `${Math.round(percentage)}%`;
}

/**
 * Prediction loop
 */
async function predictLoop() {
  if (!isPredicting || !webcam || !isWebcamActive) return;

  try {
    // Get prediction from model
    const image = tf.browser.fromPixels(webcam.canvas);
    const resized = tf.image.resizeBilinear(image, [224, 224]);
    const normalized = resized.div(255.0);

    if (model.getNumClasses() > 0) {
      const result = await model.predictClass(normalized);

      // Update UI with predictions
      updatePredictions(result);
    }

    // Clean up tensors
    image.dispose();
    resized.dispose();
    normalized.dispose();
  } catch (error) {
    console.error("Error during prediction:", error);
  }

  // Continue prediction loop with slight delay
  setTimeout(() => {
    window.requestAnimationFrame(predictLoop);
  }, 100);
}

/**
 * Update prediction UI
 */
function updatePredictions(result) {
  const { label, confidences } = result;

  // Update prediction label
  const capitalizedLabel = label.charAt(0).toUpperCase() + label.slice(1);
  elements.predictionLabel.textContent = capitalizedLabel;
  elements.predictionLabel.style.color = getColorForClass(label);

  // Update prediction icon
  const iconMap = {
    rock: '<i class="fas fa-hand-rock"></i>',
    paper: '<i class="fas fa-hand-paper"></i>',
    scissors: '<i class="fas fa-hand-scissors"></i>',
  };
  elements.predictionIcon.innerHTML = iconMap[label] || "";
  elements.predictionIcon.style.color = getColorForClass(label);

  // Update confidence bars
  updateConfidenceBar("rock", confidences.rock || 0);
  updateConfidenceBar("paper", confidences.paper || 0);
  updateConfidenceBar("scissors", confidences.scissors || 0);
}

/**
 * Update confidence bar for a class
 */
function updateConfidenceBar(className, confidence) {
  const percentage = Math.round(confidence * 100);

  elements[`${className}Confidence`].textContent = `${percentage}%`;
  elements[`${className}Bar`].style.width = `${percentage}%`;
}

/**
 * Get color for prediction class
 */
function getColorForClass(className) {
  const colors = {
    rock: "#ef4444",
    paper: "#3b82f6",
    scissors: "#f59e0b",
  };
  return colors[className] || "#6366f1";
}

/**
 * Show status message
 */
function showStatus(message, type = "info") {
  elements.trainingStatus.textContent = message;
  elements.trainingStatus.className = "training-status";

  const colors = {
    success: "#10b981",
    error: "#ef4444",
    info: "#6366f1",
    warning: "#f59e0b",
  };

  elements.trainingStatus.style.background = `${colors[type]}20`;
  elements.trainingStatus.style.color = colors[type];
  elements.trainingStatus.style.border = `1px solid ${colors[type]}40`;
  elements.trainingStatus.style.display = "block";

  console.log(`[${type.toUpperCase()}] ${message}`);
}

// Initialize when DOM is ready
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}

// Cleanup on page unload
window.addEventListener("beforeunload", () => {
  isPredicting = false;
  isWebcamActive = false;

  if (webcam) {
    webcam.stop();
  }

  // Dispose of all training data tensors
  for (const samples of Object.values(trainingData)) {
    samples.forEach((tensor) => {
      if (tensor && !tensor.isDisposed) {
        tensor.dispose();
      }
    });
  }

  // Clear model
  if (model) {
    model.dispose();
  }

  console.log("Cleanup complete");
});
