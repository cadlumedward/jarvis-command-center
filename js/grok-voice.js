/* Jarvis voice — Grok Live is the default voice. Browser voice is error/setup fallback only.
   xAI key stays server-side in Cloudflare Worker; no key in repo/browser. */
(function(){
  const cfg = window.CADLUM_CONFIG || {};
  const $ = s => document.querySelector(s);
  const mode = "grok-live";
  try{ localStorage.setItem("cadlumVoiceMode", mode); }catch(e){}
  const state = $("#voiceState"), mic = $("#micBtn"), foot = $("#footState");
  let audio=null, ws=null, micStream=null, actx=null, playAt=0, proc=null, srcNode=null;
  let meterRaf=0, meterAnalyser=null, fallbackRec=null, fallbackStream=null, pendingText="";
  let converse=false, recTimer=0, recRetries=0, recStopping=false, lastFallback=false, talkTimer=0, talkRaf=0;
  /* Realtime guard state: one active response, deduped events, half-duplex echo gate. */
  let activeResponseId=null, responseActive=false, speakingUntil=0, micGateUntil=0;
  /* Continuous conversation: mic/session stay ON until Edward taps stop.
     Socket drops, token expiry, errors and silence auto-reconnect/resume. */
  let liveWanted=false, connecting=false, connectStartedAt=0, reconnectTimer=0, reconnectDelay=800;
  let watchdog=0, tokenFails=0, stuckTimer=0, lastKeepalive=0, liveErrors=0;
  const isBillingError=msg=>/402|insufficient|credit|quota|billing|balance|payment required|out of funds/i.test(String(msg||""));
  function goFallback(reason){ /* credits exhausted / repeated live failure: browser voice, no reconnect loop */
    clearTimeout(reconnectTimer); reconnectTimer=0; liveWanted=false; converse=true; teardownSocket();
    if(proc){try{proc.disconnect();}catch(e){}proc=null;}
    if(srcNode){try{srcNode.disconnect();}catch(e){}srcNode=null;}
    if(micStream){micStream.getTracks().forEach(t=>t.stop());micStream=null;}
    const box=$("#answer")||$("#micResponse"); if(box){box.hidden=false;box.textContent="Offline mode. Grok live is unavailable, browser voice fallback on.";box.classList.add("show");}
    fallbackListen(reason||"credits unavailable",true);
  }
  let lastAssistantText="", lastAssistantAt=0, pendingResponseText="", pendingFollowup=false;
  const seenEvents=new Set(), seenCalls=new Set(), seenTranscripts=new Set(), recentAudioDeltas=new Map();
  function remember(set,key,cap=300){ if(!key)return false; if(set.has(key))return true; set.add(key); if(set.size>cap)set.delete(set.values().next().value); return false; }
  function normText(t){return String(t||"").toLowerCase().replace(/[^a-z0-9 ]+/g," ").replace(/\s+/g," ").trim();}
  function isEchoTranscript(t){ const n=normText(t), a=normText(lastAssistantText);
    return !!n && !!a && Date.now()-lastAssistantAt<15000 && (a===n || a.includes(n) || n.includes(a)); }
  function micGated(){ return responseActive || Date.now()<micGateUntil || (actx && playAt>actx.currentTime+0.05); }

  function setState(kind,label){
    document.body.dataset.voice = kind;
    if(mic){
      mic.classList.toggle("listening", kind==="listening"||kind==="connecting"||kind==="thinking");
      mic.classList.toggle("speaking", kind==="speaking");
      mic.setAttribute("aria-pressed", String(["connecting","listening","thinking","speaking"].includes(kind)));
      mic.title = kind==="idle" ? "Talk to Jarvis" : "Stop Jarvis";
    }
    const micLabel=document.getElementById("micLabel");
    if(micLabel && label) micLabel.textContent=label;
    if(state) state.textContent = label;
    if(foot) foot.textContent = kind==="setup" ? "SETUP NEEDED" : kind==="idle" ? "ONLINE" : kind.toUpperCase();
  }
  function showHeard(text){
    const box=$("#heard")||$("#micTranscript"); if(!box) return;
    if("hidden" in box) box.hidden=!text;
    box.textContent=text ? "“"+text+"”" : "";
  }
  function idle(){ setTalk(0); setState("idle","Tap to talk to Jarvis"); }
  function setTalk(v){ document.documentElement.style.setProperty("--talk", Math.max(0,Math.min(1,v)).toFixed(2)); }
  function stopTalkSim(){ clearInterval(talkTimer); talkTimer=0; if(talkRaf)cancelAnimationFrame(talkRaf); talkRaf=0; setTalk(0); }
  function talkSim(text){ /* fallback syllable timing: vowels open, consonants close */
    stopTalkSim(); const words=String(text||"").split(/\s+/).filter(Boolean); let i=0;
    talkTimer=setInterval(()=>{ const w=words[Math.min(words.length-1,Math.floor(i/3))]||"";
      const ch=(w[i%Math.max(1,w.length)]||"").toLowerCase();
      setTalk(/[aeiou]/.test(ch)? .75+Math.random()*.25 : /[bmp]/.test(ch)? .05 : .3+Math.random()*.35); i++; },95);
  }
  function talkAnalyser(streamNode){ stopTalkSim(); try{
      const an=actx.createAnalyser(); an.fftSize=256; streamNode.connect(an);
      const d=new Uint8Array(an.frequencyBinCount); let last=0;
      const tick=t=>{ talkRaf=requestAnimationFrame(tick); if(t-last<45)return; last=t;
        an.getByteTimeDomainData(d); let sum=0; for(let i=0;i<d.length;i++){const v=(d[i]-128)/128;sum+=v*v;}
        setTalk(Math.min(1,Math.sqrt(sum/d.length)*5)); };
      talkRaf=requestAnimationFrame(tick);
    }catch(e){ talkSim(""); } }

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

  function browserSpeak(text,onDone){
    if(!window.speechSynthesis){ if(onDone)onDone(); else idle(); return; }
    speechSynthesis.cancel();
    const u=new SpeechSynthesisUtterance(text);
    const done=()=>{ stopTalkSim(); if(onDone)onDone(); else if(converse)resumeListening(); else idle(); };
    u.onstart=()=>{setState("speaking","Jarvis speaking");talkSim(text);};
    u.onend=done; u.onerror=done;
    speechSynthesis.speak(u);
  }
  async function speak(text,onDone){
    if(!cfg.grokWorkerUrl) return browserSpeak(text,onDone);
    try{
      setState("thinking","Jarvis thinking…");
      const headers={"Content-Type":"application/json"};
      try{const tok=localStorage.getItem("jarvisOwnerToken")||"";if(tok){headers["X-Cadlum-Owner-Token"]=tok;headers["X-Cadlum-Ticket-Token"]=tok;}}catch(e){}
      const r=await fetch(cfg.grokWorkerUrl.replace(/\/$/,"")+"/tts",{
        method:"POST",headers:headers,
        body:JSON.stringify({text:text.slice(0,2000),voice_id:cfg.grokVoiceId||"eve",language:"en"})});
      if(!r.ok) throw new Error("tts "+r.status);
      const url=URL.createObjectURL(await r.blob());
      if(audio){audio.pause();URL.revokeObjectURL(audio.src);}
      audio=new Audio(url);
      audio.onplay=()=>{setState("speaking","Jarvis speaking");
        try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();
          const src=actx.createMediaElementSource(audio); src.connect(actx.destination); talkAnalyser(src);
        }catch(e){talkSim(text);}};
      audio.onended=()=>{stopTalkSim();URL.revokeObjectURL(url);if(onDone)onDone();else if(converse)resumeListening();else idle();};
      await audio.play();
    }catch(e){ browserSpeak(text,onDone); }
  }

  /* Browser fallback: Grok Worker unset/error. Continuous recognition, interim transcript shown,
     interim text is used if Chrome ends before a final result (old bug: discarded -> canned reply). */
  async function fallbackListen(reason,resume){
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    lastFallback=true; converse=true;
    if(!SR){ converse=false; liveWanted=false; setState("setup","Speech recognition needs Chrome/Edge"); return; }
    if(!resume){ recRetries=0; showHeard(""); }
    setState("connecting","Opening microphone…");
    try{
      /* Permission preflight only: release stream before recognition so Chrome SR owns the mic.
         Holding getUserMedia for the meter can starve/conflict with SpeechRecognition. */
      const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
      stream.getTracks().forEach(t=>t.stop());
    }catch(e){
      converse=false; liveWanted=false;
      setState("setup", e && e.name==="NotFoundError" ? "No microphone found" : "Allow microphone in site settings");
      return;
    }
    const r=new SR(); fallbackRec=r; recStopping=false;
    r.lang = recRetries>1 ? "en-US" : "en-PH";
    r.continuous=true; r.interimResults=true; r.maxAlternatives=1;
    let finalText="", interimText="", answered=false;
    const heardText=()=> (finalText+" "+interimText).replace(/\s+/g," ").trim();
    const armSilence=ms=>{
      clearTimeout(recTimer);
      recTimer=setTimeout(()=>{ if(fallbackRec===r && !answered){ recStopping=true; try{r.stop();}catch(e){} } },ms);
    };
    const finish=()=>{
      const text=heardText();
      if(answered) return; answered=true;
      cleanupFallback();
      if(text && window.Cadlum){
        showHeard(text); setState("thinking","Jarvis thinking…");
        const cmd=$("#cmd"); if(cmd) cmd.value=text;
        Cadlum.runTrace(text,"voice",true);
      }else if(converse){
        /* Silence is not stop: keep listening until Edward taps mic off. */
        setState("listening","Listening… talk to Jarvis · tap mic to stop");
        setTimeout(()=>{ if(converse) fallbackListen(reason,true); },400);
      }else idle();
    };
    r.onstart=()=>{ setState("listening","Listening… talk to Jarvis · tap mic to stop"); }; /* no silence timeout-off */
    r.onaudiostart=()=>setState("listening","Listening… talk to Jarvis");
    r.onspeechstart=()=>{ setState("listening","Hearing you…"); armSilence(6000); };
    r.onresult=e=>{
      interimText="";
      for(let i=e.resultIndex;i<e.results.length;i++){
        const res=e.results[i], txt=res[0] && res[0].transcript || "";
        if(res.isFinal) finalText=(finalText+" "+txt).trim(); else interimText+=txt;
      }
      const text=heardText();
      if(text){ showHeard(text); setState("listening","Hearing: "+text.slice(0,48)); }
      armSilence(finalText ? 1400 : 3500);
    };
    r.onerror=e=>{
      const err=e.error||"mic error";
      if(err==="aborted" && recStopping) return; /* onend finishes with heard text */
      if(err==="no-speech"){ finish(); return; }
      cleanupFallback();
      if(err==="language-not-supported"){ recRetries=2; setTimeout(()=>{ if(converse) fallbackListen(reason,true); },250); return; }
      if(converse && err!=="not-allowed" && err!=="service-not-allowed" && err!=="audio-capture"){
        setState("connecting","Reconnecting mic…");
        setTimeout(()=>{ if(converse) fallbackListen(reason,true); },700); return;
      }
      converse=false; liveWanted=false;
      if(window.Cadlum) Cadlum.traceFail(err);
      setState("setup",
        err==="not-allowed"||err==="service-not-allowed" ? "Allow microphone in site settings" :
        err==="audio-capture" ? "No microphone found" :
        err==="network" ? "Speech service network error · tap again" :
        "Mic error ("+err+") · tap again");
    };
    r.onend=()=>{
      if(answered) return;
      if(heardText() || recStopping){ finish(); return; }
      /* Chrome often ends continuous sessions early: restart while conversation is active. */
      cleanupFallback();
      if(converse) setTimeout(()=>{ if(converse) fallbackListen(reason,true); },350); /* Chrome ends sessions: restart, stay on */
      else idle();
    };
    try{ r.start(); }
    catch(e){
      cleanupFallback();
      if(converse) setTimeout(()=>fallbackListen(reason,true),600);
      else { converse=false; setState("setup","Mic busy · tap again"); }
    }
  }
  function resumeListening(){
    if(!converse && !liveWanted){ idle(); return; }
    if(lastFallback){
      setState("listening","Listening… talk to Jarvis · tap mic to stop");
      setTimeout(()=>{ if(converse) fallbackListen("resume",true); },450);
    }else if(ws&&ws.readyState===1){
      setState("listening","Listening… talk to Jarvis · tap mic to stop");
    }else if(liveWanted) scheduleReconnect(300);
    else idle();
  }
  function cleanupFallback(){
    fallbackRec=null; clearTimeout(recTimer); stopMeter();
    if(fallbackStream){fallbackStream.getTracks().forEach(t=>t.stop());fallbackStream=null;}
  }

  const b64=buf=>{let s="";const b=new Uint8Array(buf);
    for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s);};
  function playPCM16(base64){
    actx=actx||new (window.AudioContext||window.webkitAudioContext)({sampleRate:48000});
    const raw=atob(base64),n=raw.length>>1,buf=actx.createBuffer(1,n,48000),ch=buf.getChannelData(0);
    for(let i=0;i<n;i++){let v=raw.charCodeAt(i*2)|(raw.charCodeAt(i*2+1)<<8);ch[i]=(v>32767?v-65536:v)/32768;}
    const src=actx.createBufferSource();src.buffer=buf;src.connect(actx.destination);
    let sum=0;for(let i=0;i<n;i++)sum+=ch[i]*ch[i];
    setTalk(Math.min(1,Math.sqrt(sum/Math.max(1,n))*5));
    clearTimeout(talkTimer);talkTimer=setTimeout(()=>setTalk(0),180);
    playAt=Math.max(playAt,actx.currentTime);src.start(playAt);playAt+=buf.duration;speakingUntil=Date.now()+Math.max(0,(playAt-actx.currentTime)*1000);micGateUntil=speakingUntil+650;
  }
  function teardownSocket(){
    responseActive=false;activeResponseId=null;micGateUntil=0;playAt=0;pendingFollowup=false;
    clearTimeout(stuckTimer);
    if(ws){const w=ws;ws=null;try{w.onclose=null;w.onerror=null;w.close();}catch(e){}}
  }
  function stopLive(){ /* ONLY Edward tapping mic stops the conversation */
    liveWanted=false; converse=false;
    clearTimeout(reconnectTimer); reconnectTimer=0; clearInterval(watchdog); watchdog=0;
    if(ws&&ws.readyState===1&&responseActive){try{ws.send(JSON.stringify({type:"response.cancel"}));}catch(e){}}
    teardownSocket(); pendingResponseText="";
    if(proc){try{proc.disconnect();}catch(e){}proc=null;}
    if(srcNode){try{srcNode.disconnect();}catch(e){}srcNode=null;}
    if(micStream){micStream.getTracks().forEach(t=>t.stop());micStream=null;}
    stopMeter(); stopTalkSim(); pendingText=""; idle();
  }
  function scheduleReconnect(delay){
    if(!liveWanted||reconnectTimer)return;
    setState("connecting","Reconnecting… mic stays on");
    reconnectTimer=setTimeout(()=>{reconnectTimer=0;if(liveWanted)startLive();},
      delay!=null?delay:reconnectDelay);
    reconnectDelay=Math.min(8000,reconnectDelay*1.7);
  }
  function startWatchdog(){
    clearInterval(watchdog);
    watchdog=setInterval(()=>{
      if(!liveWanted){clearInterval(watchdog);watchdog=0;return;}
      if(lastFallback)return; /* browser-voice fallback owns mic; don't fight it */
      if(actx&&actx.state==="suspended")actx.resume().catch(()=>{});
      const track=micStream&&micStream.getAudioTracks()[0];
      if(!track||track.readyState==="ended"){ensureMic().catch(()=>{});}
      if(connecting&&Date.now()-connectStartedAt>15000){connecting=false;teardownSocket();scheduleReconnect(300);}
      else if(!ws&&!connecting&&!reconnectTimer)scheduleReconnect(300);
    },4000);
  }
  async function ensureMic(){
    const track=micStream&&micStream.getAudioTracks()[0];
    if(track&&track.readyState==="live"&&proc)return;
    micStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
    actx=actx||new (window.AudioContext||window.webkitAudioContext)({sampleRate:48000});
    if(actx.state==="suspended")await actx.resume();
    startMeter(micStream);
    if(srcNode){try{srcNode.disconnect();}catch(e){}}
    if(proc){try{proc.disconnect();}catch(e){}}
    srcNode=actx.createMediaStreamSource(micStream);
    proc=actx.createScriptProcessor(4096,1,1);
    proc.onaudioprocess=e=>{
      if(!ws||ws.readyState!==1)return;
      if(micGated()){ /* silence keepalive: session never idles out while Grok speaks; zero echo */
        const now=Date.now(); if(now-lastKeepalive<900)return; lastKeepalive=now;
        ws.send(JSON.stringify({type:"input_audio_buffer.append",audio:b64(new Int16Array(2400).buffer)}));
        return;
      }
      const f=e.inputBuffer.getChannelData(0);
      const ratio=(actx.sampleRate||48000)/48000;
      const outLen=Math.max(1,Math.round(f.length/ratio));
      const pcm=new Int16Array(outLen);
      for(let i=0;i<outLen;i++){
        const src=Math.min(f.length-1,Math.round(i*ratio));
        pcm[i]=Math.max(-1,Math.min(1,f[src]))*32767;
      }
      ws.send(JSON.stringify({type:"input_audio_buffer.append",audio:b64(pcm.buffer)}));
    };
    srcNode.connect(proc);
    const mute=actx.createGain(); mute.gain.value=0; proc.connect(mute); mute.connect(actx.destination);
  }
  function armStuckGuard(ms){
    clearTimeout(stuckTimer);
    stuckTimer=setTimeout(()=>{
      if(!liveWanted||!ws||ws.readyState!==1)return;
      if(Date.now()<speakingUntil+400){armStuckGuard(1200);return;}
      /* Response/audio done never arrived: reopen mic instead of appearing off. */
      responseActive=false;activeResponseId=null;micGateUntil=0;
      try{ws.send(JSON.stringify({type:"input_audio_buffer.clear"}));}catch(e){}
      setState("listening","Listening… talk to Jarvis · tap mic to stop");
    },ms);
  }
  function sendRealtimeText(text){
    if(!ws||ws.readyState!==1)return false;
    if(responseActive){ pendingResponseText=text; return true; } /* never stack response.create */
    responseActive=true;
    ws.send(JSON.stringify({type:"conversation.item.create",item:{type:"message",role:"user",
      content:[{type:"input_text",text}]}}));
    ws.send(JSON.stringify({type:"response.create"}));
    setState("thinking","Jarvis thinking…");
    return true;
  }
  async function handleFunctionCall(m){
    if(remember(seenCalls,m.call_id||(m.name+"|"+m.arguments)))return null; /* one output+follow-up only */
    let output={ok:false,error:"unknown tool"};
    try{
      const a=JSON.parse(m.arguments||"{}");
      if(m.name==="open_tab"){
        const tabs=["main","posting","goals","reports","staff","tickets","pages","platforms","projects","agents"];
        if(!a.tab||tabs.indexOf(a.tab)<0) output={ok:false,error:"unknown tab"};
        else if(typeof window.NexusShowTab!=="function") output={ok:false,error:"tab handler unavailable"};
        else { window.NexusShowTab(a.tab); output={ok:true,tab:a.tab}; }
      }
      else if(m.name==="lookup_project"){
        const reg=window.AI_OFFICE_REGISTRY; const hits=reg?reg.projectsIn(a.query||""):[];
        output=hits.length===1?{ok:true,project:hits[0]}:hits.length>1?{ok:false,clarify:true,projects:hits.map(p=>p.name)}:{ok:false,error:"no registered project"};
      }
      else if(m.name==="list_tickets"){
        if(!window.Cadlum||!Cadlum.listTicketsTool)throw new Error("ticket list tool unavailable");
        output=await Cadlum.listTicketsTool(a);
        const box=$("#answer"); if(box&&output.message){box.hidden=false;box.textContent=output.message;}
      }
      else if(m.name==="get_ticket_status"){
        if(!window.Cadlum||!Cadlum.getTicketStatusTool)throw new Error("ticket status tool unavailable");
        output=await Cadlum.getTicketStatusTool(a);
        const box=$("#answer"); if(box&&output.message){box.hidden=false;box.textContent=output.message;}
      }
      else if(m.name==="update_ticket_status"){
        if(!window.Cadlum||!Cadlum.updateTicketTool)throw new Error("ticket update tool unavailable");
        output=await Cadlum.updateTicketTool(a);
        const box=$("#answer"); if(box&&output.message){box.hidden=false;box.textContent=output.message;}
      }
      else if(m.name==="get_credit_balance"){
        if(!window.Cadlum||!Cadlum.getCreditBalanceTool)throw new Error("credit tool unavailable");
        output=await Cadlum.getCreditBalanceTool(a);
        const box=$("#answer"); if(box&&output.message){box.hidden=false;box.textContent=output.message;}
      }
      else if(m.name==="create_ticket"){
        if(!window.Cadlum||!Cadlum.createTicketTool)throw new Error("ticket tool unavailable");
        output=await Cadlum.createTicketTool(a); /* creates CI ticket + Brain sync, returns real ID */
        const box=$("#answer"); if(box&&output.ticket_id){box.hidden=false;box.textContent=output.message;}
      }
    }catch(err){ output={ok:false,error:String(err&&err.message||err).slice(0,200)}; }
    if(ws&&ws.readyState===1&&m.call_id){
      ws.send(JSON.stringify({type:"conversation.item.create",item:{type:"function_call_output",
        call_id:m.call_id,output:JSON.stringify(output)}}));
      if(!responseActive){responseActive=true;ws.send(JSON.stringify({type:"response.create"}));}
      else pendingFollowup=true; /* exactly one conversational follow-up after response.done */
    }
    return output;
  }
  async function startLive(){
    if(ws&&(ws.readyState===0||ws.readyState===1))return true;
    if(connecting)return true;
    if(!cfg.grokWorkerUrl){ setState("setup","Jarvis setup needed"); return false; }
    liveWanted=true; converse=true; lastFallback=false;
    connecting=true; connectStartedAt=Date.now(); startWatchdog();
    setState("connecting",tokenFails?"Reconnecting… mic stays on":"Connecting to Jarvis…");
    try{
      /* Fresh ephemeral token on every connect = token refresh on reconnect. */
      const tokenHeaders={};
      try{const tok=localStorage.getItem("jarvisOwnerToken")||"";if(tok){tokenHeaders["X-Cadlum-Owner-Token"]=tok;tokenHeaders["X-Cadlum-Ticket-Token"]=tok;}}catch(e){}
      const tr=await fetch(cfg.grokWorkerUrl.replace(/\/$/,"")+"/realtime/token",{method:"POST",headers:tokenHeaders});
      if(!tr.ok)throw new Error("token "+tr.status);
      const tok=await tr.json(),secret=tok.value||(tok.client_secret&&tok.client_secret.value);
      if(!secret)throw new Error("no token");
      ws=new WebSocket("wss://api.x.ai/v1/realtime?model="+encodeURIComponent(cfg.grokModel||"grok-voice-latest"),
        ["xai-client-secret."+secret]);
      ws.onopen=async()=>{
        const S=window.CADLUM_SNAPSHOT||{};
        const REG=window.AI_OFFICE_REGISTRY||{PROJECTS:[],AGENTS:[]};
        const context={asOf:S.asOf,goal:S.goal,payroll:S.payroll,blockers:S.blockers,schedule:S.schedule,tagging:S.posting&&S.posting.tagging,
          projects:(REG.PROJECTS||[]).map(p=>({id:p.id,name:p.name,owner:p.owner,status:p.status})),
          agents:(REG.AGENTS||[]).map(a=>({name:a.name,handle:a.handle,role:a.role}))};
        ws.send(JSON.stringify({type:"session.update",session:{
          voice:cfg.grokVoiceId||"eve",
          instructions:"You are Jarvis, the AI Office command center for Edward Cadlum. Cover only the registered projects. Load facts only from this Muse Brain context. State the data date. Say UNVERIFIED when a value is missing. Converse naturally, short and clear. Match Edward's language, light Taglish if he uses it. Context: "+
            JSON.stringify(context)+
            " Standing rules: free-only, stop on warnings, never delete tickets or files, Mark Paid by Edward only. Tagging: native Shopee tag only, exact product match, full title and same Shopee item ID, no close variants. Use open_tab only for main, posting, goals, reports, staff, tickets, pages, platforms, projects, agents. If an instruction names two projects, ask which one. If the project is unclear, ask. create_ticket only when Edward explicitly asks to create or assign a task. Pass project from the registry. Never claim a ticket exists until create_ticket returns created and a ticket_id. list_tickets, get_ticket_status, and update_ticket_status must use the tools. Void needs a reason. Director is Grok Bot. Muse #1 kuysmacz owns Edward Budol Pages, personal brand, Rental, Ayessa, Same Paycheck, and Kwento. Muse #2 appleogo01 owns Yie Ang / REM. Muse #3 is REM staff supply. Claude #1 code audit, Claude #2 payroll audit, Claude #3 pre-post audit. Director Muse is a legacy alias; send new unassigned work to Grok Bot. Rich Mindset Daily stays with Grok Bot until the publishing desk is confirmed. Normal questions: answer directly and do not create a ticket. Never repeat a sentence.",
          tools:[{type:"function",name:"open_tab",description:"Open a Jarvis AI Office tab",
            parameters:{type:"object",properties:{tab:{type:"string",
              enum:["main","posting","goals","reports","staff","tickets","pages","platforms","projects","agents"]}},required:["tab"]}},
           {type:"function",name:"lookup_project",description:"Look up one registered AI Office project by name.",
            parameters:{type:"object",properties:{query:{type:"string"}},required:["query"]}},
           {type:"function",name:"create_ticket",
            description:"Create a real CI ticket in Muse Brain. Call ONLY when Edward explicitly instructs creating a ticket or assigning work. If two projects are named, do not create; ask.",
            parameters:{type:"object",properties:{
              command:{type:"string",description:"The exact task Edward instructed, concise and complete"},
              project:{type:"string",description:"Registry project id, such as budol, rem, rental, mindset, ayessa, paycheck, kwento, personal"},
              agent:{type:"string",description:"Assigned agent if Edward named one and that agent is allowed on the project"},
              priority:{type:"string",enum:["P0","P1","P2"]}},
             required:["command"]}},
           {type:"function",name:"list_tickets",
            description:"List Cadlum CI tickets from Brain with summary counts and rundown. Call when Edward asks all/open tickets, ticket list, rundown, or summary.",
            parameters:{type:"object",properties:{
              status:{type:"string",enum:["open","in progress","responded","resolved","blocked","void"]},
              agent:{type:"string",enum:["REM","Director Muse","KuyzMacz","Director","Claude"]},
              limit:{type:"integer",description:"Max tickets to return, default 20"}}}},
           {type:"function",name:"get_ticket_status",
            description:"Get real status of a Cadlum CI ticket from Brain (open, in progress/checking, responded, resolved/done, blocked). Call when Edward asks ticket status or progress.",
            parameters:{type:"object",properties:{ticket_id:{type:"string",description:"Ticket code like CI00003"}},required:["ticket_id"]}},
           {type:"function",name:"update_ticket_status",
            description:"Update a Cadlum CI ticket status in Brain and notify Edward. Call when ticket is finished/resolved, in progress, responded, or blocked; include blocker text when blocked so it routes to assigned agent.",
            parameters:{type:"object",properties:{
              ticket_id:{type:"string",description:"Ticket code like CI00003"},
              status:{type:"string",enum:["open","in progress","responded","resolved","blocked","void"]},
              response:{type:"string",description:"Result or update note"},
              blocker:{type:"string",description:"Blocker detail when blocked"},
              agent:{type:"string",enum:["REM","Director Muse","KuyzMacz","Director","Claude"]}},
             required:["ticket_id","status"]}},
           {type:"function",name:"get_credit_balance",
            description:"Get real provider credit balance/spend via server-side Worker: xAI prepaid balance, OpenAI/Anthropic month spend where admin keys configured, Muse unavailable honestly. Call when Edward asks credits/balance/quota/usage/spend.",
            parameters:{type:"object",properties:{provider:{type:"string",enum:["all","xai","openai","anthropic","muse"]}}}}],
          tool_choice:"auto",
          audio:{input:{format:{type:"audio/pcm",rate:48000}},output:{format:{type:"audio/pcm",rate:48000}}},
          turn_detection:{type:"server_vad"}}}));
        connecting=false; reconnectDelay=800; tokenFails=0;
        try{ await ensureMic(); }catch(err){ /* mic stream survives reconnects */
          liveWanted=false; converse=false; teardownSocket();
          setState("setup","Allow microphone in site settings"); return; }
        setState("listening","Listening… talk to Jarvis · tap mic to stop");
        const notes=(window.Cadlum&&Cadlum.ticketNotifications?Cadlum.ticketNotifications():[]).filter(n=>!n.seen).slice(0,5);
        if(notes.length){notes.forEach(n=>n.seen=true);try{localStorage.setItem("cadlumTicketNotifications",JSON.stringify(Cadlum.ticketNotifications()));}catch(e){}
          sendRealtimeText("Ticket updates for Edward: "+notes.map(n=>`${n.id} ${n.status}, ${n.agent}${n.note?", "+n.note:""}`).join("; ")+". Briefly tell Edward these finished/blocked updates, then listen.");}
        else if(pendingText){const t=pendingText;pendingText="";sendRealtimeText(t);}
      };
      ws.onmessage=e=>{
        let m;try{m=JSON.parse(e.data);}catch(err){return;}
        if(m.event_id && remember(seenEvents,m.event_id))return; /* exact duplicate event */
        const rid=m.response_id||(m.response&&m.response.id)||"";
        if(m.type==="response.created"){
          if(responseActive && activeResponseId && rid && rid!==activeResponseId){
            /* Overlapping second response = repeat source: cancel it, keep first. */
            try{ws.send(JSON.stringify({type:"response.cancel",response_id:rid}));}catch(err){}
            return;
          }
          responseActive=true; activeResponseId=rid||activeResponseId;
          setState("thinking","Jarvis thinking…");
        }
        else if(m.type==="input_audio_buffer.speech_started"){
          if(!micGated())setState("listening","Listening…"); /* echo speech_started ignored while speaking */
        }
        else if(m.type==="input_audio_buffer.speech_stopped"){
          if(!responseActive){setState("thinking","Jarvis thinking…");armStuckGuard(12000);}
        }
        else if(m.type==="response.output_audio.delta"||m.type==="response.audio.delta"){
          if(!m.delta)return;
          if(activeResponseId && rid && rid!==activeResponseId)return; /* stale/overlap audio */
          /* Alias dedupe: same chunk via both event names, or resent chunk. */
          const key=(rid||"r")+"|"+(m.item_id||"")+"|"+(m.content_index??"")+"|"+m.delta.length+"|"+m.delta.slice(0,48)+"|"+m.delta.slice(-48);
          const now=Date.now();
          if(recentAudioDeltas.has(key)&&now-recentAudioDeltas.get(key)<4000)return;
          recentAudioDeltas.set(key,now);
          if(recentAudioDeltas.size>400)recentAudioDeltas.delete(recentAudioDeltas.keys().next().value);
          responseActive=true; if(rid)activeResponseId=rid;
          setState("speaking","Jarvis speaking");playPCM16(m.delta);
        }
        else if(m.type==="response.output_audio.done"||m.type==="response.audio.done"){
          /* Do NOT reopen mic yet: queued playback may still be sounding. response.done + tail gate handles it. */
          micGateUntil=Math.max(micGateUntil,speakingUntil+650);
          armStuckGuard(Math.max(1800,speakingUntil-Date.now()+900));
        }
        else if(m.type==="response.done"||m.type==="response.cancelled"||m.type==="response.failed"){
          if(activeResponseId && rid && rid!==activeResponseId)return;
          if(m.type==="response.failed"){
            const emsg=String((m.response&&m.response.status_details&&m.response.status_details.error&&m.response.status_details.error.message)||"");
            if(isBillingError(emsg)||++liveErrors>=3){goFallback("credits unavailable");return;}
          }
          responseActive=false;activeResponseId=null;clearTimeout(stuckTimer);
          micGateUntil=Math.max(micGateUntil,speakingUntil+650,Date.now()+350);
          try{ws.send(JSON.stringify({type:"input_audio_buffer.clear"}));}catch(err){} /* drop any echo buffered */
          const waitMs=Math.max(0,micGateUntil-Date.now());
          setTimeout(()=>{ if(ws&&ws.readyState===1&&!responseActive){
            setState("listening","Listening… talk to Jarvis · tap mic to stop");
            if(pendingResponseText){const t=pendingResponseText;pendingResponseText="";sendRealtimeText(t);}
            else if(pendingFollowup){pendingFollowup=false;responseActive=true;ws.send(JSON.stringify({type:"response.create"}));}
          }},waitMs);
        }
        else if(m.type==="response.output_audio_transcript.done"||m.type==="response.audio_transcript.done"){
          if(m.transcript && !remember(seenTranscripts,(rid||"")+"|"+m.transcript)){
            lastAssistantText=m.transcript;lastAssistantAt=Date.now();
            const box=$("#answer")||$("#micResponse");if(box){box.hidden=false;box.textContent=m.transcript;box.classList.add("show");}
          }
        }
        else if((m.type==="conversation.item.input_audio_transcription.delta"||m.type==="input_audio_transcription.delta")&&(m.delta||m.transcript)){
          if(!micGated()){showHeard(m.transcript||m.delta);setState("listening","Hearing you…");}
        }
        else if((m.type==="conversation.item.input_audio_transcription.completed"||m.type==="input_audio_transcription.completed")&&m.transcript){
          if(remember(seenTranscripts,"in|"+(m.item_id||m.transcript)))return;
          if(isEchoTranscript(m.transcript))return; /* own voice heard back: no ticket, no reply */
          showHeard(m.transcript);
          /* Ticket ONLY on explicit flag:/ticket:/task: — normal conversation never tickets. */
          if(window.Cadlum&&Cadlum.createTicketFromVoice)Cadlum.createTicketFromVoice(m.transcript);
        }
        else if(m.type==="response.function_call_arguments.done"){
          handleFunctionCall(m); /* open_tab + create_ticket actual tools */
        }
        else if(m.type==="error"){
          const msg=String((m.error&&m.error.message)||m.message||"");
          if(/already.*(active|in progress)|response.*exist/i.test(msg))return; /* benign overlap notice */
          if(isBillingError(msg)||++liveErrors>=3){goFallback("credits unavailable");return;}
          teardownSocket(); scheduleReconnect(600); /* transient error: fresh token, mic stays on */
        }
      };
      ws.onerror=()=>{try{ws&&ws.close();}catch(e){}}; /* onclose reconnects */
      ws.onclose=()=>{ws=null;connecting=false;responseActive=false;activeResponseId=null;
        if(liveWanted)scheduleReconnect(); else idle();};
      return true;
    }catch(e){
      connecting=false; teardownSocket(); tokenFails++;
      if(liveWanted&&tokenFails<4){scheduleReconnect();return true;}
      if(liveWanted){tokenFails=0;await fallbackListen("Jarvis unavailable",true);return true;}
      return false;
    }
  }
  async function toggleLive(){
    if(liveWanted&&(ws||connecting||reconnectTimer)){stopLive();return true;}
    return startLive();
  }
  async function toggleMic(){
    if(liveWanted||converse){ /* tap = the ONLY stop */
      recStopping=true;
      if(fallbackRec){try{fallbackRec.abort();}catch(e){}}
      cleanupFallback(); if(window.speechSynthesis)speechSynthesis.cancel();
      showHeard(""); stopLive(); return;
    }
    converse=true; liveWanted=true; lastFallback=false; tokenFails=0; reconnectDelay=800;
    setState("connecting","Connecting to Jarvis…"); /* acknowledge tap instantly */
    if(!cfg.grokWorkerUrl){ await fallbackListen("Jarvis setup needed"); return; }
    await startLive();
  }
  async function sendText(text){
    if(!cfg.grokWorkerUrl)return false;
    if(ws&&ws.readyState===1)return sendRealtimeText(text);
    pendingText=text; liveWanted=true; converse=true;
    return startLive();
  }
  function notifyTicketUpdate(t){
    const msg=`Ticket ${t.id} is now ${t.status}, assigned ${t.agent}${t.response?". "+t.response:""}`;
    const box=$("#answer"); if(box){box.hidden=false;box.textContent=msg;}
    if(ws&&ws.readyState===1)sendRealtimeText("Status update to tell Edward briefly, then keep listening: "+msg);
    /* else notification queue in jarvis.js announces next session */
    return msg;
  }
  window.CadlumVoice={notifyTicketUpdate,mode,speak,toggleLive,toggleMic,sendText,stopLive,setState,resumeListening,fallbackListen,handleFunctionCall,_setSocketForTest:s=>{ws=s;}};
  idle();
})();
