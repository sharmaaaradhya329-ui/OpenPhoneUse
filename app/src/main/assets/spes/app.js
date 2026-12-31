const chatScroll = document.getElementById("chatScroll");
const welcome = document.getElementById("welcome");
const textInput = document.getElementById("textInput");
const liveStateLabel = document.getElementById("liveStateLabel");
const liveCaption = document.getElementById("liveCaption");
const liveMicBtn = document.getElementById("liveMicBtn");

const chatCanvas = document.getElementById("chatWaveCanvas");
const chatCtx = chatCanvas ? chatCanvas.getContext("2d") : null;
const auroraCanvas = document.getElementById("auroraCanvas");
const auroraCtx = auroraCanvas ? auroraCanvas.getContext("2d") : null;

let history = [];
let isLive = false;
let liveState = "idle";
let recognition = null;
let micLevel = 0;
let audioCtx = null;
let analyser = null;
let micStream = null;
let auroraFrame = null;
let auroraTime = 0;

// Chat Mode wave state
let chatEnergy = 0.2;
let chatTargetEnergy = 0.2;
let chatTime = 0;

function addBubble(role, text) {
  if (welcome) welcome.style.display = "none";
  const row = document.createElement("div");
  row.className = "msg-row " + role;
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = text;
  row.appendChild(bubble);
  chatScroll.appendChild(row);
  chatScroll.scrollTop = chatScroll.scrollHeight;
}

function addTyping() {
  if (welcome) welcome.style.display = "none";
  const row = document.createElement("div");
  row.className = "msg-row spes";
  row.innerHTML = '<div class="typing-dots"><span></span><span></span><span></span></div>';
  chatScroll.appendChild(row);
  chatScroll.scrollTop = chatScroll.scrollHeight;
  return row;
}

async function sendToSpes(text, fromLive = false) {
  const clean = text.trim();
  if (!clean) return;

  addBubble("user", clean);
  history.push({ role: "user", content: clean });
  const typing = addTyping();
  chatTargetEnergy = 0.95;

  if (fromLive) {
    liveState = "thinking";
    liveStateLabel.textContent = "SPES is thinking...";
  }

  try {
    const res = await fetch("/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: history.slice(-16), live_mode: fromLive })
    });
    const data = await res.json();
    typing.remove();

    if (!res.ok || data.error) {
      throw new Error(data.error || "Server error");
    }

    history.push({ role: "assistant", content: data.reply });
    addBubble("spes", data.reply);
    chatTargetEnergy = document.activeElement === textInput ? 0.65 : 0.22;

    if (fromLive && isLive) {
      speakInLive(data.reply);
    }
  } catch (err) {
    typing.remove();
    chatTargetEnergy = 0.22;
    addBubble("spes", "Error: " + err.message);
    if (fromLive && isLive) {
      liveCaption.textContent = err.message;
      liveState = "idle";
      liveStateLabel.textContent = "Tap mic to retry";
      liveMicBtn.classList.remove("mic-on");
    }
  }
}

function quickSend(txt) {
  sendToSpes(txt, false);
}

function handleTextSubmit(e) {
  e.preventDefault();
  const val = textInput.value;
  textInput.value = "";
  sendToSpes(val, false);
}

