# 🎙 Deep Emotion TTS — Cloudflare Worker

Gemini TTS-র উপরে একটা Worker স্তর যোগ করে ভয়েসকে **আরও deep ও emotional** করে।

## এটা কী করে?

| ফিচার | বর্ণনা |
|---|---|
| 🔥 **Deep emotional prompt** | প্রতিটি ইমোশনের ৪ লেভেল (low→high) + "hold nothing back" extra — client-এর চেয়ে অনেক শক্ত |
| 🎚 **Voice depth (pitch)** | `depth` প্যারামিটার দিয়ে গলা নিচু/গভীর করে (০-১০০, ১০০ হলে ৩০% নিচু পিচ) |
| 🌊 **Reverb depth** | সামান্য room-tone — ইমোশন আরও গভীর মনে হয় |
| 📏 **Normalization** | RMS normalize — ভয়েস একসমান, কোনো অংশে আওয়াজ কম-বেশি নয় |
| 🔑 **Key লুকানো** | Gemini key Worker-এর secret — ক্লায়েন্টে যায় না |
| 🔁 **মডেল fallback** | ৪টি Gemini TTS মডেল একটার পর একটা চেষ্টা করে |

## API

```
POST /api/tts
Content-Type: application/json

{
  "text": "বাংলা লেখা...",
  "emotion": "angry",     // angry|sad|happy|whisper|story|news|funny|natural
  "intensity": 90,        // 0-100
  "voice": "Fenrir",      // Fenrir|Zephyr|Aoede|Orus|Kore|Leda|Puck|Charon
  "speed": 55,            // 0-100
  "pitch": 45,            // 0-100
  "depth": 60             // 0-100 — কতটা গভীর গলা
}

→ audio/wav (binary)
```

## Deploy (২ উপায়)

### উপায় ১ — Dashboard (ফোনেও হয়, সহজ) ✅
1. [dash.cloudflare.com](https://dash.cloudflare.com) → লগইন
2. **Workers & Pages** → **Create** → **Create Worker** → নাম দাও (যেমন `deep-emotion-tts`)
3. **Edit code** → `worker.js` ফাইলের পুরো কোড পেস্ট করো → **Deploy**
4. **Settings → Variables and Secrets** → **Add** → Name: `GEMINI_KEY`, Value: আপনার key, টাইপ: **Secret** → Save
5. শেষ! Worker URL পাবেন (`https://deep-emotion-tts.<subdomain>.workers.dev`)

### উপায় ২ — wrangler CLI (কম্পিউটারে)
```bash
npm install -g wrangler
wrangler login
cd deep-tts-worker
wrangler deploy
wrangler secret put GEMINI_KEY   # key পেস্ট করো
```

## টেস্ট

```bash
curl -X POST https://deep-emotion-tts.<subdomain>.workers.dev/api/tts \
  -H "Content-Type: application/json" \
  -d '{"text":"কী বললে তুমি?!","emotion":"angry","intensity":95,"voice":"Fenrir","depth":70}' \
  --output angry-deep.wav
```

## Depth কীভাবে কাজ করে?

> ⚠️ **গুরুত্বপূর্ণ:** `depth` ডিফল্ট **০ (বন্ধ)**। Pitch/reverb ইফেক্ট সহজ algorithm দিয়ে করা, তাই voice quality একটু কমাতে পারে (metallic/distortion)। **সেরা voice পেতে depth=0 রাখুন** — তখন শুধু prompt + normalize কাজ করবে, আসল Gemini voice অক্ষত থাকবে।

`depth: 0` → আসল voice (শুধু normalize) ✅ **সুপারিশ**
`depth: 50` → ১৫% নিচু পিচ + মৃদু reverb — গভীর তবে একটু ঝাপসা
`depth: 100` → ৩০% নিচু পিচ + বেশি reverb — গভীর কিন্তু artifacts থাকতে পারে

> ⚠️ pitch কমালে duration একটু বাড়ে। ইমোশনাল voice-এ এটা স্বাভাবিক, কিন্তু quality ঝুঁকিপূর্ণ।
