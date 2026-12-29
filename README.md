# 🎬 Sarathi Studio

**AI-Powered Content Studio for Android** — *555+ Integrated Skills • Local & Cloud AI • Inbuilt Browser • Standalone APK • Hindi/English*

<p align="center">
  <img src="docs/skills-tab.png" alt="Skills Tab" width="200"/>
  <img src="docs/detail-modal.png" alt="Detail Modal" width="200"/>
  <img src="docs/creator-tools.png" alt="Creator Tools" width="200"/>
</p>

<p align="center">
  <a href="https://github.com/pawanshukla7/SarathiStudio/releases/tag/v1.2.0">
    <img src="https://img.shields.io/badge/Download-APK%20v1.2.0-brightgreen?style=for-the-badge&logo=android" alt="Download APK"/>
  </a>
  <a href="https://github.com/pawanshukla7/SarathiStudio/releases">
    <img src="https://img.shields.io/badge/All-Releases-blue?style=for-the-badge&logo=github" alt="All Releases"/>
  </a>
</p>

---

## ✨ Features

<img align="right" src="docs/bottom-nav.png" alt="Bottom Navigation" width="150"/>

- **🧠 Real AI That Works** — Run Ollama locally **or** save an API key (OpenAI, OpenRouter, Groq, Gemini, Anthropic, custom/LocalAI)
- **⬇️ One-Tap Local Model Download** — Pull `llama3.2:1b`, `qwen2.5:0.5b`, `gemma2:2b`, `phi3:mini`, `tinyllama` or any Ollama model straight from the app
- **🔍 Auto-Detect Local Servers** — Finds Ollama, llama.cpp, LM Studio or LocalAI on `127.0.0.1`
- **🌐 Inbuilt Browser** — Native WebView overlay with URL bar, back/forward/reload, start page, quick bookmarks and downloads; every external link in the app opens here automatically
- **📱 Standalone Android APK** — Pure WebView wrapper, no AntiGem runtime dependency
- **🧩 555+ Integrated Skills** — From all your phone's skill sources in one place
- **🔍 Skills Tab** — Search, filter by 9 categories, view full details offline
- **🎨 17 Creator Tool Cards** — One-tap starter prompts for your favorite tools
- **🌐 Bilingual** — Full Hindi (हिन्दी) and English interface
- **📋 Copy & Ask AI** — Copy skill prompts directly or send them to AI chat
- **🔒 Private by Default** — API keys stay only in this device's local storage; no telemetry

### AI Providers

| Provider | Setup | Model pull |
|----------|-------|------------|
| **Ollama (Local)** | Run Ollama on phone/Termux or LAN | ✅ `/api/pull` with progress |
| **OpenAI** | Save `sk-...` key | Cloud |
| **OpenRouter / Groq** | Save API key | Cloud |
| **Google Gemini** | Save API key | Cloud |
| **Anthropic Claude** | Save API key | Cloud |
| **Custom / Local API** | Base URL + model (OpenAI-compatible), no key needed | ✅ llama.cpp / LM Studio / LocalAI |

> **Android local model setup:** install [Termux](https://play.google.com/store/search?q=Termux&c=apps), then run:
> ```sh
> pkg update && pkg install -y ollama
> ollama serve
> ```
> Then open Sarathi Studio → **AI** → **⬇️ Download local model** and tap a model chip. Models download once and work offline afterwards. Prefer an on-device model app? Try [PocketPal AI](https://play.google.com/store/search?q=PocketPal%20AI&c=apps).

### Skill Categories
| Category | Skills | |
|----------|--------|---|
| 🎬 Creator | 126 | YouTube, Facebook, Video Editing, ClipPolish & more |
| 💻 Code | 187 | Development, automation, and programming skills |
| 🤖 AI | 86 | AI agents, LLM, and model integration skills |
| 🔒 Security | 40 | Reverse engineering, pentesting, and security skills |
| 📝 Docs | 25 | Documentation, reports, and writing skills |
| 🎨 Design | 18 | UI/UX, graphics, and design system skills |
| 💼 Business | 12 | Marketing, operations, and business skills |
| 📊 Data | 11 | Data analysis, scraping, and visualization skills |
| 🗂️ Other | 50 | Additional utilities and tools |

## 📥 Download

[![Download APK](https://img.shields.io/badge/⬇️_Download-Sarathi_Studio_v1.2.0-blue?style=for-the-badge)](https://github.com/pawanshukla7/SarathiStudio/releases/download/v1.2.0/SarathiStudio-v1.2.0.apk)

| File | Size | SHA-256 |
|------|------|---------|
| `SarathiStudio-v1.2.0.apk` | 2.55 MB | `e702e33c36456b6704ec2dec7d3b74fdb182d20d3074e1bff73cb4339809b3d0` |

> **⚠️ Note:** This is a research/educational APK. Skills are bundled for offline browsing within the app.

## 🚀 Installation

1. **Download** the APK from [Releases](https://github.com/pawanshukla7/SarathiStudio/releases/tag/v1.2.0)
2. **Enable "Install from unknown sources"** on your Android device
3. **Open the APK** and tap Install
4. **Open Sarathi Studio → AI** and either pull a local Ollama model or save an API key

## 🛠️ Tech Stack

| Component | Technology |
|-----------|-----------|
| App Shell | Android WebView (Java) |
| Bridge | SarathiNative + `SarathiBrowser` `@JavascriptInterface` |
| Inbuilt Browser | Native `BrowserView` WebView overlay (`window.SarathiBrowser`) |
| AI Engine | `askAI()` → Ollama `/api/generate`, `/api/pull`, OpenAI-compatible, Gemini, Anthropic |
| Networking | Native `NetClient` (no CORS), cleartext allowed for localhost |
| Skills Engine | Custom `build_skills.py` extractor |
| Data Format | `index.json` + 555 `.md` body files |
| Asset Serving | Custom `AssetServer` (serves `.md` as `text/plain`) |
| Min SDK | API 26 (Android 8.0+) |
| Target SDK | API 34 |

## 📸 Screenshots

> Screenshots coming soon — build and contribute!

## 🤝 Contributing

Have a skill you want to add? Feel free to open an issue or PR!

## 📄 License

```
This project is provided for educational and research purposes only.
No warranty expressed or implied.
```

---

<p align="center">
  Made with ❤️ by <a href="https://github.com/pawanshukla7">pawanshukla7</a>
</p>