// Reusable Gemini-style liquid blue wave renderer
function renderBlueWaves(ctx, width, height, level, time, baseHeight) {
  ctx.clearRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(
    width * 0.5,
    height * 1.04,
    10,
    width * 0.5,
    height,
    width * (0.58 + level * 0.34)
  );
  glow.addColorStop(0, `rgba(255, 255, 255, ${0.28 + level * 0.44})`);
  glow.addColorStop(0.45, `rgba(230, 242, 255, ${0.16 + level * 0.30})`);
  glow.addColorStop(1, "rgba(4, 7, 15, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  ctx.globalCompositeOperation = "lighter";
  const layers = [
    { color: "rgba(255, 255, 255, 0.38)", amp: 20, freq: 0.007, speed: 1.15, offset: baseHeight },
    { color: "rgba(230, 242, 255, 0.45)", amp: 28, freq: 0.0055, speed: -0.9, offset: baseHeight + 0.04 },
    { color: "rgba(99, 102, 241, 0.35)", amp: 18, freq: 0.009, speed: 1.5, offset: baseHeight + 0.08 }
  ];

  layers.forEach((layer, idx) => {
    ctx.beginPath();
    ctx.moveTo(0, height);
    const amp = (layer.amp + level * 75) * window.devicePixelRatio;
    for (let x = 0; x <= width; x += 12) {
      const env = Math.sin((x / width) * Math.PI);
      const y = height * layer.offset
        + Math.sin(x * layer.freq + time * layer.speed + idx * 1.3) * amp * env
        + Math.cos(x * layer.freq * 1.65 - time * 0.95) * (amp * 0.32) * env;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fillStyle = layer.color;
    ctx.fill();
  });

  ctx.globalCompositeOperation = "source-over";
}

function resizeCanvases() {
  if (chatCanvas) {
    chatCanvas.width = window.innerWidth * window.devicePixelRatio;
    chatCanvas.height = (window.innerHeight * 0.48) * window.devicePixelRatio;
  }
  if (auroraCanvas) {
    auroraCanvas.width = window.innerWidth * window.devicePixelRatio;
    auroraCanvas.height = (window.innerHeight * 0.58) * window.devicePixelRatio;
  }
}

window.addEventListener("resize", resizeCanvases);
resizeCanvases();

// Chat Mode focus & typing wave reactivity
if (textInput) {
  textInput.addEventListener("focus", () => {
    document.body.classList.add("chat-focused");
    chatTargetEnergy = 0.68;
  });
  textInput.addEventListener("blur", () => {
    document.body.classList.remove("chat-focused");
    chatTargetEnergy = 0.2;
  });
  textInput.addEventListener("input", () => {
    chatEnergy = Math.min(1, chatEnergy + 0.14);
  });
}

function animateChatWaves() {
  requestAnimationFrame(animateChatWaves);
  if (!chatCtx || isLive) return;
  chatTime += 0.026 + chatEnergy * 0.022;
  chatEnergy += (chatTargetEnergy - chatEnergy) * 0.06;
  renderBlueWaves(chatCtx, chatCanvas.width, chatCanvas.height, chatEnergy, chatTime, 0.76);
}
animateChatWaves();

// Live Voice Mode
async function initMic() {
  try {
    micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    audioCtx.createMediaStreamSource(micStream).connect(analyser);
  } catch (_) {}
}

function animateLiveAurora() {
  if (!isLive || !auroraCtx) return;
  auroraFrame = requestAnimationFrame(animateLiveAurora);
  auroraTime += 0.032;

  if (analyser && liveState === "listening") {
    const arr = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(arr);
    micLevel = Math.min(1, (arr.reduce((a, b) => a + b, 0) / arr.length) / 55);
  } else if (liveState === "speaking") {
    micLevel = 0.48 + 0.35 * Math.abs(Math.sin(auroraTime * 2.8));
  } else if (liveState === "thinking") {
    micLevel = 0.32 + 0.16 * Math.sin(auroraTime * 3.5);
  } else {
    micLevel = 0.1;
  }

  renderBlueWaves(auroraCtx, auroraCanvas.width, auroraCanvas.height, micLevel, auroraTime, 0.7);
}

function openLiveMode() {
  isLive = true;
  document.body.classList.add("live-active");
  resizeCanvases();
  initMic();
  animateLiveAurora();
  startListening();
}

function closeLiveMode() {
  isLive = false;
  liveState = "idle";
  document.body.classList.remove("live-active");
  if (recognition) try { recognition.stop(); } catch (_) {}
  if ("speechSynthesis" in window) speechSynthesis.cancel();
  if (auroraFrame) cancelAnimationFrame(auroraFrame);
  if (micStream) { micStream.getTracks().forEach(tr => tr.stop()); micStream = null; }
  if (audioCtx) { audioCtx.close().catch(() => {}); audioCtx = null; }
}

function toggleLiveMic() {
  if ("speechSynthesis" in window) speechSynthesis.cancel();
  if (liveState === "listening" && recognition) {
    recognition.stop();
    liveState = "idle";
    liveStateLabel.textContent = "Paused";
    liveMicBtn.classList.remove("mic-on");
  } else {
    startListening();
  }
}

function startListening() {
  if (!isLive) return;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { liveStateLabel.textContent = "Use Chrome at http://127.0.0.1:5000"; return; }
  if (recognition) try { recognition.abort(); } catch (_) {}

  recognition = new SR();
  recognition.lang = "en-IN";
  recognition.interimResults = true;
  let finalText = "";
  liveState = "listening";
  liveStateLabel.textContent = "Listening";
  liveMicBtn.classList.add("mic-on");

  recognition.onresult = (e) => {
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      e.results[i].isFinal ? finalText += e.results[i][0].transcript : interim += e.results[i][0].transcript;
    }
    liveCaption.textContent = interim || finalText || "...";
  };

  recognition.onerror = () => {
    if (!isLive) return;
    liveState = "idle";
    liveStateLabel.textContent = "Tap mic to speak";
    liveMicBtn.classList.remove("mic-on");
  };

  recognition.onend = () => {
    if (!isLive) return;
    if (finalText.trim()) {
      liveMicBtn.classList.remove("mic-on");
      sendToSpes(finalText, true);
    } else if (liveState === "listening") {
      liveState = "idle";
      liveStateLabel.textContent = "Tap mic to speak";
      liveMicBtn.classList.remove("mic-on");
    }
  };

  try { recognition.start(); } catch (_) {}
}

let spesVoice = localStorage.getItem("spes_voice") || "en-US-AvaMultilingualNeural";
let currentAudio = null;
let speakToken = 0;

const vp = document.getElementById("voicePicker");
if (vp) vp.value = spesVoice;
function setSpesVoice(v) { spesVoice = v; localStorage.setItem("spes_voice", v); }

function stopSpesAudio() {
  speakToken++;
  if (currentAudio) { currentAudio.pause(); currentAudio = null; }
  if ("speechSynthesis" in window) speechSynthesis.cancel();
}

function interruptSpes() {
  stopSpesAudio();
  if (isLive) startListening();
}

const liveCenterEl = document.querySelector(".live-center");
if (liveCenterEl) {
  liveCenterEl.addEventListener("click", () => {
    if (isLive && liveState === "speaking") interruptSpes();
  });
}

function toggleLiveMic() {
  if (liveState === "speaking") { interruptSpes(); return; }
  stopSpesAudio();
  if (liveState === "listening" && recognition) {
    recognition.stop();
    liveState = "idle";
    liveStateLabel.textContent = "Paused";
    liveMicBtn.classList.remove("mic-on");
  } else {
    startListening();
  }
}

function closeLiveMode() {
  isLive = false;
  liveState = "idle";
  stopSpesAudio();
  document.body.classList.remove("live-active");
  if (recognition) try { recognition.stop(); } catch (_) {}
  if (auroraFrame) cancelAnimationFrame(auroraFrame);
  if (micStream) { micStream.getTracks().forEach(tr => tr.stop()); micStream = null; }
  if (audioCtx) { audioCtx.close().catch(() => {}); audioCtx = null; }
}

function startBargeInWatch(token) {
  let hits = 0;
  const startedAt = performance.now();
  function check() {
    if (!isLive || liveState !== "speaking" || token !== speakToken) return;
    if (analyser && performance.now() - startedAt > 650) {
      const arr = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteFrequencyData(arr);
      const lvl = (arr.reduce((a, b) => a + b, 0) / arr.length) / 55;
      hits = lvl > 0.42 ? hits + 1 : 0;
      if (hits >= 8) { interruptSpes(); return; }
    }
    requestAnimationFrame(check);
  }
  requestAnimationFrame(check);
}

async function fetchTTS(sentence) {
  const res = await fetch("/speak", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: sentence, voice: spesVoice })
  });
  if (!res.ok) throw new Error("TTS failed");
  return URL.createObjectURL(await res.blob());
}

