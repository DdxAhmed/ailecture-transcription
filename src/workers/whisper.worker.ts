/// <reference lib="webworker" />

import { pipeline, env } from '@huggingface/transformers';
import { isSilentChunk } from '../lib/audio';
import type {
  ExecutionBackend,
  LectureLanguage,
  WhisperModelId,
  WorkerRequestMessage,
  WorkerResponseMessage,
} from '../types';

declare const self: DedicatedWorkerGlobalScope;

// الاعتماد على النماذج السحابية المخزّنة في Cache API بالمتصفح دون محاولة طلب مسارات محلية وهمية
env.allowLocalModels = false;
env.useBrowserCache = true;

// على GitHub Pages (حيث لا تتوفر ترويسات COOP/COEP) نضبط خيط WASM واحداً لتفادي تحذيرات SharedArrayBuffer
if (!self.crossOriginIsolated && env.backends?.onnx?.wasm) {
  env.backends.onnx.wasm.numThreads = 1;
}

type AsrCallable = ((
  audio: Float32Array,
  options?: Record<string, unknown>
) => Promise<{ text?: string }>) & {
  dispose?: () => Promise<void>;
};

let activePipeline: AsrCallable | null = null;
let activeModelId: WhisperModelId | null = null;
let activeBackend: ExecutionBackend | null = null;

function post(message: WorkerResponseMessage): void {
  self.postMessage(message);
}

async function hasUsableWebGPU(): Promise<boolean> {
  try {
    const nav = self.navigator as Navigator & {
      gpu?: { requestAdapter: () => Promise<unknown | null> };
    };
    if (!nav?.gpu) return false;
    const adapter = await nav.gpu.requestAdapter();
    return Boolean(adapter);
  } catch {
    return false;
  }
}

function isFatalDownloadOrQuotaError(err: unknown): boolean {
  const msg = String((err as Error)?.message || err || '').toLowerCase();
  const name = String((err as Error)?.name || '').toLowerCase();
  if (self.navigator && self.navigator.onLine === false) return true;
  return (
    name.includes('quotaexceeded') ||
    msg.includes('quota') ||
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('network error') ||
    msg.includes('err_internet_disconnected')
  );
}

