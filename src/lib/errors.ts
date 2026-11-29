import { AudioProcessError } from './audio';
import { GroqApiError } from './groq';
import { redactSecrets } from './keyStorage';
import type { ErrorCode, MappedAppError, UiLanguage } from '../types';

interface ErrorEntry {
  title: string;
  reason: string;
  fix: string;
  suggestOpenSettings?: boolean;
}

const ERROR_DICTIONARY: Record<UiLanguage, Record<ErrorCode, ErrorEntry>> = {
  ar: {
    AUDIO_DECODE_FAILED: {
      title: 'تعذّر قراءة هذا الملف الصوتي',
      reason: 'قد تكون صيغة الملف غير مدعومة في هذا المتصفح أو أن الملف الصوتي تالف أو مقطوع.',
      fix: 'جرّب ملفاً بصيغة MP3 أو M4A أو WAV أو FLAC وتأكد من أنه يعمل في مشغّل الصوت على جهازك.',
    },
    OUT_OF_MEMORY: {
      title: 'نفدت ذاكرة المتصفح أثناء تجهيز الملف الصوتي',
      reason: 'التسجيلات الطويلة جداً تستهلك ذاكرة كبيرة على الهواتف عند تقسيمها.',
      fix: 'أغلق التبويبات الأخرى المفتوحة في المتصفح ثم أعد المحاولة.',
    },
    QUOTA_EXCEEDED: {
      title: 'مساحة التخزين المؤقت في المتصفح ممتلئة',
      reason: 'لا توجد مساحة كافية لحفظ سجل الجلسة في المتصفح.',
      fix: 'احذف بعض الجلسات القديمة من السجل أو صدّر نسخة احتياطية JSON ثم أعد المحاولة.',
    },
    BROWSER_NOT_SUPPORTED: {
      title: 'هذا المتصفح لا يدعم واجهات الصوت المطلوبة',
      reason: 'يحتاج التطبيق إلى دعم Web Audio API و Fetch في المتصفح.',
      fix: 'افتح التطبيق في أحدث إصدار من Safari على آيفون أو Chrome على أندرويد وسطح المكتب.',
    },
    GROQ_MISSING_OR_INVALID_KEY: {
      title: 'مفتاح Groq API غير موجود أو غير صالح (401)',
      reason: 'لم يتم إدخال مفتاح Groq API بعد، أو أن المفتاح المحفوظ منتهي الصلاحية أو غير صحيح.',
      fix: 'افتح الإعدادات، الصق مفتاحاً صالحاً من console.groq.com/keys يبدأ بـ gsk_ ثم احفظه وأعد المحاولة.',
      suggestOpenSettings: true,
    },
    GROQ_RATE_LIMITED: {
      title: 'تم الوصول إلى حد الطلبات المؤقت على Groq (429)',
      reason: 'تجاوزت الحصة المجانية في الدقيقة أو في الساعة الصوتية لحساب Groq الخاص بك.',
      fix: 'انتظر دقيقة واحدة ثم اضغط «إعادة المحاولة»، أو استخدم موديل Whisper Large V3 Turbo لاستهلاك أقل للحصة.',
    },
    GROQ_FILE_TOO_LARGE: {
      title: 'حجم المقطع الصوتي يتجاوز الحد المسموح به (413)',
      reason: 'رفض خادم Groq المقطع لأن حجمه تجاوز 25 ميجابايت للطلب الواحد.',
      fix: 'اضغط «إعادة المحاولة» أو قسّم الملف الصوتي الطويل إلى جزأين.',
    },
    GROQ_NETWORK_OFFLINE: {
      title: 'لا يوجد اتصال بالإنترنت لإتمام الطلب',
      reason: 'انقطع الاتصال بالشبكة أثناء إرسال المقطع الصوتي إلى خادم Groq.',
      fix: 'تحقّق من اتصالك بالإنترنت ثم اضغط «إعادة المحاولة» لاستكمال الأجزاء المتبقية.',
    },
    GROQ_CORS_BLOCKED: {
      title: 'تم حجب الاتصال المباشر بخادم Groq في المتصفح',
      reason: 'حجبت إضافة في المتصفح (مثل مانع إعلانات متشدد أو VPN) أو جدار حماية الشبكة الطلب المرسل إلى api.groq.com.',
      fix: 'عطّل مانع الإعلانات لهذا الموقع أو جرّب شبكة أخرى، ثم اضغط «إعادة المحاولة».',
    },
    GROQ_SERVER_ERROR: {
      title: 'خطأ مؤقت في خادم Groq السحابي',
      reason: 'واجهت خدمة Groq ضغطاً مؤقتاً أو خطأً داخلياً أثناء معالجة المقطع.',
      fix: 'انتظر بضع ثوانٍ ثم اضغط «إعادة المحاولة».',
    },
    UNKNOWN_ERROR: {
      title: 'حدث خطأ غير متوقّع أثناء المعالجة',
      reason: 'توقفت العملية بسبب استثناء برمجي أو قيود من المتصفح.',
      fix: 'اضغط «إعادة المحاولة»، وإذا استمرت المشكلة انسخ التفاصيل التقنية لمراجعتها.',
    },
  },
  en: {
    AUDIO_DECODE_FAILED: {
      title: 'Could not decode this audio file',
      reason: 'The file codec is unsupported by this browser or the audio recording is corrupted.',
      fix: 'Try a standard MP3, M4A, WAV, or FLAC recording and verify it plays normally on your device.',
    },
    OUT_OF_MEMORY: {
      title: 'Browser ran out of memory while preparing audio',
      reason: 'Very long recordings require substantial RAM when splitting on mobile devices.',
      fix: 'Close unused browser tabs and retry.',
    },
    QUOTA_EXCEEDED: {
      title: 'Browser local storage is full',
      reason: 'Not enough storage space remains to save the session.',
      fix: 'Export a JSON backup and clear older sessions in History, then retry.',
    },
    BROWSER_NOT_SUPPORTED: {
      title: 'Browser lacks required audio APIs',
      reason: 'Tafreegh requires Web Audio API and Fetch support.',
      fix: 'Open the app in the latest Safari on iOS or Chrome/Edge on Android and desktop.',
    },
    GROQ_MISSING_OR_INVALID_KEY: {
      title: 'Groq API key is missing or invalid (401)',
      reason: 'No Groq API key is saved yet, or the key was rejected by Groq.',
      fix: 'Open Settings, paste a valid key starting with gsk_ from console.groq.com/keys, save it, and retry.',
      suggestOpenSettings: true,
    },
    GROQ_RATE_LIMITED: {
      title: 'Groq rate limit reached (429)',
      reason: 'Your Groq account hit its per-minute or hourly audio quota.',
      fix: 'Wait a minute and click Retry, or select Whisper Large V3 Turbo for lower quota consumption.',
    },
    GROQ_FILE_TOO_LARGE: {
      title: 'Audio payload exceeded Groq 25 MB limit (413)',
      reason: 'The uploaded audio request exceeded Groq’s 25 MB limit.',
      fix: 'Click Retry or split an unusually large file.',
    },
    GROQ_NETWORK_OFFLINE: {
      title: 'No internet connection for Groq request',
      reason: 'Your network connection dropped while sending audio to Groq.',
      fix: 'Check your internet connection and click Retry to continue from the remaining chunk.',
    },
    GROQ_CORS_BLOCKED: {
      title: 'Direct connection to Groq was blocked',
      reason: 'A browser extension (strict ad-blocker/privacy shield) or firewall blocked api.groq.com.',
      fix: 'Pause strict content blockers for this site or switch networks, then click Retry.',
    },
    GROQ_SERVER_ERROR: {
      title: 'Temporary Groq server error',
      reason: 'Groq returned a temporary 5xx error while processing the audio chunk.',
      fix: 'Wait a few seconds and click Retry.',
    },
    UNKNOWN_ERROR: {
      title: 'An unexpected error occurred',
      reason: 'Processing stopped due to an unexpected browser or runtime exception.',
      fix: 'Click Retry, or copy the technical details below for troubleshooting.',
    },
  },
};