async function speakInLive(text) {
  stopSpesAudio();
  const myToken = speakToken;
  const clean = text.replace(/[*_#`]/g, "").trim();
  const parts = clean.match(/[^.!?]+[.!?]?/g)?.map(s => s.trim()).filter(Boolean) || [clean];

  liveState = "speaking";
  liveStateLabel.textContent = "SPES is speaking (speak or tap to interrupt)";
  startBargeInWatch(myToken);

  try {
    let nextPromise = fetchTTS(parts[0]);
    for (let i = 0; i < parts.length; i++) {
      if (!isLive || myToken !== speakToken) return;
      const url = await nextPromise;
      if (i + 1 < parts.length) nextPromise = fetchTTS(parts[i + 1]);
      if (!isLive || myToken !== speakToken) { URL.revokeObjectURL(url); return; }

      await new Promise((resolve) => {
        currentAudio = new Audio(url);
        currentAudio.onplay = () => { liveCaption.textContent = parts.slice(0, i + 1).join(" "); };
        currentAudio.onended = () => { URL.revokeObjectURL(url); resolve(); };
        currentAudio.onerror = () => { URL.revokeObjectURL(url); resolve(); };
        currentAudio.play().catch(resolve);
      });
    }
  } catch (_) {}

  if (isLive && myToken === speakToken) startListening();
}

let chatDictating = false;
let chatRec = null;
let chatMicStream = null;
let chatAudioCtx = null;
let chatAnalyser = null;

async function startChatMicWaves() {
  try {
    chatMicStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    chatAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
    chatAnalyser = chatAudioCtx.createAnalyser();
    chatAnalyser.fftSize = 256;
    chatAudioCtx.createMediaStreamSource(chatMicStream).connect(chatAnalyser);
    function poll() {
      if (!chatDictating || !chatAnalyser) return;
      const arr = new Uint8Array(chatAnalyser.frequencyBinCount);
      chatAnalyser.getByteFrequencyData(arr);
      const lvl = Math.min(1, (arr.reduce((a, b) => a + b, 0) / arr.length) / 45);
      chatTargetEnergy = 0.35 + lvl * 0.65;
      updatePillBars(arr);
      requestAnimationFrame(poll);
    }
    poll();
  } catch (_) {}
}

function stopChatMicWaves() {
  if (chatMicStream) { chatMicStream.getTracks().forEach(tr => tr.stop()); chatMicStream = null; }
  if (chatAudioCtx) { chatAudioCtx.close().catch(() => {}); chatAudioCtx = null; }
  chatAnalyser = null;
  chatTargetEnergy = document.activeElement === textInput ? 0.65 : 0.2;
}

function toggleChatDictation() {
  const btn = document.getElementById("chatMicBtn");
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { textInput.placeholder = "Voice needs Chrome at http://127.0.0.1:5000"; return; }

  if (chatDictating && chatRec) {
    chatRec.stop();
    return;
  }

  const baseText = textInput.value ? textInput.value.trim() + " " : "";
  let finalChunk = "";
  chatRec = new SR();
  chatRec.lang = "en-IN";
  chatRec.interimResults = true;
  chatRec.continuous = false;

  chatRec.onstart = () => {
    chatDictating = true;
    document.body.classList.add("chat-focused");
    if (btn) btn.classList.add("recording");
    const pw = document.getElementById("pillWave"); if (pw) pw.classList.add("active");
    startChatMicWaves();
  };

  chatRec.onresult = (e) => {
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      e.results[i].isFinal ? finalChunk += e.results[i][0].transcript : interim += e.results[i][0].transcript;
    }
    textInput.value = baseText + finalChunk + interim;
  };

  chatRec.onerror = chatRec.onend = () => {
    chatDictating = false;
    if (btn) btn.classList.remove("recording");
    const pw = document.getElementById("pillWave"); if (pw) pw.classList.remove("active");
    if (document.activeElement !== textInput) document.body.classList.remove("chat-focused");
    stopChatMicWaves();
  };

  try { chatRec.start(); } catch (_) {}
}

// === FULL_PILL_WAVE ===
let pillWaveRAF = null;
let pillTargetLvl = 0.15;
let pillSmoothLvl = 0.15;
let pillBands = [0.15, 0.15, 0.15];

function updatePillBars(freqArr) {
  if (!freqArr || !freqArr.length) return;
  const n = freqArr.length;
  const avg = (s, e) => {
    let sum = 0;
    for (let i = s; i < e; i++) sum += freqArr[i] || 0;
    return Math.min(1, (sum / Math.max(1, e - s)) / 140);
  };
  pillBands = [avg(1, 10), avg(10, 28), avg(28, Math.min(60, n))];
  pillTargetLvl = Math.min(1, 0.18 + (pillBands[0] * 0.5 + pillBands[1] * 0.35 + pillBands[2] * 0.15) * 1.15);
}

function startPillWaveLoop() {
  const pw = document.getElementById("pillWave");
  const canvas = document.getElementById("pillWaveCanvas");
  if (!pw || !canvas) return;
  const ctx = canvas.getContext("2d");
  if (pillWaveRAF) cancelAnimationFrame(pillWaveRAF);

  function draw(now) {
    if (!pw.classList.contains("active")) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      pillWaveRAF = null;
      return;
    }
    const dpr = 1;
    const w = pw.clientWidth || 300;
    const h = pw.clientHeight || 56;
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    pillSmoothLvl += (pillTargetLvl - pillSmoothLvl) * 0.18;
    const t = now * 0.0032;

    // Ambient glowing light wash across the entire chat pill
    const glow = ctx.createRadialGradient(w * 0.5, h * 0.95, 4, w * 0.5, h * 0.55, w * 0.65);
    glow.addColorStop(0, `rgba(255, 255, 255, ${0.12 + pillSmoothLvl * 0.16})`);
    glow.addColorStop(0.55, `rgba(180, 180, 180, ${0.06 + pillSmoothLvl * 0.08})`);
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    const layers = [
      { color: "rgba(180, 180, 185, 0.55)", glow: "#a1a1aa", freq: 2.2, speed: 1.0, band: 0, width: 2.6, amp: 0.44 },
      { color: "rgba(255, 255, 255, 0.90)",  glow: "#ffffff", freq: 3.1, speed: -1.35, band: 1, width: 2.2, amp: 0.38 },
      { color: "rgba(228, 228, 231, 0.65)", glow: "#d4d4d8", freq: 4.3, speed: 1.8, band: 2, width: 1.6, amp: 0.30 }
    ];

    layers.forEach((L, idx) => {
      const energy = Math.max(0.14, pillSmoothLvl * 0.7 + (pillBands[L.band] || 0) * 0.6);
      const maxAmp = h * L.amp * energy;

      ctx.beginPath();
      for (let x = 0; x <= w; x += 4) {
        const p = x / w;
        const env = Math.sin(Math.PI * p); // smooth taper at left & right edges
        const y = h * 0.52
          + Math.sin(p * Math.PI * 2 * L.freq + t * L.speed + idx * 1.4) * maxAmp * env
          + Math.sin(p * Math.PI * 2 * (L.freq * 0.55) - t * L.speed * 0.7) * (maxAmp * 0.45) * env;
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.strokeStyle = L.color;
      ctx.lineWidth = L.width;
      ctx.shadowColor = L.glow;
      ctx.shadowBlur = 14;
      ctx.stroke();

      // Soft translucent fill below the wave ribbon
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      const fillGrad = ctx.createLinearGradient(0, h * 0.2, 0, h);
      fillGrad.addColorStop(0, L.color.replace(/[\d.]+\)$/, "0.18)"));
      fillGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = fillGrad;
      ctx.shadowBlur = 0;
      ctx.fill();
    });

    ctx.restore();
    pillWaveRAF = requestAnimationFrame(draw);
  }
  pillWaveRAF = requestAnimationFrame(draw);
}

