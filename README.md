# تفريغ — Tafreegh (AI Lecture Transcription PWA)

تطبيق ويب تقدمي (PWA) احترافي لتحويل تسجيلات المحاضرات الصوتية إلى نصوص واضحة ومنسّقة، مع دعم كامل للنصوص المختلطة (العربية والإنجليزية) والعمل باللغتين العربية (RTL) والإنجليزية (LTR).

- **الرابط المباشر بعد تفعيل GitHub Pages:** `https://ddxahmed.github.io/ailecture-transcription/`
- **الوضع السريع (الافتراضي):** يعتمد على واجهة Groq (`whisper-large-v3-turbo`) عبر مفتاحك المجاني المحفوظ محلياً في `localStorage` فقط، مع تقطيع تلقائي ~10 دقائق بصيغة WAV (<25 م.ب).
- **الوضع بدون إنترنت (على الجهاز):** يعمل محلياً داخل المتصفح عبر Transformers.js (WebGPU / WASM) دون إرسال الصوت إلى أي خادم.

## التشغيل المحلي

```bash
npm install
npm run dev
```

## الاختبار والبناء

```bash
npm test
npm run build
```

## النشر على GitHub Pages

يتضمّن المستودع ملف [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) للنشر التلقائي فور كل `push` إلى الفرع `main`:
1. من مستودعك على GitHub افتح **Settings → Pages**.
2. اختر **Source: GitHub Actions**.

---

تم التطوير بواسطة **DdxAhmed** · Built with ❤️ by Ahmed.
