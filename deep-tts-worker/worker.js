// ============================================================
// Deep Emotion TTS — Cloudflare Worker
// Gemini TTS + server-side deep emotional prompts + audio depth
//
// POST /api/tts
//   { "text": "...", "emotion": "angry", "intensity": 90,
//     "voice": "Fenrir", "depth": 40 }
//   → audio/wav (binary)
//
// GET  /            → service info (JSON)
// ============================================================

const MODELS = [
  'gemini-2.5-flash-preview-tts',
  'gemini-3.8-flash-tts',
  'gemini-3.8-flash-lite-tts',
  'gemini-3.1-flash-tts-preview',
];

// বাংলা ভাষা জোর — প্রতিটি prompt-এর শুরুতে যোগ হবে
const LANG = `IMPORTANT: Speak this text OUT LOUD in the Bengali language using Bengali
pronunciation. Do NOT speak English. The words are Bengali — say them in natural fluent
Bengali with a native Bangladeshi speaker's voice, warm and authentic.`;

// ইমোশন টেমপ্লেট: base + ৪ লেভেল (low → extreme)
const EMOTIONS = {
  angry: {
    base: `Read the following Bengali text with intense, explosive anger. Voice
trembling with rage, clenched teeth, spitting out each word with venomous force,
sharp and aggressive, Bangladeshi accent.`,
    low:  `Slightly annoyed, controlled but tense, low-key frustration. Speak at a normal pace.`,
    mid:  `Genuinely angry, raised voice, forceful, jaw tight with frustration.`,
    high: `MAXIMUM RAGE — screaming at the top of the lungs, explosive fury, voice
cracking with uncontrolled anger, roaring, every word a furious explosion, extreme
dramatic rage, uncontainable wrath. Speak fast and energetically. Push every ounce
of rage into the voice — this must sound genuinely enraged, not acted.`,
    extra: `Push every ounce of rage into the voice — it must sound genuinely
enraged, not acted.`,
  },
  sad: {
    base: `Read the following Bengali text slowly with deep, aching sadness. Voice
trembling, close to tears, heavy heart, soft and broken, Bangladeshi accent.`,
    low:  `Slightly down, melancholic, a quiet weight in the voice.`,
    mid:  `Visibly sad, voice wavering, words heavy with sorrow.`,
    high: `DEVASTATED — as if the speaker's heart is completely broken, on the verge
of tears. Voice cracking and breaking mid-sentence, sobbing undertone, breath catching
in the throat, whispering through tears. Speak slowly with long heavy pauses. Let
genuine grief break the voice completely.`,
    extra: `Let genuine grief break the voice completely. Allow silence and shaky
breaths between phrases — the pain must be felt in every syllable.`,
  },
  happy: {
    base: `Read the following Bengali text with joyful excitement. Smiling through
the voice, bright and energetic, big happiness, Bangladeshi accent.`,
    low:  `Mildly pleased, warm smile in the voice.`,
    mid:  `Genuinely happy, upbeat, bubbling energy.`,
    high: `OVERJOYED — as if hearing the best news of life. Bursting with happiness,
screaming with delight, euphoric, laughing mid-sentence, explosive joy, let delight
spill between the words. Speak fast and energetically.`,
    extra: `Overflow with pure joy — as if hearing the best news of life. Let
delight spill between the words.`,
  },
  whisper: {
    base: `Whisper the following Bengali text softly and intimately, close to the
microphone, secretive, Bangladeshi accent.`,
    low:  `Soft, gentle murmur, barely audible.`,
    mid:  `True whisper, mysterious and close.`,
    high: `URGENT WHISPER — hushed but intense, breathless secrecy, leaning in,
conspiratorial panic.`,
    extra: `Every breath must be felt. The whisper should make the listener lean
closer, as if hearing a dangerous secret.`,
  },
  story: {
    base: `Read the following Bengali text like a master storyteller: dramatic
pauses, rising and falling emotion, theatrical, Bangladeshi accent.`,
    low:  `Gentle narration, calm and inviting.`,
    mid:  `Engaging storytelling, vivid and expressive.`,
    high: `EPIC STORYTELLER — theatrical, vivid characters, dramatic tension,
immersive.`,
    extra: `Paint every scene with the voice — the listener must see the pictures
in their mind. Movie-trailer gravitas at the peaks.`,
  },
  news: {
    base: `Read the following Bengali text like a professional TV news presenter:
clear, confident, authoritative, Bangladeshi accent.`,
    low:  `Calm narration, steady and clear.`,
    mid:  `Standard news delivery, measured pace.`,
    high: `BREAKING NEWS — urgent, emphatic, dramatic pauses, heightened
importance.`,
    extra: `Convey the weight of the moment — the audience must feel this news
matters deeply.`,
  },
  funny: {
    base: `Read the following Bengali text in a funny, playful comic style,
Bangladeshi accent.`,
    low:  `Lightly playful, a smile in the voice.`,
    mid:  `Funny, good comedic timing.`,
    high: `HILARIOUS — exaggerated comic voice, laughing, slapstick energy.`,
    extra: `Commit fully to the comedy — let the laughter be contagious and real.`,
  },
  natural: {
    base: `Read the following Bengali text naturally and warmly, like a real human
having a heartfelt conversation, Bangladeshi accent.`,
    low:  `Casual and relaxed.`,
    mid:  `Natural, warm, sincere.`,
    high: `Very expressive natural speech, full of life.`,
    extra: `Speak as if talking to a close friend — genuine, unforced, human.`,
  },
};

