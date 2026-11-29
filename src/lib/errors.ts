import type {
  ErrorCode,
  ExecutionBackend,
  MappedAppError,
  TranscriberStatus,
  TranscriptionEngine,
  UiLanguage,
  WhisperModelId,
} from '../types';
import { AudioProcessError } from './audio';
import { GroqApiError } from './groq';

export interface ErrorContext {
  engine?: TranscriptionEngine;
  stage: TranscriberStatus | 'load' | 'decode' | 'transcribe' | 'worker' | 'groq';
  modelId?: WhisperModelId | string;
  backend?: ExecutionBackend | 'groq-cloud' | null;
  fileName?: string;
  fileSizeBytes?: number;
  explicitCode?: ErrorCode;
  uiLanguage?: UiLanguage;
}

export function checkBrowserCapabilities(engine: TranscriptionEngine = 'groq'): {
  supported: boolean;
  missing: string[];
} {
  const missing: string[] = [];
  const win =
    typeof window !== 'undefined'
      ? (window as Window & typeof globalThis & { webkitAudioContext?: unknown })
      : null;

  if (win && !win.AudioContext && !win.webkitAudioContext) {
    missing.push('AudioContext');
  }

  if (engine === 'offline') {
    if (typeof WebAssembly === 'undefined') {
      missing.push('WebAssembly');
    }
    if (typeof Worker === 'undefined') {
      missing.push('Web Workers');
    }
  }

  return { supported: missing.length === 0, missing };
}

export function detectErrorCode(rawError: unknown, context: ErrorContext): ErrorCode {
  if (context.explicitCode) {
    return context.explicitCode;
  }

  if (rawError instanceof GroqApiError) {
    if (rawError.status === 401 || rawError.status === 403) {
      return 'GROQ_MISSING_OR_INVALID_KEY';
    }
    if (rawError.status === 429) {
      return 'GROQ_RATE_LIMITED';
    }
    if (rawError.status === 413) {
      return 'GROQ_FILE_TOO_LARGE';
    }
    if (rawError.isZeroStatusNetworkOrCors || rawError.status === 0) {
      const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
      return isOffline ? 'GROQ_NETWORK_OFFLINE' : 'GROQ_CORS_BLOCKED';
    }
    return 'GROQ_SERVER_ERROR';
  }

  if (rawError instanceof AudioProcessError) {
    if (rawError.kind === 'BROWSER_NOT_SUPPORTED') return 'BROWSER_NOT_SUPPORTED';
    if (rawError.kind === 'OUT_OF_MEMORY') return 'OUT_OF_MEMORY';
    return 'AUDIO_DECODE_FAILED';
  }

  const errObj = rawError as { name?: string; message?: string } | null;
  const name = String(errObj?.name || '').toLowerCase();
  const message = String(errObj?.message || rawError || '').toLowerCase();
  const combined = `${name} ${message}`;

  if (
    name.includes('quotaexceeded') ||
    combined.includes('quota') ||
    combined.includes('ns_error_dom_quota_reached') ||
    combined.includes('disk full') ||
    combined.includes('no space')
  ) {
    return 'QUOTA_EXCEEDED';
  }

  if (
    rawError instanceof RangeError ||
    combined.includes('out of memory') ||
    combined.includes('oom') ||
    combined.includes('bad_alloc') ||
    combined.includes('allocation failed') ||
    combined.includes('cannot enlarge memory') ||
    combined.includes('memory access out of bounds') ||
    combined.includes('std::bad_alloc')
  ) {
    return 'OUT_OF_MEMORY';
  }

  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;

  if (context.engine === 'groq' || context.stage === 'groq') {
    if (isOffline) return 'GROQ_NETWORK_OFFLINE';
    if (
      combined.includes('cors') ||
      combined.includes('failed to fetch') ||
      combined.includes('networkerror')
    ) {
      return 'GROQ_CORS_BLOCKED';
    }
  }

  if (
    isOffline &&
    (context.stage === 'load' ||
      context.stage === 'downloading-model' ||
      context.stage === 'loading-model')
  ) {
    return 'OFFLINE_UNCACHED';
  }

  if (
    context.stage === 'load' ||
    context.stage === 'downloading-model' ||
    combined.includes('failed to fetch') ||
    combined.includes('networkerror') ||
    combined.includes('network error') ||
    combined.includes('load failed') ||
    combined.includes('err_internet_disconnected') ||
    combined.includes('http error') ||
    combined.includes('status code')
  ) {
    return isOffline ? 'OFFLINE_UNCACHED' : 'MODEL_DOWNLOAD_FAILED';
  }

  if (
    combined.includes('webgpu') ||
    combined.includes('gpudevice') ||
    combined.includes('device lost') ||
    combined.includes('adapter')
  ) {
    return 'WEBGPU_CRASHED';
  }

  if (context.stage === 'decode' || context.stage === 'decoding-audio' || name.includes('encodingerror')) {
    return 'AUDIO_DECODE_FAILED';
  }

  if (context.stage === 'worker') {
    return 'WORKER_CRASHED';
  }

  return 'UNKNOWN_ERROR';
}