async function ensureModelPipeline(
  modelId: WhisperModelId,
  forceWasm = false
): Promise<{ transcriber: AsrCallable; backend: ExecutionBackend; hadNetworkDownload: boolean }> {
  if (
    activePipeline &&
    activeModelId === modelId &&
    activeBackend &&
    (!forceWasm || activeBackend === 'wasm')
  ) {
    return {
      transcriber: activePipeline,
      backend: activeBackend,
      hadNetworkDownload: false,
    };
  }

  if (activePipeline) {
    try {
      await activePipeline.dispose?.();
    } catch {
      // تجاهل أي خطأ أثناء تحرير جلسة ONNX السابقة
    }
    activePipeline = null;
    activeModelId = null;
    activeBackend = null;
  }

  const fileMap = new Map<string, { loaded: number; total: number }>();
  let downloadStartTime = 0;
  let lastSpeedSampleTime = 0;
  let lastSpeedSampleBytes = 0;
  let smoothedSpeed = 0;
  let lastEmitTime = 0;
  let hadNetworkDownload = false;
  let announcedLoadingIntoMemory = false;

  // إشعار مبدئي بتجهيز الموديل (في حال كان مخزّناً مسبقاً على الجهاز فسيبقى في حالة التجهيز مباشرة)
  post({ type: 'model-loading', modelId });

  const progressCallback = (info: {
    status?: string;
    file?: string;
    loaded?: number;
    total?: number;
    progress?: number;
  }) => {
    if (!info) return;

    if (info.status === 'download') {
      hadNetworkDownload = true;
      if (downloadStartTime === 0) {
        downloadStartTime = performance.now();
        lastSpeedSampleTime = downloadStartTime;
      }
      return;
    }

    if (info.status === 'progress' && info.file) {
      const loaded = Number(info.loaded) || 0;
      const total = Number(info.total) || 0;
      fileMap.set(info.file, { loaded, total });

      let sumLoaded = 0;
      let sumTotal = 0;
      for (const entry of fileMap.values()) {
        sumLoaded += entry.loaded;
        sumTotal += entry.total;
      }

      const now = performance.now();
      if (downloadStartTime === 0 && sumLoaded > 0) {
        downloadStartTime = now;
        lastSpeedSampleTime = now;
        lastSpeedSampleBytes = sumLoaded;
      }

      // إذا كان التحميل يجري من الشبكة، نحسب السرعة بالبايت/ثانية ونحدّث شريط التنزيل
      if (hadNetworkDownload || (sumTotal > 0 && sumLoaded < sumTotal)) {
        hadNetworkDownload = true;
        const dtSec = (now - lastSpeedSampleTime) / 1000;
        if (dtSec >= 0.25) {
          const instantSpeed = Math.max(0, (sumLoaded - lastSpeedSampleBytes) / dtSec);
          smoothedSpeed =
            smoothedSpeed > 0 ? smoothedSpeed * 0.65 + instantSpeed * 0.35 : instantSpeed;
          lastSpeedSampleTime = now;
          lastSpeedSampleBytes = sumLoaded;
        }

        const percent =
          sumTotal > 0
            ? Math.min(100, Math.round((sumLoaded / sumTotal) * 100))
            : Math.min(100, Math.round(Number(info.progress) || 0));

        if (now - lastEmitTime >= 90 || percent >= 100) {
          lastEmitTime = now;
          post({
            type: 'model-downloading',
            loadedBytes: sumLoaded,
            totalBytes: sumTotal,
            percent,
            speedBytesPerSec: smoothedSpeed,
          });
        }

        // فور اكتمال تنزيل الملفات يبدأ ONNX بتحميل الأوزان إلى الذاكرة (تستغرق بضع ثوانٍ على الهواتف)
        if (sumTotal > 0 && sumLoaded >= sumTotal && !announcedLoadingIntoMemory) {
          announcedLoadingIntoMemory = true;
          post({ type: 'model-loading', modelId });
        }
      }
    }
  };

  const webgpuSupported = !forceWasm && (await hasUsableWebGPU());

  if (webgpuSupported) {
    try {
      const encoderDtype = modelId.endsWith('whisper-small') ? 'fp16' : 'fp32';
      const gpuPipe = (await pipeline('automatic-speech-recognition', modelId, {
        device: 'webgpu',
        dtype: {
          encoder_model: encoderDtype,
          decoder_model_merged: 'q4',
        },
        progress_callback: progressCallback,
      })) as unknown as AsrCallable;

      activePipeline = gpuPipe;
      activeModelId = modelId;
      activeBackend = 'webgpu';
      post({ type: 'backend-info', backend: 'webgpu' });
      post({
        type: 'model-ready',
        modelId,
        backend: 'webgpu',
        hadNetworkDownload,
      });
      return { transcriber: gpuPipe, backend: 'webgpu', hadNetworkDownload };
    } catch (gpuErr) {
      if (isFatalDownloadOrQuotaError(gpuErr)) {
        throw gpuErr;
      }
      console.warn('[WhisperWorker] WebGPU initialization failed, falling back to WASM:', gpuErr);
      fileMap.clear();
      announcedLoadingIntoMemory = false;
      post({
        type: 'backend-info',
        backend: 'wasm',
        fellBackFromWebGpu: true,
        fallbackReason: String((gpuErr as Error)?.message || gpuErr),
      });
    }
  }

  const wasmPipe = (await pipeline('automatic-speech-recognition', modelId, {
    device: 'wasm',
    dtype: 'q8',
    progress_callback: progressCallback,
  })) as unknown as AsrCallable;

  activePipeline = wasmPipe;
  activeModelId = modelId;
  activeBackend = 'wasm';
  post({
    type: 'backend-info',
    backend: 'wasm',
    fellBackFromWebGpu: forceWasm ? true : undefined,
  });
  post({
    type: 'model-ready',
    modelId,
    backend: 'wasm',
    hadNetworkDownload,
  });

  return { transcriber: wasmPipe, backend: 'wasm', hadNetworkDownload };
}