const SPEED_WORD = (v) => (v < 34 ? 'slowly with deliberate pauses' : v > 66 ? 'fast and energetically' : 'at a natural pace');
const PITCH_WORD = (v) => (v < 34 ? 'in a lower, deeper register' : v > 66 ? 'in a higher, brighter register' : 'at a natural pitch');

function levelOf(intensity) {
  return intensity < 34 ? 'low' : intensity < 67 ? 'mid' : intensity < 85 ? 'high' : 'high'; // high = max detailed
}

function buildStyle({ emotion = 'natural', intensity = 55, speed = 50, pitch = 50 }) {
  const e = EMOTIONS[emotion] || EMOTIONS.natural;
  const lvl = levelOf(intensity);
  let style = `${LANG}\n\n${e.base} ${e[lvl]}`;
  if (intensity >= 85 && e.extra) style += ` ${e.extra}`;
  style += ` Speak ${SPEED_WORD(speed)}. Use ${PITCH_WORD(pitch)}.`;
  if (intensity >= 85) style += ` This is the maximum intensity — hold nothing back.`;
  return style;
}

// ---------- Gemini TTS call ----------
async function callGemini(key, model, style, text, voice) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: `${style}\n\n${text}` }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
      },
    }),
  });
  if (!res.ok) {
    const msg = await res.text();
    const err = new Error(`Gemini ${model}: HTTP ${res.status} ${msg.slice(0, 180)}`);
    err.status = res.status;
    throw err;
  }
  const data = await res.json();
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const inline = parts.find((p) => p.inlineData);
  if (!inline) return null;
  const bin = atob(inline.inlineData.data);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes; // raw PCM 24kHz 16-bit mono
}

// ---------- Audio post-processing ----------
// RMS normalize → ভয়েস একসমান ও পরিষ্কার
function normalize(pcm) {
  const s = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.byteLength / 2);
  let sum = 0;
  for (let i = 0; i < s.length; i++) sum += s[i] * s[i];
  const rms = Math.sqrt(sum / s.length) || 1;
  const target = 6000; // RMS target (~-24 dBFS)
  let gain = target / rms;
  if (gain > 8) gain = 8;
  const out = new Int16Array(s.length);
  for (let i = 0; i < s.length; i++) {
    let v = s[i] * gain;
    if (v > 32767) v = 32767; else if (v < -32768) v = -32768;
    out[i] = v;
  }
  return out;
}

// pitchDown → voice গভীর (deep) করে। factor<1 = নিচু পিচ, duration একটু বাড়ে
function pitchDown(pcm, factor) {
  if (factor >= 0.999) return pcm;
  const newLen = Math.floor(pcm.length / factor);
  const out = new Int16Array(newLen);
  for (let i = 0; i < newLen; i++) {
    const pos = i * factor;
    const i0 = pos | 0;
    const i1 = i0 + 1 < pcm.length ? i0 + 1 : i0;
    const f = pos - i0;
    out[i] = pcm[i0] * (1 - f) + pcm[i1] * f;
  }
  return out;
}