(function initFullPillWave() {
  const pw = document.getElementById("pillWave");
  if (!pw || !pw.parentElement) return;
  const host = pw.parentElement;
  host.classList.add("pill-glow-host");

  function fitWaveBounds() {
    const GAP = 26;
    const micBtn = document.getElementById("chatMicBtn");
    const hostRect = host.getBoundingClientRect();
    let waveWidth = hostRect.width - GAP * 2;
    if (micBtn) {
      const micRect = micBtn.getBoundingClientRect();
      if (micRect.width > 0 && micRect.left > hostRect.left) {
        waveWidth = (micRect.left - hostRect.left) - GAP * 2;
      }
    }
    pw.style.setProperty("left", GAP + "px", "important");
    pw.style.setProperty("width", Math.max(40, waveWidth) + "px", "important");
  }

  const sync = () => {
    const on = pw.classList.contains("active");
    host.classList.toggle("pill-glow-active", on);
    if (on) {
      fitWaveBounds();
      startPillWaveLoop();
    } else if (pillWaveRAF) {
      cancelAnimationFrame(pillWaveRAF);
      pillWaveRAF = null;
    }
  };

  window.addEventListener("resize", fitWaveBounds);
  new MutationObserver(sync).observe(pw, { attributes: true, attributeFilter: ["class"] });
  fitWaveBounds();
  sync();
})();

