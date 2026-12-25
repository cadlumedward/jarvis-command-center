/* Cadlum AI voice — Grok Live is the default voice. Browser voice is error/setup fallback only.
   xAI key stays server-side in Cloudflare Worker; no key in repo/browser. */
(function(){
  const cfg = window.CADLUM_CONFIG || {};
  const $ = s => document.querySelector(s);
  const mode = "grok-live";
  try{ localStorage.setItem("cadlumVoiceMode", mode); }catch(e){}
  const state = $("#voiceState"), mic = $("#micBtn"), foot = $("#footState");
  let audio=null, ws=null, micStream=null, actx=null, playAt=0, proc=null, srcNode=null;
  let meterRaf=0, meterAnalyser=null, fallbackRec=null, fallbackStream=null, pendingText="";

  function setState(kind,label){
    document.body.dataset.voice = kind;
    if(mic){
      mic.className = kind;
      mic.setAttribute("aria-pressed", String(["connecting","listening","thinking","speaking"].includes(kind)));
      mic.title = kind==="idle" ? "Talk to Grok" : "Stop Grok";
    }
    if(state) state.textContent = label;
    if(foot) foot.textContent = kind==="setup" ? "GROK SETUP" : kind==="idle" ? "GROK LIVE" : kind.toUpperCase();
  }
  function idle(){ setState("idle", cfg.grokWorkerUrl ? "Tap to talk to Grok" : "Tap mic · Grok setup needed"); }

  /* mic level -> waveform bars (transform only, throttled) */
  function startMeter(stream){
    stopMeter();
    try{
      actx = actx || new (window.AudioContext||window.webkitAudioContext)({sampleRate:24000});
      const src = actx.createMediaStreamSource(stream);
      meterAnalyser = actx.createAnalyser(); meterAnalyser.fftSize = 256;
      src.connect(meterAnalyser);
      const data = new Uint8Array(meterAnalyser.frequencyBinCount);
      let last=0;
      const tick=t=>{
        meterRaf=requestAnimationFrame(tick);
        if(t-last<50) return; last=t;
        meterAnalyser.getByteTimeDomainData(data);
        let sum=0; for(let i=0;i<data.length;i++){ const v=(data[i]-128)/128; sum+=v*v; }
        const level=Math.min(1, Math.sqrt(sum/data.length)*4);
        document.documentElement.style.setProperty("--level", level.toFixed(2));
      };
      meterRaf=requestAnimationFrame(tick);
    }catch(e){}
  }
  function stopMeter(){
    if(meterRaf) cancelAnimationFrame(meterRaf);
    meterRaf=0; meterAnalyser=null;
    document.documentElement.style.setProperty("--level","0");
  }

  function browserSpeak(text){
    if(!window.speechSynthesis) return;
    speechSynthesis.cancel();
    const u=new SpeechSynthesisUtterance(text);
    u.onstart=()=>setState("speaking","Speaking · fallback");
    u.onend=idle; u.onerror=idle;
    speechSynthesis.speak(u);
  }
  async function speak(text){
    if(!cfg.grokWorkerUrl) return browserSpeak(text);
    try{
      setState("thinking","Grok thinking…");
      const r=await fetch(cfg.grokWorkerUrl.replace(/\/$/,"")+"/tts",{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({text:text.slice(0,2000),voice_id:cfg.grokVoiceId||"eve",language:"en"})});
      if(!r.ok) throw new Error("tts "+r.status);
      const url=URL.createObjectURL(await r.blob());
      if(audio){audio.pause();URL.revokeObjectURL(audio.src);}
      audio=new Audio(url);
      audio.onplay=()=>setState("speaking","Grok speaking");
      audio.onended=()=>{URL.revokeObjectURL(url);idle();};
      await audio.play();
    }catch(e){ browserSpeak(text); }
  }

  /* Browser fallback: only when Grok setup/error. Mic still acknowledged + metered. */
  async function fallbackListen(reason){
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!SR){ setState("setup", reason+" · use Chrome"); return; }
    setState("listening","Listening…");
    try{
      fallbackStream=await navigator.mediaDevices.getUserMedia({audio:true});
      startMeter(fallbackStream);
    }catch(e){ setState("setup","Allow microphone"); return; }
    const r=new SR(); fallbackRec=r; r.lang="en-PH"; r.interimResults=true;
    let finalText="";
    r.onresult=e=>{
      let interim="";
      for(const res of e.results){ if(res.isFinal) finalText+=res[0].transcript; else interim+=res[0].transcript; }
      setState("listening","Listening… "+(finalText||interim).slice(0,42));
    };
    r.onerror=e=>{
      cleanupFallback();
      if(e.error!=="aborted" && window.Cadlum) Cadlum.traceFail(e.error||"mic error");
      setState("setup","Mic error · tap again");
    };
    r.onend=()=>{
      cleanupFallback();
      if(finalText.trim() && window.Cadlum){
        setState("thinking","Thinking…");
        const cmd=$("#cmd"); if(cmd) cmd.value=finalText.trim();
        Cadlum.runTrace(finalText.trim(),"voice",true);
      } else if(document.body.dataset.voice==="listening") idle();
    };
    try{r.start();}catch(e){cleanupFallback();idle();}
  }
  function cleanupFallback(){
    fallbackRec=null; stopMeter();
    if(fallbackStream){fallbackStream.getTracks().forEach(t=>t.stop());fallbackStream=null;}
  }

  const b64=buf=>{let s="";const b=new Uint8Array(buf);
    for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s);};
  function playPCM16(base64){
    actx=actx||new (window.AudioContext||window.webkitAudioContext)({sampleRate:24000});
    const raw=atob(base64),n=raw.length>>1,buf=actx.createBuffer(1,n,24000),ch=buf.getChannelData(0);
    for(let i=0;i<n;i++){let v=raw.charCodeAt(i*2)|(raw.charCodeAt(i*2+1)<<8);ch[i]=(v>32767?v-65536:v)/32768;}
    const src=actx.createBufferSource();src.buffer=buf;src.connect(actx.destination);
    playAt=Math.max(playAt,actx.currentTime);src.start(playAt);playAt+=buf.duration;
  }
  function stopLive(){
    if(ws){try{ws.close();}catch(e){}ws=null;}
    if(proc){try{proc.disconnect();}catch(e){}proc=null;}
    if(srcNode){try{srcNode.disconnect();}catch(e){}srcNode=null;}
    if(micStream){micStream.getTracks().forEach(t=>t.stop());micStream=null;}
    stopMeter(); pendingText=""; idle();
  }
  function sendRealtimeText(text){
    if(!ws||ws.readyState!==1)return false;
    ws.send(JSON.stringify({type:"conversation.item.create",item:{type:"message",role:"user",
      content:[{type:"input_text",text}]}}));
    ws.send(JSON.stringify({type:"response.create"}));
    setState("thinking","Grok thinking…");
    return true;
  }
  async function toggleLive(){
    if(ws){stopLive();return true;}
    if(!cfg.grokWorkerUrl){ setState("setup","Grok setup needed"); return false; }
    setState("connecting","Connecting to Grok…");
    try{
      const tr=await fetch(cfg.grokWorkerUrl.replace(/\/$/,"")+"/realtime/token",{method:"POST"});
      if(!tr.ok)throw new Error("token "+tr.status);
      const tok=await tr.json(),secret=tok.value||(tok.client_secret&&tok.client_secret.value);
      if(!secret)throw new Error("no token");
      ws=new WebSocket("wss://api.x.ai/v1/realtime?model="+encodeURIComponent(cfg.grokModel||"grok-voice-latest"),
        ["xai-client-secret."+secret]);
      ws.onopen=async()=>{
        const S=window.CADLUM_SNAPSHOT||{};
        ws.send(JSON.stringify({type:"session.update",session:{
          voice:cfg.grokVoiceId||"eve",
          instructions:"You are Grok, the voice of Cadlum AI, Edward Cadlum's command center. Converse naturally, short and clear. Match Edward's language, light Taglish if he uses it. Context: "+
            JSON.stringify({lanes:S.lanes,blockers:S.blockers,schedule:S.schedule}).slice(0,3500)+
            " Use open_tab for payroll/funnels/staff/channels/agents/trace/brain/overview. Never mark payroll paid or change data.",
          tools:[{type:"function",name:"open_tab",description:"Open a Cadlum AI tab",
            parameters:{type:"object",properties:{tab:{type:"string",
              enum:["overview","funnels","staff","channels","agents","trace","brain"]}},required:["tab"]}}],
          turn_detection:{type:"server_vad"}}}));
        micStream=await navigator.mediaDevices.getUserMedia({audio:true});
        actx=actx||new (window.AudioContext||window.webkitAudioContext)({sampleRate:24000});
        if(actx.state==="suspended")await actx.resume();
        startMeter(micStream);
        srcNode=actx.createMediaStreamSource(micStream);
        proc=actx.createScriptProcessor(4096,1,1);
        proc.onaudioprocess=e=>{
          if(!ws||ws.readyState!==1)return;
          const f=e.inputBuffer.getChannelData(0),pcm=new Int16Array(f.length);
          for(let i=0;i<f.length;i++)pcm[i]=Math.max(-1,Math.min(1,f[i]))*32767;
          ws.send(JSON.stringify({type:"input_audio_buffer.append",audio:b64(pcm.buffer)}));
        };
        srcNode.connect(proc);proc.connect(actx.destination);
        setState("listening","Listening… talk to Grok");
        if(pendingText){const t=pendingText;pendingText="";sendRealtimeText(t);}
      };
      ws.onmessage=e=>{
        let m;try{m=JSON.parse(e.data);}catch(err){return;}
        if(m.type==="input_audio_buffer.speech_started")setState("listening","Listening…");
        else if(m.type==="input_audio_buffer.speech_stopped"||m.type==="response.created")
          setState("thinking","Grok thinking…");
        else if(m.type==="response.output_audio.delta"||m.type==="response.audio.delta"){
          setState("speaking","Grok speaking");playPCM16(m.delta);
        }
        else if(m.type==="response.output_audio.done"||m.type==="response.audio.done")
          setState("listening","Listening… talk to Grok");
        else if(m.type==="response.output_audio_transcript.done"||m.type==="response.audio_transcript.done"){
          const box=$("#answer");if(box&&m.transcript){box.hidden=false;box.textContent=m.transcript;}
        }
        else if(m.type==="conversation.item.input_audio_transcription.completed"&&m.transcript){
          const box=$("#answer");if(box){box.hidden=false;box.textContent="“"+m.transcript+"”";}
        }
        else if(m.type==="response.function_call_arguments.done"&&m.name==="open_tab"){
          try{const a=JSON.parse(m.arguments||"{}");if(window.Cadlum&&a.tab)Cadlum.showTab(a.tab);}catch(err){}
          if(ws&&ws.readyState===1){
            ws.send(JSON.stringify({type:"conversation.item.create",item:{type:"function_call_output",
              call_id:m.call_id,output:JSON.stringify({ok:true})}}));
            ws.send(JSON.stringify({type:"response.create"}));
          }
        }
        else if(m.type==="error"){stopLive();fallbackListen("Grok error");}
      };
      ws.onerror=()=>{if(ws){stopLive();fallbackListen("Grok error");}};
      ws.onclose=()=>{ws=null;stopMeter();if(document.body.dataset.voice!=="listening")idle();};
      return true;
    }catch(e){
      stopLive();
      await fallbackListen("Grok unavailable");
      return false;
    }
  }
  async function toggleMic(){
    if(fallbackRec){try{fallbackRec.stop();}catch(e){}cleanupFallback();idle();return;}
    if(ws){stopLive();return;}
    setState("connecting","Connecting to Grok…"); /* acknowledge tap instantly */
    if(!cfg.grokWorkerUrl){
      setState("setup","Grok setup needed");
      await fallbackListen("Grok setup needed");
      return;
    }
    await toggleLive();
  }
  async function sendText(text){
    if(!cfg.grokWorkerUrl)return false;
    if(ws&&ws.readyState===1)return sendRealtimeText(text);
    pendingText=text;
    const ok=await toggleLive();
    return ok;
  }
  window.CadlumVoice={mode,speak,toggleLive,toggleMic,sendText,stopLive,setState};
  idle();
})();