async function handleTranscribeChunk(
  chunkId: number,
  samples: Float32Array,
  modelId: WhisperModelId,
  language: LectureLanguage
): Promise<void> {
  let transcriber: AsrCallable;
  let backend: ExecutionBackend;

  try {
    const loaded = await ensureModelPipeline(modelId, false);
    transcriber = loaded.transcriber;
    backend = loaded.backend;
  } catch (err) {
    const e = err as Error;
    post({
      type: 'worker-error',
      stage: 'load',
      rawName: e?.name || 'LoadError',
      rawMessage: e?.message || String(err),
      rawStack: e?.stack,
    });
    return;
  }

  if (isSilentChunk(samples)) {
    post({
      type: 'chunk-complete',
      chunkId,
      text: '',
      backend,
    });
    return;
  }

  const options: Record<string, unknown> = {
    task: 'transcribe',
    return_timestamps: false,
  };
  // In 'mixed' mode, omit `language` so Whisper performs multilingual detection/code-switching
  if (language === 'ar') {
    options.language = 'arabic';
  } else if (language === 'en') {
    options.language = 'english';
  }

  try {
    const output = await transcriber(samples, options);
    const text = typeof output?.text === 'string' ? output.text.trim() : '';
    post({
      type: 'chunk-complete',
      chunkId,
      text,
      backend,
    });
  } catch (inferErr) {
    // إذا فشل WebGPU أثناء معالجة المقطع الفعلي على بعض معالجات الهواتف، نتحوّل تلقائياً إلى WASM ونعيد المحاولة
    if (backend === 'webgpu') {
      console.warn('[WhisperWorker] WebGPU inference crashed, retrying chunk on WASM:', inferErr);
      try {
        const fallback = await ensureModelPipeline(modelId, true);
        const retryOutput = await fallback.transcriber(samples, options);
        const retryText = typeof retryOutput?.text === 'string' ? retryOutput.text.trim() : '';
        post({
          type: 'chunk-complete',
          chunkId,
          text: retryText,
          backend: fallback.backend,
        });
        return;
      } catch (wasmRetryErr) {
        const re = wasmRetryErr as Error;
        post({
          type: 'worker-error',
          stage: 'transcribe',
          rawName: re?.name || 'InferenceError',
          rawMessage: re?.message || String(wasmRetryErr),
          rawStack: re?.stack,
        });
        return;
      }
    }

    const e = inferErr as Error;
    post({
      type: 'worker-error',
      stage: 'transcribe',
      rawName: e?.name || 'InferenceError',
      rawMessage: e?.message || String(inferErr),
      rawStack: e?.stack,
    });
  }
}

self.addEventListener('message', async (event: MessageEvent<WorkerRequestMessage>) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;

  if (data.type === 'probe-backend') {
    const gpu = await hasUsableWebGPU();
    post({
      type: 'backend-info',
      backend: gpu ? 'webgpu' : 'wasm',
    });
    return;
  }

  if (data.type === 'prepare-model') {
    try {
      await ensureModelPipeline(data.modelId, Boolean(data.forceWasm));
    } catch (err) {
      const e = err as Error;
      post({
        type: 'worker-error',
        stage: 'load',
        rawName: e?.name || 'LoadError',
        rawMessage: e?.message || String(err),
        rawStack: e?.stack,
      });
    }
    return;
  }

  if (data.type === 'transcribe-chunk') {
    await handleTranscribeChunk(data.chunkId, data.samples, data.modelId, data.language);
  }
});
