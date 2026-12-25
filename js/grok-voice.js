/* Cadlum AI Grok voice — modes: browser (free) | grok (Grok TTS via Worker) | grok-live (realtime speech-to-speech).
   Paid Grok subscription (grok.com / X) is NOT an xAI API key: API needs console.x.ai key + credits,
   held server-side in the Cloudflare Worker (proxy/grok-worker.js). No key ever in this repo/browser.
   Any Grok failure falls back to browser voice so commands/tabs keep working. */
(function(){
  const cfg = window.CADLUM_CONFIG || {};
  const $ = s => document.querySelector(s);
  const modes = ["browser","grok","grok-live"];
  const labels = {browser:"Browser voice", grok:"Grok voice", "grok-live":"Grok Live"};
  let mode = localStorage.getItem("cadlumVoiceMode") || "browser";
  if(!modes.includes(mode)) mode = "browser";
  const btn = $("#voiceMode"), state = $("#voiceState"), mic = $("#micBtn");
  let audio = null, ws = null, micStream = null, actx = null, playAt = 0;

  function render(){
    if(btn){ btn.textContent = labels[mode];
      btn.classList.toggle("grok", mode !== "browser"); }
    if(state) state.textContent = mode === "browser" ? "Voice standby"
      : cfg.grokWorkerUrl ? labels[mode] + " ready" : labels[mode] + ": set Worker URL (docs/GROK-VOICE.md)";
  }
  function browserSpeak(text){
    if(!window.speechSynthesis) return;
    speechSynthesis.cancel();
    speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  }
  async function speak(text){
    if(mode === "browser" || !cfg.grokWorkerUrl){
      if(mode !== "browser" && state) state.textContent = "Grok not configured — browser voice";
      return browserSpeak(text);
    }
    try{
      if(state) state.textContent = "Grok speaking…";
      const r = await fetch(cfg.grokWorkerUrl.replace(/\/$/,"") + "/tts", {
        method:"POST", headers:{"Content-Type":"application/json"},
        body: JSON.stringify({text: text.slice(0,2000), voice_id: cfg.grokVoiceId || "eve", language:"en"})
      });
      if(!r.ok) throw new Error("tts " + r.status);
      const url = URL.createObjectURL(await r.blob());
      if(audio){ audio.pause(); URL.revokeObjectURL(audio.src); }
      audio = new Audio(url);
      audio.onended = () => { URL.revokeObjectURL(url); render(); };
      await audio.play();
    }catch(e){ if(state) state.textContent = "Grok TTS failed — browser voice"; browserSpeak(text); }
  }

  /* ---- Grok Live: ephemeral token from Worker -> wss://api.x.ai/v1/realtime ---- */
  const b64 = buf => { let s=""; const b=new Uint8Array(buf);
    for(let i=0;i<b.length;i+=8192) s += String.fromCharCode(...b.subarray(i,i+8192));
    return btoa(s); };
  function playPCM16(base64){
    actx = actx || new (window.AudioContext || window.webkitAudioContext)({sampleRate:24000});
    const raw = atob(base64), n = raw.length >> 1;
    const buf = actx.createBuffer(1, n, 24000), ch = buf.getChannelData(0);
    for(let i=0;i<n;i++){ let v = raw.charCodeAt(i*2) | (raw.charCodeAt(i*2+1) << 8);
      ch[i] = (v > 32767 ? v - 65536 : v) / 32768; }
    const src = actx.createBufferSource(); src.buffer = buf; src.connect(actx.destination);
    playAt = Math.max(playAt, actx.currentTime); src.start(playAt); playAt += buf.duration;
  }
  function stopLive(){
    if(ws){ try{ws.close();}catch(e){} ws = null; }
    if(micStream){ micStream.getTracks().forEach(t=>t.stop()); micStream = null; }
    mic && mic.classList.remove("listening"); render();
  }
  async function toggleLive(){
    if(ws) return stopLive();
    if(!cfg.grokWorkerUrl){ if(state) state.textContent = "Grok Live: set Worker URL first"; if(window.Cadlum&&Cadlum.traceFail) Cadlum.traceFail("Grok Live not configured — Worker URL / xAI API key missing"); return; }
    try{
      if(state) state.textContent = "Grok Live connecting…";
      const tr = await fetch(cfg.grokWorkerUrl.replace(/\/$/,"") + "/realtime/token", {method:"POST"});
      if(!tr.ok) throw new Error("token " + tr.status);
      const tok = await tr.json();
      const secret = tok.value || (tok.client_secret && tok.client_secret.value);
      if(!secret) throw new Error("no ephemeral token");
      ws = new WebSocket("wss://api.x.ai/v1/realtime?model=" +
        encodeURIComponent(cfg.grokModel || "grok-voice-latest"),
        ["xai-client-secret." + secret]);
      ws.onopen = async () => {
        if(state) state.textContent = "Grok Live — talk";
        mic && mic.classList.add("listening");
        const S = window.CADLUM_SNAPSHOT || {};
        ws.send(JSON.stringify({type:"session.update", session:{
          voice: cfg.grokVoiceId || "eve",
          instructions: "You are Cadlum AI, Edward's command center voice. Answer short. " +
            "Snapshot: " + JSON.stringify({asOf:S.asOf, lanes:S.lanes, blockers:S.blockers}).slice(0,3000) +
            " Use open_tab when Edward asks about payroll, funnels, staff, channels, agents, brain, overview. " +
            "Never mark payroll paid or change data; read-only.",
          tools:[{type:"function", name:"open_tab",
            description:"Open a Cadlum AI tab",
            parameters:{type:"object", properties:{tab:{type:"string",
              enum:["overview","funnels","staff","channels","agents","trace","brain"]}}, required:["tab"]}}],
          turn_detection:{type:"server_vad"}
        }}));
        micStream = await navigator.mediaDevices.getUserMedia({audio:true});
        actx = actx || new (window.AudioContext || window.webkitAudioContext)({sampleRate:24000});
        const src = actx.createMediaStreamSource(micStream);
        const proc = actx.createScriptProcessor(4096, 1, 1);
        proc.onaudioprocess = e => {
          if(!ws || ws.readyState !== 1) return;
          const f = e.inputBuffer.getChannelData(0), pcm = new Int16Array(f.length);
          for(let i=0;i<f.length;i++) pcm[i] = Math.max(-1, Math.min(1, f[i])) * 32767;
          ws.send(JSON.stringify({type:"input_audio_buffer.append", audio:b64(pcm.buffer)}));
        };
        src.connect(proc); proc.connect(actx.destination);
      };
      ws.onmessage = e => {
        let m; try{ m = JSON.parse(e.data); }catch(err){ return; }
        if(m.type === "response.output_audio.delta" || m.type === "response.audio.delta")
          playPCM16(m.delta);
        else if(m.type === "response.output_audio_transcript.done" ||
                m.type === "response.audio_transcript.done"){
          const box = $("#answer"); if(box && m.transcript){ box.hidden = false; box.textContent = m.transcript; }
        } else if(m.type === "response.function_call_arguments.done" && m.name === "open_tab"){
          try{ const a = JSON.parse(m.arguments || "{}");
            if(window.Cadlum && a.tab) Cadlum.showTab(a.tab); }catch(err){}
        } else if(m.type === "error"){
          if(state) state.textContent = "Grok Live error — browser voice standby"; stopLive();
        }
      };
      ws.onerror = () => { if(state) state.textContent = "Grok Live failed — browser voice"; stopLive(); };
      ws.onclose = () => { ws = null; mic && mic.classList.remove("listening"); };
    }catch(e){ if(state) state.textContent = "Grok Live failed — browser voice"; stopLive(); }
  }

  if(btn) btn.onclick = () => {
    stopLive();
    mode = modes[(modes.indexOf(mode) + 1) % modes.length];
    localStorage.setItem("cadlumVoiceMode", mode);
    window.CadlumVoice.mode = mode; render();
  };
  window.CadlumVoice = {mode, speak, toggleLive, stopLive};
  render();
})();