// Pause wave animations when tab is hidden to save battery
document.addEventListener("visibilitychange", () => {
  if (document.hidden && typeof pillWaveRAF !== "undefined" && pillWaveRAF) {
    cancelAnimationFrame(pillWaveRAF);
    pillWaveRAF = null;
  }
});

// === SPES MACOS GENIE MORPH ===
(function initSpesGenie() {
  if (document.getElementById("spesGenie")) return;
  const el = document.createElement("div");
  el.id = "spesGenie";
  el.className = "spes-genie";
  el.innerHTML = 'SPES<span>WITXHERD X1</span>';
  document.body.appendChild(el);

  let wasLive = document.body.classList.contains("live-active");
  new MutationObserver(() => {
    const nowLive = document.body.classList.contains("live-active");
    if (nowLive === wasLive) return;
    wasLive = nowLive;
    el.classList.remove("genie-open", "genie-close");
    void el.offsetWidth; // restart animation cleanly
    el.classList.add(nowLive ? "genie-open" : "genie-close");
  }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
})();
let liveMuted=0,_sl=startListening;
startListening=()=>liveMuted?(liveState="idle",liveStateLabel.textContent="Muted"):_sl();
toggleLiveMic=()=>{liveMuted=!liveMuted;micStream&&micStream.getAudioTracks().forEach(t=>t.enabled=!liveMuted);liveMicBtn.style.background=liveMuted?"rgba(180,30,50,.55)":"";if(liveMuted){try{recognition&&recognition.stop()}catch(_){}liveStateLabel.textContent="Muted";liveMicBtn.classList.remove("mic-on")}else startListening()};
const _tm=toggleLiveMic;
toggleLiveMic=()=>{_tm();const s=liveMicBtn.querySelector("svg");if(s){s.querySelector(".mc")?.remove();if(liveMuted)s.innerHTML+='<line class="mc" x1="3" y1="3" x2="21" y2="21" stroke="#fff" stroke-width="2.4"/>'}liveMicBtn.style.setProperty("background",liveMuted?"#b91c1c":"","important");micToast(liveMuted?"Mic is muted":"Mic is unmuted")};
micToast=m=>{let t=window.mT;if(!t){t=document.createElement("div");t.id="mT";document.body.appendChild(t)}t.textContent=m;t.style.cssText="position:fixed;bottom:112px;left:50%;transform:translateX(-50%);background:#222;color:#fff;padding:10px 20px;border-radius:99px;font-size:14px;z-index:999999;opacity:1;transition:opacity .3s";clearTimeout(t._t);t._t=setTimeout(()=>t.style.opacity=0,2000)};
micToast=m=>{let t=window.mT;if(!t){t=document.createElement("div");t.id="mT";document.body.appendChild(t)}t.style="";t.textContent=m;t.classList.remove("show");t.offsetHeight;t.classList.add("show");clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove("show"),2000)};
playS=(t,cb)=>new Promise(r=>{currentAudio=new Audio(`/ss?t=${encodeURIComponent(t)}&v=${spesVoice}`);currentAudio.onplay=cb;currentAudio.onended=currentAudio.onerror=r;currentAudio.play().catch(r)});
speakInLive=async x=>{stopSpesAudio();let k=speakToken,p=x.replace(/[*_#`]/g,"").match(/[^.!?,]+[.!?,]?/g)||[x];liveState="speaking";liveStateLabel.textContent="Speaking";startBargeInWatch(k);for(let i=0;i<p.length;i++){if(!isLive||k!=speakToken)return;await playS(p[i],()=>liveCaption.textContent=p.slice(0,i+1).join(" "))}if(isLive&&k==speakToken)startListening()};
doMute=()=>{liveMuted=!liveMuted;micStream&&micStream.getAudioTracks().forEach(t=>t.enabled=!liveMuted);let s=liveMicBtn.querySelector("svg");if(s){s.querySelector(".mc")?.remove();liveMuted&&(s.innerHTML+='<line class="mc" x1="3" y1="3" x2="21" y2="21" stroke="#fff" stroke-width="2.4"/>')}liveMicBtn.style.setProperty("background",liveMuted?"#b91c1c":"","important");micToast(liveMuted?"Mic is muted":"Mic is unmuted")};
let _mt=0,stopL=t=>{try{recognition.stop()}catch(_){}liveState="idle";liveStateLabel.textContent=t;liveMicBtn.classList.remove("mic-on")};
toggleLiveMic=()=>{if(_mt){clearTimeout(_mt);_mt=0;doMute();liveMuted?stopL("Muted"):startListening();return}_mt=setTimeout(()=>{_mt=0;if(liveMuted)return micToast("Double-tap to unmute");if(liveState=="speaking")return interruptSpes();stopSpesAudio();liveState=="listening"?stopL("Paused"):startListening()},270)};
let cid=String(Date.now()),chats=JSON.parse(localStorage.spes_chats||"[]");
saveC=()=>{if(!history.length)return;let t=(history.find(m=>m.role=="user")?.content||"Chat").slice(0,30),i=chats.findIndex(c=>c.id==cid),o={id:cid,t,m:[...history]};i>-1?chats[i]=o:chats.unshift(o);localStorage.spes_chats=JSON.stringify(chats.slice(0,40));drawH()};
const _f=fetch;fetch=(...a)=>_f(...a).then(r=>{if(String(a[0]).includes("/chat"))setTimeout(saveC,500);return r});
let hb=document.body.appendChild(Object.assign(document.createElement("button"),{id:"hBtn",textContent:"☰"})),hd=document.body.appendChild(Object.assign(document.createElement("div"),{id:"hBar"}));
hb.onclick=()=>hd.classList.toggle("open");
newC=()=>{cid=String(Date.now());history.length=0;location.reload()};
delC=(id,e)=>{e.stopPropagation();chats=chats.filter(c=>c.id!=id);localStorage.spes_chats=JSON.stringify(chats);drawH()};
openC=id=>{let c=chats.find(x=>x.id==id);if(!c)return;cid=c.id;history.length=0;let b=document.querySelector(".messages,#messages,#chat,#chatBox,main");if(b)b.innerHTML="";c.m.forEach(m=>{history.push(m);(window.addBubble||window.addMessage)?.(m.role,m.content)});hd.classList.remove("open")};
drawH=()=>{hd.innerHTML='<button onclick="newC()" style="width:100%;padding:9px;border-radius:8px;background:#1c1c1e;color:#fff;border:1px solid #333;margin-bottom:12px">+ New Chat</button>'+chats.map(c=>`<div onclick="openC('${c.id}')" style="display:flex;justify-content:space-between;padding:8px;font-size:13px;color:#ddd"><span>${c.t}</span><span onclick="delC('${c.id}',event)">×</span></div>`).join("")};drawH();
const _sb='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="3"/><line x1="9" y1="3" x2="9" y2="21"/></svg>';
hb.onclick=()=>{hb.innerHTML=hd.classList.toggle("open")?_sb:"☰"};
closeH=()=>{hd.classList.remove("open");hb.style.display="flex"};
hb.onclick=()=>{hd.classList.add("open");hb.style.display="none"};
drawH=()=>{hd.innerHTML='<div class="h-top"><button class="n" onclick="newC()">+ New Chat</button><button class="x" onclick="closeH()">'+_sb+'</button></div>'+chats.map(c=>`<div class="h-r" onclick="openC('${c.id}');closeH()"><span>${c.t}</span><span onclick="delC('${c.id}',event)">×</span></div>`).join("")};drawH();
closeH=()=>{hd.classList.remove("open");setTimeout(()=>{if(!hd.classList.contains("open"))hb.style.display="flex"},260)};
let cEl=document.body.appendChild(Object.assign(document.createElement("canvas"),{id:"cMap"})),cX=cEl.getContext("2d"),cN=[],cR=0;
cClr=()=>{cEl.classList.remove("on");cN=[];cancelAnimationFrame(cR);cR=0};
cAdd=w=>{if(!w)return;cEl.width=innerWidth;cEl.height=innerHeight;cEl.classList.add("on");cN.push({w,x:innerWidth*(.14+Math.random()*.72),y:innerHeight*(.28+Math.random()*.38),p:0});if(cN.length>14)cN.shift();if(!cR)cLoop()};
cLoop=()=>{cX.clearRect(0,0,9e3,9e3);cX.textAlign="center";cN.forEach((n,i)=>{n.p=Math.min(1,n.p+.08);if(i){let a=cN[i-1];cX.strokeStyle="#ffffff60";cX.beginPath();cX.moveTo(a.x,a.y);cX.lineTo(a.x+(n.x-a.x)*n.p,a.y+(n.y-a.y)*n.p);cX.stroke()}let L=i==cN.length-1;cX.fillStyle=L?"#fff":"#ffffff99";cX.font=(L?"600 17px":"13px")+" sans-serif";cX.fillText(n.w,n.x,n.y-12);cX.fillText("✦",n.x,n.y+5)});cR=requestAnimationFrame(cLoop)};
let cW=0,cT=0;setInterval(()=>{let pw=document.getElementById("pillWave"),on=pw?.classList.contains("active");if(on){let ws=textInput.value.trim().split(/\s+/).filter(Boolean);while(cW<ws.length)cAdd(ws[cW++])}else if(cW){cW=0;cClr()}},150);
const _f2=fetch;fetch=(...a)=>{let ch=String(a[0]).includes("/chat");if(ch){let s=["Query","Context","Sources","Reasoning","Reply"],k=0;cClr();cAdd(s[k++]);cT=setInterval(()=>k<s.length&&cAdd(s[k++]),600)}return _f2(...a).finally(()=>{if(ch){clearInterval(cT);cClr()}})};
navigator.serviceWorker?.getRegistrations().then(r=>r.forEach(x=>x.unregister()));
const _ca=cAdd,_cc=cClr;
cAdd=w=>{cEl.style.cssText="position:fixed;inset:0;z-index:99999;pointer-events:none;display:block!important;opacity:1!important";_ca(w)};
cClr=()=>{_cc();cEl.style.opacity=0};
star=(x,y,r)=>{cX.beginPath();cX.moveTo(x,y-r);cX.quadraticCurveTo(x,y,x+r,y);cX.quadraticCurveTo(x,y,x,y+r);cX.quadraticCurveTo(x,y,x-r,y);cX.quadraticCurveTo(x,y,x,y-r);cX.fill()};
cLoop=()=>{cX.clearRect(0,0,9e3,9e3);cX.textAlign="center";cN.forEach((n,i)=>{n.p=Math.min(1,n.p+.07);if(i){let a=cN[i-1];cX.strokeStyle="#ffffff38";cX.lineWidth=.85;cX.beginPath();cX.moveTo(a.x,a.y);cX.lineTo(a.x+(n.x-a.x)*n.p,a.y+(n.y-a.y)*n.p);cX.stroke()}let L=i==cN.length-1;cX.fillStyle=L?"#ffffffd9":"#ffffff66";cX.font=(L?"500 16px":"300 12px")+" system-ui";cX.fillText(n.w,n.x,n.y-13);star(n.x,n.y,L?6.5:4.5)});cR=requestAnimationFrame(cLoop)};
const _f3=_f2;fetch=(...a)=>{let ch=String(a[0]).includes("/chat");if(ch){let s=["SPES Memory","Context Match","Model Router"],k=0;cClr();cAdd(s[k++]);cT=setInterval(()=>k<s.length&&cAdd(s[k++]),550)}return _f3(...a).then(async r=>{if(ch){clearInterval(cT);try{let d=await r.clone().json(),src=d.engine||d.model||d.provider;if(src)cAdd("Source: "+src)}catch(_){}setTimeout(cClr,750)}return r})};
cAdd=w=>{if(!w)return;let d=Math.min(devicePixelRatio||1,2),W=innerWidth,H=innerHeight-156;cEl.width=W*d;cEl.height=H*d;cEl.style.cssText="";cEl.classList.add("on");cX.setTransform(d,0,0,d,0,0);cN.push({w,x:W*(.15+Math.random()*.7),y:H*(.18+Math.random()*.64),p:0});if(cN.length>14)cN.shift();if(!cR)cLoop()};
cAdd=w=>{if(!w)return;let d=Math.min(devicePixelRatio||1,2),W=innerWidth,H=innerHeight-156;cEl.width=W*d;cEl.height=H*d;cEl.style.cssText="position:fixed;top:64px;left:0;width:100vw;height:"+H+"px;pointer-events:none;display:block!important";cEl.classList.add("on");cX.setTransform(d,0,0,d,0,0);cN.push({w,x:W*(.15+Math.random()*.7),y:H*(.18+Math.random()*.64),p:0});if(cN.length>14)cN.shift();if(!cR)cLoop()};
fetch=(...a)=>{let ch=String(a[0]).includes("/chat");if(ch){let s=["Listening","Understanding","Reflecting"],k=0;cClr();cAdd(s[k++]);cT=setInterval(()=>k<s.length&&cAdd(s[k++]),550)}return _f2(...a).then(async r=>{if(ch){clearInterval(cT);try{let d=await r.clone().json();(d.sources||[]).forEach((x,i)=>setTimeout(()=>cAdd(x),i*260))}catch(_){}setTimeout(cClr,1400)}return r})};
(()=>{let c=document.body.appendChild(Object.assign(document.createElement("canvas"),{id:"liveDots"})),x=c.getContext("2d"),t=0,e=.08,P=Array.from({length:110},(_,i)=>({u:(i+.5)/110+(Math.random()-.5)*.06,v:Math.random()**.88,r:1.7+Math.random()*2.3,p:Math.random()*6.28,s:.8+Math.random()*1.1,a:.32+Math.random()*.55}));
function d(){requestAnimationFrame(d);if(!document.body.classList.contains("live-active"))return;let D=Math.min(devicePixelRatio||1,2),W=innerWidth,H=innerHeight;if(c.width!=W*D||c.height!=H*D){c.width=W*D;c.height=H*D;c.style.width=W+"px";c.style.height=H+"px"}x.setTransform(D,0,0,D,0,0);x.clearRect(0,0,W,H);
let F=null,m=.06;try{if(liveState=="speaking")m=.55+.25*Math.sin(t*3.2);else if(analyser){F=new Uint8Array(analyser.frequencyBinCount);analyser.getByteFrequencyData(F);m=Math.min(1,F.reduce((s,u)=>s+u)/F.length/48)}}catch(_){}e+=(m-e)*.16;t+=.022+e*.048;
for(let q of P){let b=F?F[q.u*F.length*.45|0]/255:e*(.6+.4*Math.sin(t*2.4+q.u*7)),T=H*(.68-.19*(q.u*2-1)**2),X=q.u*W+Math.sin(t*q.s+q.p)*(7+b*20),Y=T+q.v*(H-T-12)+Math.cos(t*q.s*1.2+q.p)*(5+b*24)-b*20,A=Math.min(1,q.a*(.65+b*1.1))*Math.min(1,Math.max(0,(Y-T+24)/44)),R=q.r*(1+b*.55);if(A<.04)continue;x.fillStyle="rgba(255,255,255,"+A*.2+")";x.beginPath();x.arc(X,Y,R*2.2,0,6.29);x.fill();x.fillStyle="rgba(255,255,255,"+A+")";x.beginPath();x.arc(X,Y,R,0,6.29);x.fill()}}d()})();
(()=>{let c=document.body.appendChild(Object.assign(document.createElement("canvas"),{id:"redDots"})),x=c.getContext("2d"),t=0,A=Math.abs,M=Math.sin,C=Math.cos,P=Array.from({length:75},()=>({x:.34+Math.random()*.66,y:Math.random()*.52,vx:(Math.random()-.5)*.0003,vy:(Math.random()-.5)*.0003,r:.9+Math.random()*1.3,p:Math.random()*6.28,w:1.6+Math.random()*1.6}));
function d(){requestAnimationFrame(d);if(document.body.classList.contains("live-active")||document.hidden)return;let D=Math.min(devicePixelRatio||1,2),W=innerWidth,H=innerHeight;if(c.width!=W*D||c.height!=H*D){c.width=W*D;c.height=H*D;c.style.width=W+"px";c.style.height=H+"px"}x.setTransform(D,0,0,D,0,0);x.clearRect(0,0,W,H);t+=.022;
for(let q of P){q.x+=q.vx;q.y+=q.vy;if(q.x<.32)q.vx=A(q.vx);if(q.x>1)q.vx=-A(q.vx);if(q.y<0)q.vy=A(q.vy);if(q.y>.54)q.vy=-A(q.vy);let g=Math.max(0,1-((q.x-.96)/.62)**2-((q.y-.04)/.48)**2),a=g*(.32+.34*M(t*1.6+q.p));if(a<.03)continue;
let s=q.r*(.55+.65*(.5+.5*M(t*2.1+q.p)));x.save();x.translate(q.x*W+M(t*q.w+q.p)*3.2,q.y*H+C(t*q.w*1.1+q.p)*3.2);x.rotate(M(t+q.p)*.7);x.fillStyle="rgba(255,68,78,"+a+")";x.beginPath();x.roundRect(-s,-s,s*2,s*2,s*.55);x.fill();x.restore()}}d()})();
(()=>{let g=document.body.appendChild(Object.assign(document.createElement("div"),{id:"liveGlow"})),t=0,B=.14,L=.14,R=.14,M=Math.sin,C=Math.cos;
function k(){requestAnimationFrame(k);if(!document.body.classList.contains("live-active"))return;t+=.03;let b=.12+.07*M(t),l=.12+.08*M(t*1.1+1.3),r=.12+.08*C(t*.9+2.4);
try{if(liveState=="speaking"){b=.58+.34*M(t*3.1);l=.5+.36*M(t*2.7+1.7);r=.48+.36*C(t*2.5+2.9)}else if(analyser){let F=new Uint8Array(analyser.frequencyBinCount),N=F.length,S=(a,z)=>{let s=0;for(let i=a;i<z;i++)s+=F[i];return Math.min(1,s/(z-a)/56)};analyser.getByteFrequencyData(F);b=S(0,N/5|0);l=S(N/5|0,N/2|0);r=S(N/2|0,N*.8|0)}}catch(_){}
B+=(b-B)*.18;L+=(l-L)*.18;R+=(r-R)*.18;
let P=(x,y,rx,ry,a)=>"radial-gradient("+rx+"% "+ry+"% at "+x+"% "+y+"%,rgba(220,20,40,"+a+"),rgba(135,10,25,"+(a*.48)+") 45%,transparent 76%)";
g.style.setProperty("background",[P(0,46+8*M(t*1.1),24+L*18,44+L*16,.38+L*.42),P(4,80+6*C(t*.9),32+L*18,38+L*16,.46+L*.4),P(22+7*M(t*.8),100,42+B*18,28+B*14,.48+B*.4),
P(50+10*M(t*.7),102,46+B*20,24+B*14,.48+B*.42),P(78+7*C(t*.85),100,42+R*18,28+R*14,.48+R*.4),P(96,76+7*M(t*1.05),30+R*18,38+R*16,.44+R*.4),P(100,56+8*C(t*1.1),22+R*16,38+R*16,.34+R*.42),"linear-gradient(to top,rgba(205,16,36,"+(.38+B*.38)+") 0%,rgba(120,8,22,"+(.14+B*.18)+") 14%,transparent 28%)"].join(","),"important")}k()})();