// সামান্য room-tone reverb (emotion depth) — ছোট delay feedback
function addDepth(pcm, wet = 0.16) {
  const delays = [Math.round(24000 * 0.045), Math.round(24000 * 0.07), Math.round(24000 * 0.11)];
  const gains = [0.5, 0.34, 0.22];
  const out = new Int16Array(pcm.length);
  out.set(pcm);
  for (let d = 0; d < delays.length; d++) {
    const delay = delays[d], g = gains[d] * wet;
    for (let i = delay; i < pcm.length; i++) {
      let v = out[i] + pcm[i - delay] * g;
      if (v > 32767) v = 32767; else if (v < -32768) v = -32768;
      out[i] = v;
    }
  }
  return out;
}

function toWav(pcm, rate = 24000) {
  const buf = new ArrayBuffer(44 + pcm.length * 2);
  const v = new DataView(buf);
  const wstr = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  wstr(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); wstr(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true);
  v.setUint16(34, 16, true); wstr(36, 'data'); v.setUint32(40, pcm.length * 2, true);
  new Int16Array(buf, 44).set(pcm);
  return buf;
}

// ---------- CORS / helpers ----------
function cors() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
}
function json(obj, status = 200) {
  return new Response(JSON.stringify(obj, null, 2), {
    status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors() },
  });
}

// ---------- Router ----------
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors() });

    if (url.pathname === '/' && req.method === 'GET') {
      return json({
        service: 'Deep Emotion TTS Worker',
        status: 'ok',
        keyConfigured: !!env.GEMINI_KEY,
        endpoint: 'POST /api/tts',
        body: { text: 'string', emotion: 'angry|sad|happy|whisper|story|news|funny|natural', intensity: '0-100', voice: 'Fenrir|Zephyr|Aoede|Orus|Kore|Leda|Puck|Charon', speed: '0-100', pitch: '0-100', depth: '0-100 (voice deepness)' },
      });
    }

    if (url.pathname === '/api/tts' && req.method === 'POST') {
      try {
        const body = await req.json();
        const text = (body.text || '').trim();
        if (!text) return json({ error: 'text দিতে হবে' }, 400);
        if (text.length > 5000) return json({ error: 'সর্বোচ্চ ৫,০০০ অক্ষর' }, 400);

        const emotion = body.emotion || 'natural';
        const intensity = Math.max(0, Math.min(100, +body.intensity || 55));
        const speed = Math.max(0, Math.min(100, +body.speed || 50));
        const pitch = Math.max(0, Math.min(100, +body.pitch || 50));
        // depth=0 ডিফল্ট — শুধু চাইলে ইফেক্ট দিতে হবে।
        // মনে রাখবে: pitch/reverb ইফেক্ট voice quality কমাতে পারে, তাই ডিফল্ট বন্ধ।
        const depth = Math.max(0, Math.min(100, +body.depth ?? 0));
        const voice = body.voice || 'Fenrir';

        const style = buildStyle({ emotion, intensity, speed, pitch });

        // TTS — মডেল fallback
        let pcm = null, lastErr = null;
        for (const m of MODELS) {
          try {
            pcm = await callGemini(env.GEMINI_KEY, m, style, text, voice);
            if (pcm) break;
          } catch (e) {
            lastErr = e;
            if (e.status === 429) return json({ error: 'আজকের ফ্রি কোটা শেষ — কাল আবার চেষ্টা করো।' }, 429);
            if (e.status === 400 || e.status === 401 || e.status === 403) continue;
          }
        }
        if (!pcm) return json({ error: lastErr ? lastErr.message : 'ভয়েস তৈরি হয়নি' }, 502);

        // ---- post-processing: normalize → depth(pitch+reverb) ----
        let samples = normalize(pcm);
        if (depth > 0) {
          const factor = 1 - (depth / 100) * 0.30; // depth 100 → ৩০% নিচু পিচ
          samples = pitchDown(samples, factor);
          samples = addDepth(samples, 0.10 + (depth / 100) * 0.22);
          samples = normalize(samples);
        }

        const wav = toWav(samples);
        return new Response(wav, {
          headers: {
            'Content-Type': 'audio/wav',
            'Content-Length': String(wav.byteLength),
            'X-Emotion': emotion,
            'X-Depth': String(depth),
            ...cors(),
          },
        });
      } catch (e) {
        return json({ error: e.message || 'server error' }, 500);
      }
    }

    return json({ error: 'not found' }, 404);
  },
};