interface ErrorCopyEntry {
  ar: { title: string; reason: string; fix: string };
  en: { title: string; reason: string; fix: string };
  suggestOpenSettings?: boolean;
  suggestOfflineFallback?: boolean;
}

const ERROR_COPY: Record<ErrorCode, ErrorCopyEntry> = {
  GROQ_MISSING_OR_INVALID_KEY: {
    ar: {
      title: 'مفتاح Groq API غير مُدخل أو غير صالح (401)',
      reason: 'لم يتم حفظ مفتاح Groq بعد، أو أن المفتاح المحفوظ منتهي الصلاحية أو نُسخ بشكل ناقص.',
      fix: 'افتح صفحة «الإعدادات» وأنشئ مفتاحاً مجانياً يبدأ بـ gsk_ من console.groq.com/keys ثم احفظه وأعد المحاولة.',
    },
    en: {
      title: 'Missing or invalid Groq API key (401)',
      reason: 'No Groq API key is saved yet, or the stored key was revoked or copied with extra characters.',
      fix: 'Open Settings, create a free gsk_ key at console.groq.com/keys, save it, and click Retry.',
    },
    suggestOpenSettings: true,
  },
  GROQ_RATE_LIMITED: {
    ar: {
      title: 'تم تجاوز حد الاستخدام المؤقت في خدمة Groq (429)',
      reason: 'تفرض الخطة المجانية في Groq حداً لعدد الدقائق الصوتية أو الطلبات في الدقيقة أو الساعة.',
      fix: 'انتظر دقيقة ثم اضغط «إعادة المحاولة» (سيستكمل التطبيق من نفس الجزء دون ضياع النص السابق).',
    },
    en: {
      title: 'Groq rate limit reached (429)',
      reason: 'The free Groq tier enforces per-minute and per-hour audio duration limits.',
      fix: 'Wait a moment and click Retry — completed chunks and transcript text are preserved.',
    },
  },
  GROQ_FILE_TOO_LARGE: {
    ar: {
      title: 'رفض خادم Groq المقطع الصوتي لتجاوز الحجم المسموح (413)',
      reason: 'الحد الأقصى لحجم كل طلب في Groq هو 25 ميجابايت، وقد تجاوز المقطع المرسل هذا السقف.',
      fix: 'اضغط «إعادة المحاولة»، وإذا تكرّر الخطأ انتقل إلى «الوضع بدون إنترنت» لتفريغ الملف محلياً.',
    },
    en: {
      title: 'Audio chunk rejected as too large (413)',
      reason: 'Groq enforces a 25 MB limit per uploaded audio chunk.',
      fix: 'Click Retry, or switch to Offline Mode to transcribe the recording locally on your device.',
    },
    suggestOfflineFallback: true,
  },
  GROQ_NETWORK_OFFLINE: {
    ar: {
      title: 'لا يوجد اتصال بالإنترنت للتواصل مع خادم Groq',
      reason: 'الوضع السريع يعتمد على رفع المقاطع إلى خادم Groq، واتصال الإنترنت مقطوع حالياً.',
      fix: 'أعد الاتصال بالإنترنت واضغط «إعادة المحاولة»، أو انتقل إلى «الوضع بدون إنترنت (على الجهاز)».',
    },
    en: {
      title: 'You are offline — cannot reach Groq API',
      reason: 'Fast Mode uploads audio chunks to Groq and requires an active internet connection.',
      fix: 'Reconnect to the internet and click Retry, or switch to Offline Mode on your device.',
    },
    suggestOfflineFallback: true,
  },
  GROQ_CORS_BLOCKED: {
    ar: {
      title: 'توقّف الاتصال المباشر بخادم Groq (حجب CORS أو انقطاع الشبكة)',
      reason: 'قد تمنع سياسة CORS أو إضافة حظر الإعلانات أو جدار الحماية الاتصال المباشر بـ api.groq.com.',
      fix: 'عطّل إضافات حجب الطلبات لهذا الموقع وأعد المحاولة، أو استخدم «الوضع بدون إنترنت (على الجهاز)» كبديل فوري.',
    },
    en: {
      title: 'Direct request to Groq was blocked (CORS or network drop)',
      reason: 'A browser extension, privacy shield, firewall, or CORS policy blocked the direct request to api.groq.com.',
      fix: 'Disable request-blocking extensions for this site and retry, or switch immediately to Offline Mode.',
    },
    suggestOfflineFallback: true,
  },
  GROQ_SERVER_ERROR: {
    ar: {
      title: 'أعاد خادم Groq خطأً مؤقتاً أثناء المعالجة',
      reason: 'قد يواجه خادم Groq ضغطاً مؤقتاً (5xx) أو تعذّر عليه قراءة تنسيق المقطع.',
      fix: 'انتظر بضع ثوانٍ واضغط «إعادة المحاولة»، أو حوّل إلى «الوضع بدون إنترنت».',
    },
    en: {
      title: 'Groq server returned an error during transcription',
      reason: 'Groq may be experiencing temporary load (5xx) or had trouble parsing the audio chunk.',
      fix: 'Wait a few seconds and click Retry, or switch to Offline Mode.',
    },
    suggestOfflineFallback: true,
  },
  AUDIO_DECODE_FAILED: {
    ar: {
      title: 'تعذّر قراءة الملف الصوتي أو فكّ تشفيره',
      reason: 'قد يكون الملف تالفاً أو فارغاً أو مرمّزاً بصيغة صوتية غير مدعومة في متصفح جهازك.',
      fix: 'تأكّد أن الملف يعمل في مشغّل الصوت، وجرّب صيغة شائعة مثل MP3 أو WAV أو M4A أو AAC أو OGG أو FLAC.',
    },
    en: {
      title: 'Could not decode the audio file',
      reason: 'The file may be corrupted, empty, or encoded with a codec your browser cannot decode.',
      fix: 'Verify the file plays normally and try an MP3, WAV, M4A, AAC, OGG, or FLAC recording.',
    },
  },
  OUT_OF_MEMORY: {
    ar: {
      title: 'نفدت الذاكرة المتاحة أثناء معالجة التسجيل',
      reason: 'التسجيل طويل جداً أو أن المعالجة استهلكت ذاكرة أعلى مما يسمح به متصفح الهاتف حالياً.',
      fix: 'أغلق التبويبات الأخرى، واستخدم «الوضع السريع (Groq)» لأنه أخف على الذاكرة، أو قسّم المحاضرة إلى جزأين.',
    },
    en: {
      title: 'Device ran out of memory while processing audio',
      reason: 'Very long recordings or large local models can exceed mobile browser memory limits.',
      fix: 'Close other browser tabs, prefer Fast Mode (Groq), or split the lecture into shorter parts.',
    },
  },
  MODEL_DOWNLOAD_FAILED: {
    ar: {
      title: 'تعذّر إكمال تنزيل الموديل المحلي',
      reason: 'انقطع الاتصال بالإنترنت أثناء التنزيل أو كانت الشبكة غير مستقرة.',
      fix: 'تحقّق من ثبات الإنترنت (يفضّل Wi-Fi لأول تنزيل) ثم اضغط «إعادة المحاولة».',
    },
    en: {
      title: 'On-device model download failed',
      reason: 'The internet connection was interrupted while fetching the model files.',
      fix: 'Check your connection (Wi-Fi recommended for first-time download) and click Retry.',
    },
  },
  QUOTA_EXCEEDED: {
    ar: {
      title: 'امتلأت مساحة التخزين المتاحة للمتصفح',
      reason: 'لا توجد مساحة كافية لحفظ الموديل المحلي في ذاكرة المتصفح المؤقتة أو أنك في التصفح الخفي.',
      fix: 'حرّر مساحة على جهازك وتجنّب وضع التصفح الخفي، أو استخدم «الوضع السريع (Groq)».',
    },
    en: {
      title: 'Browser storage quota exceeded',
      reason: 'There is not enough free storage to cache the local model, or private browsing limits storage.',
      fix: 'Free up device storage, avoid private/incognito mode, or switch to Fast Mode (Groq).',
    },
  },
  WEBGPU_CRASHED: {
    ar: {
      title: 'توقّف مسرّع الرسوميات (WebGPU) أثناء المعالجة',
      reason: 'رفض معالج الرسوميات تشغيل بعض عمليات الموديل أو فقد الجلسة.',
      fix: 'اضغط «إعادة المحاولة» ليتم التحويل تلقائياً إلى معالج WASM الأكثر استقراراً.',
    },
    en: {
      title: 'WebGPU acceleration stopped during inference',
      reason: 'The device GPU rejected a shader operation or lost the compute device.',
      fix: 'Click Retry to fall back automatically to quantized WASM execution.',
    },
  },
  WORKER_CRASHED: {
    ar: {
      title: 'توقّف المعالج الخلفي للتفريغ بشكل مفاجئ',
      reason: 'أغلق نظام الهاتف العملية لأن التبويب انتقل إلى الخلفية أو قُفلت الشاشة أو بسبب ضغط الذاكرة.',
      fix: 'أبقِ الصفحة مفتوحة في المقدمة ولا تقفل الشاشة أثناء التفريغ ثم اضغط «إعادة المحاولة».',
    },
    en: {
      title: 'Background transcription worker stopped unexpectedly',
      reason: 'The OS killed the worker while the tab was backgrounded, screen locked, or under memory pressure.',
      fix: 'Keep the tab open in the foreground and click Retry (or switch to Fast Mode).',
    },
  },
  BROWSER_NOT_SUPPORTED: {
    ar: {
      title: 'هذا المتصفح لا يدعم متطلبات معالجة الصوت المطلوبة',
      reason: 'إصدار المتصفح قديم ويفتقر إلى واجهات Web Audio / WebAssembly الأساسية.',
      fix: 'حدّث متصفحك إلى أحدث إصدار من Safari (iOS 15.4+) أو Google Chrome.',
    },
    en: {
      title: 'Your browser is not supported',
      reason: 'This browser version is missing required Web Audio or WebAssembly APIs.',
      fix: 'Update to the latest version of Safari (iOS 15.4+), Chrome, Edge, or Firefox.',
    },
  },
  OFFLINE_UNCACHED: {
    ar: {
      title: 'أنت غير متصل بالإنترنت والموديل المحلي غير محفوظ بعد',
      reason: 'يحتاج الموديل المحلي للتنزيل لمرة واحدة فقط قبل أن يعمل بدون إنترنت.',
      fix: 'اتصل بالإنترنت لتنزيله في المرة الأولى واضغط «إعادة المحاولة»؛ بعدها سيعمل دون إنترنت دائماً.',
    },
    en: {
      title: 'Offline — local model is not cached yet',
      reason: 'The selected on-device model must be downloaded once before offline use.',
      fix: 'Connect to the internet for the initial download and click Retry.',
    },
  },
  UNKNOWN_ERROR: {
    ar: {
      title: 'تعذّر إتمام عملية التفريغ بسبب خطأ تقني',
      reason: 'واجه التطبيق استثناءً غير متوقع أثناء معالجة هذا التسجيل.',
      fix: 'اضغط «إعادة المحاولة»، وإذا تكرّر الخطأ انسخ التفاصيل التقنية أدناه.',
    },
    en: {
      title: 'Transcription stopped due to an unexpected technical error',
      reason: 'An unhandled exception occurred while processing this recording.',
      fix: 'Click Retry, or copy the technical details below for troubleshooting.',
    },
  },
};