export interface ErrorMappingContext {
  stage?: string;
  modelId?: string;
  fileName?: string;
  fileSizeBytes?: number;
  explicitCode?: ErrorCode;
  uiLanguage?: UiLanguage;
}

export function detectErrorCode(error: unknown, context?: ErrorMappingContext): ErrorCode {
  if (context?.explicitCode) return context.explicitCode;

  if (error instanceof GroqApiError) {
    if (error.status === 401 || error.status === 403) {
      return 'GROQ_MISSING_OR_INVALID_KEY';
    }
    if (error.status === 429) return 'GROQ_RATE_LIMITED';
    if (error.status === 413) return 'GROQ_FILE_TOO_LARGE';
    if (error.status >= 500) return 'GROQ_SERVER_ERROR';
    if (error.isZeroStatusNetworkOrCors || error.status === 0) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return 'GROQ_NETWORK_OFFLINE';
      }
      return 'GROQ_CORS_BLOCKED';
    }
    if (error.status === 400 && /invalid.*file|format|could not decode/i.test(error.responseBody)) {
      return 'AUDIO_DECODE_FAILED';
    }
  }

  if (error instanceof AudioProcessError) {
    if (error.kind === 'OUT_OF_MEMORY') return 'OUT_OF_MEMORY';
    if (error.kind === 'BROWSER_NOT_SUPPORTED') return 'BROWSER_NOT_SUPPORTED';
    return 'AUDIO_DECODE_FAILED';
  }

  const name = (error as { name?: string })?.name || '';
  const message = String((error as { message?: string })?.message || error || '');
  const combined = `${name} ${message}`.toLowerCase();

  if (
    name === 'QuotaExceededError' ||
    combined.includes('quotaexceeded') ||
    combined.includes('quota')
  ) {
    return 'QUOTA_EXCEEDED';
  }

  if (
    error instanceof RangeError ||
    combined.includes('out of memory') ||
    combined.includes('oom') ||
    combined.includes('cannot enlarge memory') ||
    combined.includes('allocation failed')
  ) {
    return 'OUT_OF_MEMORY';
  }

  if (
    context?.stage === 'decoding-audio' ||
    name === 'EncodingError' ||
    combined.includes('decodeaudiodata') ||
    combined.includes('unable to decode')
  ) {
    return 'AUDIO_DECODE_FAILED';
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'GROQ_NETWORK_OFFLINE';
  }

  return 'UNKNOWN_ERROR';
}

