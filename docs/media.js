// The renderer only sees decoded images, video frames or a frozen camera canvas.
export function createMedia(canvas, draw, notify, changed, save) {
  let source = null, kind = null, name = "", frozen = null;
  let fps = 24, frame = 0, deadline = 0, generation = 0, recording = null;

  function release(element) {
    if (!element) return;
    if (element instanceof HTMLVideoElement) {
      element.onseeked = element.onended = element.ondurationchange = element.onerror = null;
      element.pause();
      element.srcObject?.getTracks().forEach(track => track.stop());
      element.srcObject = null;
    }
    if (element.src.startsWith("blob:")) URL.revokeObjectURL(element.src);
    element.removeAttribute("src");
  }

  function redraw() {
    if (source && (kind === "image" || source.readyState >= 2)) draw(frozen || source);
  }

  function tick(now) {
    if (now >= deadline) {
      redraw();
      const interval = 1000 / fps;
      deadline = now + interval - ((now - deadline) % interval);
    }
    frame = requestAnimationFrame(tick);
  }

  function pause() {
    cancelAnimationFrame(frame);
    if (kind === "camera") {
      frozen = document.createElement("canvas");
      frozen.width = source.videoWidth;
      frozen.height = source.videoHeight;
      frozen.getContext("2d").drawImage(source, 0, 0);
    } else if (kind === "video") {
      source.pause();
    }
    redraw();
    changed();
  }

  function play() {
    cancelAnimationFrame(frame);
    frozen = null;
    const video = source;
    video.play().catch(error => {
      if (video !== source || error.name === "AbortError") return;
      cancelRecording();
      pause();
      notify("Playback was blocked. Press Play to retry.");
    });
    deadline = performance.now();
    frame = requestAnimationFrame(tick);
    changed();
  }

  function stop() {
    generation++;
    cancelRecording(false);
    cancelAnimationFrame(frame);
    release(source);
    source = kind = frozen = null;
    name = "";
    changed();
  }

  async function load(type, file, deviceId) {
    if (recording) return false;
    if (type === "camera" && kind === "camera") stop();
    const request = ++generation;
    const next = type === "image" ? new Image() : document.createElement("video");
    try {
      if (type === "image") {
        next.src = URL.createObjectURL(file);
        await next.decode();
      } else {
        next.muted = next.playsInline = true;
        next.preload = "auto";
        if (type === "camera") {
          next.srcObject = await navigator.mediaDevices.getUserMedia({
            video: deviceId ? { deviceId: { exact: deviceId } } : true, audio: false
          });
          if (request !== generation) { release(next); return false; }
          await next.play();
        } else {
          next.loop = true;
          next.src = URL.createObjectURL(file);
          await new Promise((resolve, reject) => {
            next.onloadeddata = next.oncanplay = resolve;
            next.onerror = reject;
          });
          next.onloadeddata = next.oncanplay = null;
        }
        if (!next.videoWidth) throw new Error("No video track");
        // Skip black lead-ins on clips opened in single-frame mode. Seeking to zero still works.
        if (type === "video" && !fps && Number.isFinite(next.duration) && next.duration > 0) {
          await new Promise((resolve, reject) => {
            next.onseeked = resolve;
            next.onerror = reject;
            next.currentTime = Math.min(0.5, next.duration / 2);
          });
        }
      }
    } catch (error) {
      release(next);
      if (request !== generation) return false;
      if (type !== "camera") notify("Cannot decode this file. Try a JPEG, PNG, MP4 or WebM.");
      else if (error.name === "NotAllowedError") notify("Camera access denied. Allow it in browser settings.");
      else notify("Cannot open this camera. Check that it is connected and available.");
      return false;
    }
    if (request !== generation || recording) { release(next); return false; }
    cancelAnimationFrame(frame);
    release(source);
    frozen = null;
    source = next;
    kind = type;
    const track = next.srcObject?.getVideoTracks()[0];
    name = file?.name || track?.label || "Camera";
    if (track) track.onended = () => {
      if (source !== next) return;
      stop();
      notify("Camera disconnected.");
    };
    next.onerror = () => {
      if (source !== next) return;
      stop();
      notify("Media playback failed. Try a different source.");
    };
    next.onseeked = () => {
      redraw();
      if (recording?.waiting) startRecording();
      changed();
    };
    next.onended = () => {
      if (recording?.recorder.state === "recording") recording.recorder.stop();
    };
    if (kind === "video") next.ondurationchange = changed;
    if (kind === "image" || !fps) pause();
    else { redraw(); play(); }
    return true;
  }

  async function open(file) {
    const image = file.type.startsWith("image/") || /\.(png|jpe?g|gif|webp|avif|bmp)$/i.test(file.name);
    return load(image ? "image" : "video", file);
  }

  async function camera(deviceId) {
    if (!navigator.mediaDevices?.getUserMedia) {
      notify("Camera access requires HTTPS or localhost and a supported browser.");
      return false;
    }
    return load("camera", null, deviceId);
  }

  async function cameras() {
    try {
      return (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === "videoinput");
    } catch {
      return [];
    }
  }

  function setFPS(value) {
    if (recording || value === fps) return;
    const wasStatic = !fps;
    fps = value;
    deadline = performance.now();
    if (kind !== "video" && kind !== "camera") return;
    if (!fps) pause();
    else if (wasStatic) play();
  }

  function paused() {
    return kind === "camera" ? !!frozen : kind !== "video" || source.paused;
  }

  function toggle() {
    if (recording || (kind !== "video" && kind !== "camera")) return;
    if (fps && paused()) play();
    else pause();
  }

  function seek(delta) {
    if (recording || kind !== "video" || !Number.isFinite(delta)) return;
    source.currentTime = Math.max(0, Math.min(source.duration, source.currentTime + delta));
  }

  function cancelRecording(restore = true) {
    if (!recording) return;
    const { recorder, time, wasPaused } = recording;
    recording = null;
    if (recorder.state !== "inactive") recorder.stop();
    recorder.stream.getTracks().forEach(track => track.stop());
    if (!restore) return;
    if (kind === "video") {
      source.loop = true;
      source.currentTime = time;
    }
    if (wasPaused) pause();
    else play();
  }

  function recordingFailed() {
    cancelRecording();
    notify("Recording failed. Try fewer columns or a lower FPS.");
  }

  function startRecording() {
    recording.waiting = false;
    try {
      // Timed chunks can leave WebM duration unknown and prevent seeking on replay.
      recording.recorder.start();
      play();
    } catch {
      recordingFailed();
    }
  }

  async function record() {
    if (recording) {
      if (kind === "camera" && recording.recorder.state === "recording") recording.recorder.stop();
      return;
    }
    if (!fps || (kind !== "camera" && kind !== "video")) {
      notify("Recording requires a video or camera and FPS above zero.");
      return;
    }
    if (!canvas.captureStream || !window.MediaRecorder) {
      notify("Video recording is unavailable in this browser. You can still save a frame.");
      return;
    }
    let stream;
    try {
      const mimeType = ["video/webm;codecs=vp8", "video/webm", "video/mp4"]
        .find(type => MediaRecorder.isTypeSupported(type));
      stream = canvas.captureStream(fps);
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : {});
      const chunks = [];
      recording = { recorder, time: source.currentTime, wasPaused: paused(), waiting: false };
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onerror = () => { if (recording?.recorder === recorder) recordingFailed(); };
      recorder.onstop = () => {
        if (recording?.recorder !== recorder) return;
        if (!chunks.length) return recordingFailed();
        const type = chunks[0].type || recorder.mimeType;
        cancelRecording();
        save(new Blob(chunks, { type }), type.includes("mp4") ? "ascii.mp4" : "ascii.webm");
      };
      if (kind === "video") {
        source.loop = false;
        recording.waiting = true;
        pause();
        source.currentTime = 0;
      } else startRecording();
    } catch {
      stream?.getTracks().forEach(track => track.stop());
      recordingFailed();
    }
  }

  window.addEventListener("pagehide", stop);
  return {
    open, camera, cameras, stop, toggle, seek, setFPS, redraw, record, cancelRecording,
    get kind() { return kind; },
    get paused() { return paused(); },
    get recording() { return !!recording; },
    get time() { return source?.currentTime || 0; },
    get duration() { return kind === "video" && Number.isFinite(source.duration) ? source.duration : 0; },
    get deviceId() { return source?.srcObject?.getVideoTracks()[0]?.getSettings().deviceId || ""; },
    get name() { return name; }
  };
}