export function mapToArabicError(rawError: unknown, context: ErrorContext): MappedAppError {
  console.error('[Tafreegh Error]', { context, rawError });

  const lang: UiLanguage = context.uiLanguage ?? 'ar';
  const code = detectErrorCode(rawError, context);
  const entry = ERROR_COPY[code];
  const localized = entry[lang];

  const errObj = rawError as { name?: string; message?: string; stack?: string } | null;
  const rawName = errObj?.name || typeof rawError;
  const rawMessage = errObj?.message || String(rawError || 'No message');
  const rawStack = errObj?.stack || '';

  const detailsLines = [
    `ErrorCode: ${code}`,
    `Engine: ${context.engine || 'n/a'}`,
    `Stage: ${context.stage}`,
    `Model: ${context.modelId || 'n/a'}`,
    `Backend: ${context.backend || 'n/a'}`,
    `File: ${context.fileName ? `${context.fileName} (${context.fileSizeBytes ?? 0} bytes)` : 'n/a'}`,
    `Online: ${typeof navigator !== 'undefined' ? String(navigator.onLine) : 'n/a'}`,
    `UserAgent: ${typeof navigator !== 'undefined' ? navigator.userAgent : 'n/a'}`,
    `Timestamp: ${new Date().toISOString()}`,
    `RawError: ${rawName}: ${rawMessage}`,
    rawStack ? `Stack:\n${rawStack}` : '',
  ].filter(Boolean);

  return {
    code,
    title: localized.title,
    reason: localized.reason,
    fix: localized.fix,
    technicalDetails: detailsLines.join('\n'),
    suggestOpenSettings: entry.suggestOpenSettings,
    suggestOfflineFallback: entry.suggestOfflineFallback,
  };
}
