# 🎙 বাংলা ভয়েস স্টুডিও

বাংলায় আবেগসহ AI ভয়েস তৈরির ওয়েব অ্যাপ (PWA) — Google Gemini TTS দিয়ে চলে।

## ✨ ফিচার

- **৮টি ইমোশন** — রাগ, দুঃখ, খুশি, ফিসফিস, গল্প, নিউজ, মজা, স্বাভাবিক (প্রতিটির ৪ লেভেল)
- **ইন্টেনসিটি কন্ট্রোল** — হালকা থেকে সর্বোচ্চ
- **মাল্টি-key + অটো-সুইচ** — একটার quota শেষ হলে নিজে থেকে পরবর্তী key-তে যায় (প্রায় unlimited)
- **Cache** — একই লেখা দিলে নতুন API call হয় না, quota বাঁচে
- **MP3/WAV ডাউনলোড**
- **Speech to Text** — SRT/JSON সাবটাইটেল
- **PWA** — ফোনে অ্যাপ হিসেবে ইনস্টলযোগ্য, offline চলে
- **মোবাইল-first responsive UI**

## 📁 ফাইল

| ফাইল | কাজ |
|---|---|
| `index.html` | পুরো website (একটাই ফাইল) |
| `manifest.webmanifest` + `sw.js` | PWA কনফিগ + Service Worker |
| `icon.*` | অ্যাপ আইকন |
| `*.wav` | নমুনা ভয়েস (গ্যালারি) |
| `prompts.json` | 🧠 ইমোশন prompt ডেটাবেস |
| `deep-tts-worker/` | ☁️ Cloudflare Worker (key hiding + TTS proxy) |

## 🚀 Deploy

### Cloudflare Pages (সহজ উপায়)
1. [dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**
2. এই repo সিলেক্ট করুন → Branch: `main` → Save and Deploy
3. শেষ! `https://bangla-voice-studio.pages.dev` পাবেন

### Cloudflare Workers (TTS API-র জন্য)
```bash
cd deep-tts-worker
npx wrangler deploy
npx wrangler secret put GEMINI_KEY
```

## 🔑 API Key

প্রথমবার ওপেন করলে site নিজের Google AI Studio key চাইবে (শুধু একবার)।
[Google AI Studio](https://aistudio.google.com/apikey) থেকে ফ্রি key নিন।
একাধিক key যোগ করলে দৈনিক সীমা বাড়ে।

---
💻 Developer: **Chandan Das**