export function mapToArabicError(
  error: unknown,
  context: ErrorMappingContext = {}
): MappedAppError {
  const lang: UiLanguage = context.uiLanguage ?? 'ar';
  const code = detectErrorCode(error, context);
  const entry = ERROR_DICTIONARY[lang][code];

  const errObj = error as { name?: string; message?: string; stack?: string } | undefined;
  const rawSummary = redactSecrets(
    errObj ? `${errObj.name || 'Error'}: ${errObj.message || String(error)}` : String(error)
  );
  const safeStack = errObj?.stack ? redactSecrets(errObj.stack) : '';

  console.error('[Tafreegh Error]', {
    code,
    context,
    rawError: rawSummary,
  });

  const technicalLines = [
    `ErrorCode: ${code}`,
    `Stage: ${context.stage || 'unknown'}`,
    `Model: ${context.modelId || 'n/a'}`,
    `File: ${context.fileName || 'n/a'}${
      context.fileSizeBytes ? ` (${context.fileSizeBytes} bytes)` : ''
    }`,
    `Online: ${typeof navigator !== 'undefined' ? String(navigator.onLine) : 'unknown'}`,
    `Timestamp: ${new Date().toISOString()}`,
    `RawError: ${rawSummary}`,
  ];

  if (safeStack) {
    technicalLines.push(`Stack:\n${safeStack}`);
  }

  return {
    code,
    title: entry.title,
    reason: entry.reason,
    fix: entry.fix,
    technicalDetails: technicalLines.join('\n'),
    suggestOpenSettings: entry.suggestOpenSettings,
  };
}

export function checkBrowserCapabilities(): { supported: boolean; missing: string[] } {
  const missing: string[] = [];
  if (typeof window === 'undefined') return { supported: true, missing };

  const win = window as Window & typeof globalThis & { webkitAudioContext?: unknown };
  if (!win.AudioContext && !win.webkitAudioContext) {
    missing.push('AudioContext (Web Audio API)');
  }
  if (typeof XMLHttpRequest === 'undefined' && typeof fetch === 'undefined') {
    missing.push('Fetch / XMLHttpRequest');
  }

  return {
    supported: missing.length === 0,
    missing,
  };
}
