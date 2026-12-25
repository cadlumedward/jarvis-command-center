/* Cadlum AI public config — NO secrets here. XAI_API_KEY lives only in the Cloudflare Worker.
   After deploying proxy/grok-worker.js, set grokWorkerUrl to its https URL. */
window.CADLUM_CONFIG = {
  grokWorkerUrl: "https://cadlum-grok-voice.cadlume.workers.dev",                 // e.g. "https://cadlum-grok-voice.<account>.workers.dev"
  grokVoiceId: "eve",                // xAI TTS/realtime voice id
  grokModel: "grok-voice-latest"     // xAI realtime speech-to-speech model
};
