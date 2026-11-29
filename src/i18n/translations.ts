import type { AppRoute, UiLanguage } from '../types';

export interface Translations {
  appName: string;
  appTagline: string;
  skipToContent: string;
  meta: {
    siteTitle: string;
    siteDescription: string;
    routeTitles: Record<AppRoute, string>;
  };
  nav: {
    home: string;
    transcribe: string;
    history: string;
    settings: string;
    about: string;
    openMenu: string;
    closeMenu: string;
    apiKeyReady: string;
    apiKeyMissing: string;
    switchLang: string;
    themeDark: string;
    themeLight: string;
    themeAuto: string;
    themeCycleLabel: string;
  };
  home: {
    badge: string;
    welcomeTitle: string;
    welcomeDesc: string;
    uploadCta: string;
    recordCta: string;
    stopRecording: string;
    recordingLive: string;
    recordingPermissionError: string;
    recentTitle: string;
    viewAllHistory: string;
    supportedFormatsTitle: string;
    supportedFormatsNote: string;
  };
  upload: {
    pageTitle: string;
    pageSubtitle: string;
    dropTitle: string;
    dropSubtitle: string;
    browseBtn: string;
    replaceBtn: string;
    removeBtn: string;
    validationUnsupported: string;
    validationEmpty: string;
    fileMetaSize: string;
    fileMetaFormat: string;
    fileMetaDuration: string;
    engineLabel: string;
    engineGroqTitle: string;
    engineGroqBadge: string;
    engineGroqDesc: string;
    engineXaiTitle: string;
    engineXaiBadge: string;
    engineXaiDesc: string;
    engineOfflineTitle: string;
    engineOfflineBadge: string;
    engineOfflineDesc: string;
    cloudModelLabel: string;
    groqKeyReadyTitle: string;
    groqKeyReadyDesc: string;
    groqKeyMissingTitle: string;
    groqKeyMissingDesc: string;
    xaiKeyReadyTitle: string;
    xaiKeyReadyDesc: string;
    xaiKeyMissingTitle: string;
    xaiKeyMissingDesc: string;
    manageKeyBtn: string;
    addKeyBtn: string;
    offlinePrivacyBanner: string;
    offlineModelLabel: string;
    offlineConfirmTitle: string;
    offlineConfirmBody: string;
    offlineConfirmDownloadBtn: string;
    offlineConfirmCancelBtn: string;
    audioLangLabel: string;
    audioLangIndependentNote: string;
    terminologyLabel: string;
    terminologyPlaceholder: string;
    terminologyHint: string;
    terminologyPresetNamePlaceholder: string;
    savePresetBtn: string;
    applyPresetLabel: string;
    deletePresetAria: string;
    audioEnhanceTitle: string;
    normalizeLabel: string;
    noiseReductionLabel: string;
    startBtn: string;
    disabledReasonNoFile: string;
    disabledReasonNoGroqKey: string;
    disabledReasonNoXaiKey: string;
    disabledReasonBusy: string;
    newSessionBtn: string;
    compareBtn: string;
    compareRunning: string;
    compareTitle: string;
    compareSubtitle: string;
    compareClose: string;
  };
  processing: {
    panelTitle: string;
    statusIdle: string;
    statusFileSelected: string;
    statusDecoding: string;
    statusDownloading: string;
    statusLoading: string;
    statusTranscribing: string;
    statusDone: string;
    statusCancelled: string;
    statusError: string;
    decodingTitle: string;
    decodingCloudNote: string;
    decodingOfflineNote: string;
    downloadingTitle: string;
    downloadingOnceNote: string;
    loadingTitle: string;
    loadingNote: string;
    transcribingCloudChunk: string;
    transcribingOfflineChunk: string;
    indeterminateNote: string;
    elapsed: string;
    remaining: string;
    calculating: string;
    speed: string;
    cancelBtn: string;
    resumeBtn: string;
    startOverBtn: string;
    cancelledTitle: string;
    cancelledDesc: string;
    stallNotice: string;
    keepOpenWarning: string;
    completedStepsTitle: string;
    chunkLabel: string;
    chunkPending: string;
    chunkUploading: string;
    chunkTranscribing: string;
    chunkRateLimited: string;
    chunkFailed: string;
    chunkDone: string;
    rateLimitBanner: string;
    retryNowBtn: string;
    backendGroq: string;
    backendXai: string;
    backendWebGpu: string;
    backendWasm: string;
    backendChecking: string;
    modelChip: string;
    backendChip: string;
    webgpuFallbackNotice: string;
    dismiss: string;
  };
  player: {
    play: string;
    pause: string;
    mute: string;
    unmute: string;
    speedLabel: string;
    volumeLabel: string;
    noAudioAttached: string;
    attachAudioBtn: string;
    seekToTimestamp: string;
  };
  editor: {
    titlePlaceholder: string;
    readMode: string;
    editMode: string;
    copyAll: string;
    downloadTxt: string;
    exportBtn: string;
    exportTxt: string;
    exportMd: string;
    exportDocx: string;
    exportPdf: string;
    exportSrt: string;
    exportVtt: string;
    searchPlaceholder: string;
    searchMatches: string;
    noMatches: string;
    fontSizeSmaller: string;
    fontSizeLarger: string;
    undo: string;
    redo: string;
    clearBtn: string;
    savedAuto: string;
    saving: string;
    unsaved: string;
    liveStreaming: string;
    wordsUnit: string;
    emptyPlaceholder: string;
    copiedToast: string;
    copyFallbackToast: string;
    exportedTxtToast: string;
    exportedMdToast: string;
    exportedDocxToast: string;
    exportedPdfToast: string;
    exportedSrtToast: string;
    exportedVttToast: string;
    clearedToast: string;
    bidiHint: string;
    toggleTimestamps: string;
    reviewCountBadge: string;
    filterReviewOnly: string;
    qualityNeedsReview: string;
    qualityLowConfidence: string;
    qualityPossibleSilence: string;
    qualityDisclaimer: string;
  };
  history: {
    pageTitle: string;
    pageSubtitle: string;
    searchPlaceholder: string;
    sortNewest: string;
    sortOldest: string;
    exportBackupBtn: string;
    importBackupBtn: string;
    backupExportedToast: string;
    backupImportedToast: string;
    backupImportError: string;
    emptyTitle: string;
    emptyDesc: string;
    emptyCta: string;
    noSearchResults: string;
    statusCompleted: string;
    statusCancelled: string;
    openAction: string;
    editAction: string;
    renameAction: string;
    renameSave: string;
    renameCancel: string;
    copyAction: string;
    exportAction: string;
    deleteAction: string;
    confirmDeleteTitle: string;
    confirmDeleteBody: string;
    confirmDeleteBtn: string;
    cancelDeleteBtn: string;
    deletedToast: string;
    renamedToast: string;
    loadError: string;
  };
  settings: {
    pageTitle: string;
    pageSubtitle: string;
    tabs: {
      keys: string;
      transcription: string;
      appearance: string;
      data: string;
    };
    storageScopeLabel: string;
    storageScopeLocal: string;
    storageScopeSession: string;
    storageScopeHint: string;
    securityHonestNote: string;
    groqSectionTitle: string;
    groqSectionDesc: string;
    xaiSectionTitle: string;
    xaiSectionDesc: string;
    apiKeyLabel: string;
    xaiKeyLabel: string;
    showKey: string;
    hideKey: string;
    saveKeyBtn: string;
    updateKeyBtn: string;
    deleteKeyBtn: string;
    testConnBtn: string;
    testingConn: string;
    testConnSuccess: string;
    testConnInvalid: string;
    testConnFailed: string;
    savedKeyLabel: string;
    keySavedToast: string;
    keyDeletedToast: string;
    keyEmptyError: string;
    groqStepsTitle: string;
    groqStep1Before: string;
    groqStep1After: string;
    groqStep2: string;
    groqStep3: string;
    xaiStepsNote: string;
    prefsSectionTitle: string;
    prefsSectionDesc: string;
    defaultEngineLabel: string;
    defaultGroqModelLabel: string;
    defaultAudioLangLabel: string;
    defaultOfflineModelLabel: string;
    timestampsPrefLabel: string;
    timestampsPrefDesc: string;
    normalizePrefLabel: string;
    normalizePrefDesc: string;
    noisePrefLabel: string;
    noisePrefDesc: string;
    appearanceSectionTitle: string;
    appearanceSectionDesc: string;
    themeLabel: string;
    themeDark: string;
    themeLight: string;
    themeAuto: string;
    uiLangLabel: string;
    uiLangAr: string;
    uiLangEn: string;
    fontSizeLabel: string;
    fontSizes: {
      sm: string;
      md: string;
      lg: string;
      xl: string;
    };
    dataSectionTitle: string;
    dataSectionDesc: string;
    clearAllHistoryBtn: string;
    confirmClearAllTitle: string;
    confirmClearAllBody: string;
    clearedAllToast: string;
  };
  about: {
    pageTitle: string;
    pageSubtitle: string;
    roleBadge: string;
    bioParagraph1: string;
    bioParagraph2: string;
    architectureTitle: string;
    architecturePoints: string[];
    connectTitle: string;
  };
  errors: {
    reasonLabel: string;
    fixLabel: string;
    retryBtn: string;
    openSettingsBtn: string;
    switchOfflineBtn: string;
    copyTechBtn: string;
    copiedTechBtn: string;
  };
  installHint: {
    textBefore: string;
    share: string;
    middle: string;
    addHome: string;
    dismiss: string;
  };
  welcomeModal: {
    greetingBadge: string;
    heading: string;
    developerCredit: string;
    personalMessage: string;
    followHeading: string;
    getStartedBtn: string;
    closeAria: string;
  };
  footer: {
    developedWithLove: string;
    aboutDeveloper: string;
    copyright: string;
  };
}

export const TRANSLATIONS: Record<UiLanguage, Translations> = {
  ar: {
    appName: 'تفريغ',
    appTagline: 'تفريغ المحاضرات الصوتية',
    skipToContent: 'تخطّي إلى المحتوى الرئيسي',
    meta: {
      siteTitle: 'تفريغ | تفريغ سريع للمحاضرات بالعربية والإنجليزية',
      siteDescription:
        'تطبيق ويب يعمل بالكامل من متصفحك لتفريغ المحاضرات الصوتية بالعربية والإنجليزية والمصطلحات المختلطة باستخدام مفتاحك الشخصي.',
      routeTitles: {
        home: 'الرئيسية — تفريغ',
        transcribe: 'تفريغ محاضرة — تفريغ',
        history: 'سجل التفريغات — تفريغ',
        settings: 'الإعدادات — تفريغ',
        about: 'عن المطوّر DdxAhmed — تفريغ',
      },
    },
    nav: {
      home: 'الرئيسية',
      transcribe: 'تفريغ محاضرة',
      history: 'السجل',
      settings: 'الإعدادات',
      about: 'عن المطوّر',
      openMenu: 'فتح القائمة الجانبية',
      closeMenu: 'إغلاق القائمة',
      apiKeyReady: 'مفتاح المزوّد جاهز',
      apiKeyMissing: 'أضف مفتاح API',
      switchLang: 'التبديل إلى الإنجليزية',
      themeDark: 'الوضع الداكن',
      themeLight: 'الوضع الفاتح',
      themeAuto: 'تلقائي (حسب النظام)',
      themeCycleLabel: 'تغيير سمة الألوان (الحالي: {mode})',
    },
    home: {
      badge: 'تفريغ سريع للمحاضرات بالعربية والإنجليزية',
      welcomeTitle: 'حوّل تسجيلات محاضراتك إلى نص واضح ومنظّم',
      welcomeDesc:
        'ارفع ملفاً صوتياً أو سجّل مباشرة من المتصفح للحصول على نص مقروء يحافظ على المصطلحات العلمية الإنجليزية وسط الشرح العربي، مع محرر ومشغّل صوتي متزامن.',
      uploadCta: 'رفع ملف صوتي',
      recordCta: 'بدء تسجيل صوتي',
      stopRecording: 'إيقاف التسجيل والمتابعة',
      recordingLive: 'جاري التسجيل الصوتي الآن...',
      recordingPermissionError:
        'تعذّر الوصول إلى الميكروفون. امنح المتصفح صلاحية الميكروفون أو ارفع ملفاً صوتياً جاهزاً.',
      recentTitle: 'أحدث جلسات التفريغ',
      viewAllHistory: 'عرض كل السجل',
      supportedFormatsTitle: 'الصيغ الصوتية المدعومة',
      supportedFormatsNote:
        'تُعالج الملفات محلياً في متصفحك بتردد 16 كيلوهرتز أحادي القناة مع موازنة مستوى الصوت دون تعديل ملفك الأصلي.',
    },
    upload: {
      pageTitle: 'تفريغ محاضرة',
      pageSubtitle: 'اختر ملف المحاضرة، وحدّد المزوّد ولغة التسجيل والمصطلحات العلمية، ثم ابدأ التفريغ.',
      dropTitle: 'اسحب الملف الصوتي وأفلته هنا، أو اضغط للاختيار',
      dropSubtitle: 'يدعم الصيغ القياسية:',
      browseBtn: 'اختيار ملف صوتي',
      replaceBtn: 'تغيير الملف',
      removeBtn: 'إزالة',
      validationUnsupported:
        'صيغة هذا الملف غير مدعومة. اختر ملفاً بصيغة MP3 أو WAV أو M4A أو AAC أو OGG أو FLAC.',
      validationEmpty: 'الملف المختار فارغ (0 بايت). اختر تسجيلاً صوتياً سليماً.',
      fileMetaSize: 'الحجم',
      fileMetaFormat: 'الصيغة',
      fileMetaDuration: 'المدة',
      engineLabel: 'مزوّد التفريغ',
      engineGroqTitle: 'Groq السحابي (الافتراضي)',
      engineGroqBadge: 'سريع واقتصادي',
      engineGroqDesc:
        'يتصل مباشرة بواجهة Groq عبر مفتاحك الشخصي لتفريغ المحاضرات الطويلة خلال ثوانٍ.',
      engineXaiTitle: 'xAI السحابي (اختياري)',
      engineXaiBadge: 'توقيت كلمات وثقة',
      engineXaiDesc:
        'يتصل مباشرة بواجهة xAI عبر مفتاحك الشخصي ويوفر درجات ثقة لكل مقطع ودعم المصطلحات.',
      engineOfflineTitle: 'على الجهاز بدون إنترنت',
      engineOfflineBadge: 'خصوصية محلية 100%',
      engineOfflineDesc:
        'يعالج الصوت داخل متصفحك دون إرساله لأي خادم — مثالي للخصوصية الكاملة، لكنه أبطأ ويتطلب تنزيل الموديل أول مرة.',
      cloudModelLabel: 'موديل المزوّد السحابي',
      groqKeyReadyTitle: 'مفتاح Groq جاهز في متصفحك',
      groqKeyReadyDesc: 'تُرسل مقاطع صوتية متداخلة (~4 دقائق) مع سياق المصطلحات لضمان عدم بتر الجمل.',
      groqKeyMissingTitle: 'مفتاح Groq غير مُضاف بعد',
      groqKeyMissingDesc: 'أضف مفتاحك المجاني من صفحة الإعدادات لتفعيل التفريغ السحابي عبر Groq.',
      xaiKeyReadyTitle: 'مفتاح xAI جاهز في متصفحك',
      xaiKeyReadyDesc: 'يتصل مباشرة بنقطة نهاية xAI الرسمية مع تمرير مصطلحات المحاضرة.',
      xaiKeyMissingTitle: 'مفتاح xAI غير مُضاف بعد',
      xaiKeyMissingDesc: 'أدخل مفتاح xAI الخاص بك في الإعدادات أو اختر مزوّد Groq.',
      manageKeyBtn: 'إدارة المفتاح',
      addKeyBtn: 'إضافة المفتاح',
      offlinePrivacyBanner:
        'ميزة الخصوصية الكاملة: في الوضع المحلي لا يغادر تسجيلك الصوتي جهازك مطلقاً. يوفّر whisper-small أفضل توازن للعربية على الجهاز، بينما tiny و base أسرع لكنهما أقل دقة.',
      offlineModelLabel: 'الموديل المحلي على الجهاز',
      offlineConfirmTitle: 'تأكيد تنزيل الموديل المحلي لأول مرة',
      offlineConfirmBody:
        'سيقوم المتصفح بتنزيل ملفات الموديل ({size}) لمرة واحدة وحفظها محلياً ليعمل لاحقاً بدون إنترنت. هل تود المتابعة؟',
      offlineConfirmDownloadBtn: 'نعم، ابدأ التنزيل والتفريغ',
      offlineConfirmCancelBtn: 'إلغاء',
      audioLangLabel: 'لغة التسجيل الصوتي',
      audioLangIndependentNote:
        'لغة التسجيل مستقلة تماماً عن لغة الواجهة.',
      terminologyLabel: 'مصطلحات المحاضرة (اختياري)',
      terminologyPlaceholder:
        'مثال: Machine Learning, Neural Networks, Supervised Learning, Pharmacokinetics',
      terminologyHint:
        'اكتب المصطلحات الإنجليزية أو العلمية مفصولة بفواصل لتوجيه الموديل لكتابتها بحروفها الصحيحة عبر جميع أجزاء التسجيل (ضمن سقف 224 رمزاً).',
      terminologyPresetNamePlaceholder: 'اسم القائمة (مثل: ذكاء اصطناعي)...',
      savePresetBtn: 'حفظ القائمة محلياً',
      applyPresetLabel: 'قوائم المصطلحات المحفوظة:',
      deletePresetAria: 'حذف قائمة المصطلحات',
      audioEnhanceTitle: 'تحسين الصوت قبل التفريغ',
      normalizeLabel: 'موازنة مستوى الصوت تلقائياً (-16 LUFS)',
      noiseReductionLabel: 'تقليل الضجيج المنخفض والهمهمة (مرشّح لطيف)',
      startBtn: 'ابدأ التفريغ',
      disabledReasonNoFile: 'ارفع ملفاً صوتياً أولاً لتفعيل زر البدء.',
      disabledReasonNoGroqKey: 'أضف مفتاح Groq API الخاص بك في الإعدادات أولاً، أو اختر الوضع المحلي.',
      disabledReasonNoXaiKey: 'أضف مفتاح xAI API الخاص بك في الإعدادات أولاً، أو اختر مزوّد Groq.',
      disabledReasonBusy: 'توجد عملية تفريغ قيد التنفيذ حالياً.',
      newSessionBtn: 'تفريغ ملف جديد',
      compareBtn: 'مقارنة المزوّدين (A/B)',
      compareRunning: 'جاري تشغيل المقارنة...',
      compareTitle: 'مقارنة نتائج المزوّدين (أول 60 ثانية)',
      compareSubtitle: 'قارن السرعة والنص الفعلي على نفس العينة الصوتية بين الموديلات المتاحة بمفاتيحك.',
      compareClose: 'إغلاق المقارنة',
    },
    processing: {
      panelTitle: 'حالة المعالجة',
      statusIdle: 'في الانتظار',
      statusFileSelected: 'جاهز للبدء',
      statusDecoding: 'معالجة الصوت',
      statusDownloading: 'تنزيل الموديل',
      statusLoading: 'تجهيز الموديل',
      statusTranscribing: 'جاري التفريغ',
      statusDone: 'مكتمل',
      statusCancelled: 'متوقف مؤقتاً',
      statusError: 'توقف بسبب خطأ',
      decodingTitle: 'جاري قراءة الملف الصوتي وتهيئته',
      decodingCloudNote: 'تحويل إلى 16 كيلوهرتز أحادي القناة وتحديد فواصل الكلام الطبيعية مع تداخل 1.5 ثانية.',
      decodingOfflineNote: 'تحويل إلى 16 كيلوهرتز أحادي القناة لتشغيله محلياً داخل العامل الخلفي.',
      downloadingTitle: 'جاري تنزيل الموديل المحلي',
      downloadingOnceNote: 'يُحفظ الموديل في ذاكرة متصفحك ليعمل بدون إنترنت في الجلسات القادمة.',
      loadingTitle: 'جاري تجهيز الموديل في ذاكرة الجهاز',
      loadingNote: 'قد يستغرق تحميل الأوزان بضع ثوانٍ على الهواتف.',
      transcribingCloudChunk: 'جاري معالجة الجزء {current} من {total}',
      transcribingOfflineChunk: 'جاري معالجة الجزء {current} من {total} على الجهاز',
      indeterminateNote: 'المعالجة جارية الآن — لا تتوفر نسبة مئوية دقيقة لهذه المرحلة.',
      elapsed: 'المنقضي',
      remaining: 'المتبقي التقديري',
      calculating: 'يُحسب بعد أول جزء...',
      speed: 'السرعة',
      cancelBtn: 'إيقاف مؤقت',
      resumeBtn: 'استئناف التفريغ',
      startOverBtn: 'البدء من جديد',
      cancelledTitle: 'تم إيقاف التفريغ مؤقتاً مع حفظ النص الناتج حتى الآن',
      cancelledDesc: 'يمكنك الاستئناف من الجزء التالي مباشرة أو البدء من جديد.',
      stallNotice: 'لا يزال العمل جارياً — هذا طبيعي مع التسجيلات الطويلة أثناء الرفع أو المعالجة.',
      keepOpenWarning: 'تنبيه: أبقِ الصفحة مفتوحة ولا تقفل شاشة الهاتف أثناء التفريغ.',
      completedStepsTitle: 'الخطوات المكتملة',
      chunkLabel: 'الجزء',
      chunkPending: 'في الانتظار',
      chunkUploading: 'جاري الرفع ({pct}%)',
      chunkTranscribing: 'جاري التفريغ...',
      chunkRateLimited: 'انتظار حد الطلبات...',
      chunkFailed: 'تعذّر — أعد المحاولة',
      chunkDone: 'مكتمل ✓',
      rateLimitBanner:
        'تم الوصول إلى حد الطلبات المؤقت (429) — سيُعاد إرسال الجزء {chunk} تلقائياً خلال {sec} ثانية.',
      retryNowBtn: 'إعادة المحاولة الآن',
      backendGroq: 'سحابة Groq',
      backendXai: 'سحابة xAI',
      backendWebGpu: 'WebGPU المحلي',
      backendWasm: 'WASM المحلي',
      backendChecking: 'جاري الفحص...',
      modelChip: 'الموديل',
      backendChip: 'المعالج',
      webgpuFallbackNotice:
        'تعذّر تشغيل WebGPU على هذا الجهاز، فتحوّل التطبيق تلقائياً إلى معالج WASM لضمان الاستقرار.',
      dismiss: 'حسناً',
    },
    player: {
      play: 'تشغيل',
      pause: 'إيقاف مؤقت',
      mute: 'كتم الصوت',
      unmute: 'إلغاء الكتم',
      speedLabel: 'سرعة التشغيل',
      volumeLabel: 'مستوى الصوت',
      noAudioAttached: 'الملف الصوتي غير محفوظ مع الجلسات السابقة — أرفق الملف الصوتي للاستماع المتزامن.',
      attachAudioBtn: 'إرفاق الملف الصوتي',
      seekToTimestamp: 'الانتقال إلى التوقيت {time}',
    },
    editor: {
      titlePlaceholder: 'عنوان المحاضرة...',
      readMode: 'وضع القراءة والمراجعة',
      editMode: 'وضع التحرير النصي',
      copyAll: 'نسخ الكل',
      downloadTxt: 'تنزيل TXT',
      exportBtn: 'تصدير',
      exportTxt: 'ملف نصي (.txt)',
      exportMd: 'ملف Markdown (.md)',
      exportDocx: 'مستند Word (.docx)',
      exportPdf: 'طباعة / حفظ PDF (.pdf)',
      exportSrt: 'ملف ترجمة (.srt)',
      exportVtt: 'ملف WebVTT (.vtt)',
      searchPlaceholder: 'ابحث داخل النص...',
      searchMatches: '{count} نتيجة',
      noMatches: 'لا نتائج',
      fontSizeSmaller: 'تصغير الخط',
      fontSizeLarger: 'تكبير الخط',
      undo: 'تراجع',
      redo: 'إعادة',
      clearBtn: 'مسح النص',
      savedAuto: 'محفوظ محلياً',
      saving: 'جاري الحفظ...',
      unsaved: 'غير محفوظ',
      liveStreaming: 'يتدفق النص مباشرةً...',
      wordsUnit: 'كلمة',
      emptyPlaceholder: 'سيظهر نص المحاضرة المنسّق هنا فور بدء التفريغ...',
      copiedToast: 'تم نسخ النص بالكامل إلى الحافظة.',
      copyFallbackToast: 'حدّد النص وانسخه يدوياً من المتصفح.',
      exportedTxtToast: 'تم تنزيل ملف TXT بصيغة UTF-8.',
      exportedMdToast: 'تم تنزيل ملف Markdown (.md).',
      exportedDocxToast: 'تم إنشاء وتنزيل مستند Word (.docx).',
      exportedPdfToast: 'تم تجهيز نافذة الطباعة لحفظ ملف PDF.',
      exportedSrtToast: 'تم تنزيل ملف التوقيت (.srt).',
      exportedVttToast: 'تم تنزيل ملف التوقيت (.vtt).',
      clearedToast: 'تم مسح نص المحاضرة.',
      bidiHint: 'عزل ثنائي الاتجاه للمصطلحات الإنجليزية داخل الجمل العربية',
      toggleTimestamps: 'التوقيت',
      reviewCountBadge: '{count} للمراجعة',
      filterReviewOnly: 'عرض المقاطع المشكوك فيها فقط',
      qualityNeedsReview: 'يُفضّل مراجعته',
      qualityLowConfidence: 'ثقة منخفضة — راجع بالاستماع',
      qualityPossibleSilence: 'احتمال صمت أو ضوضاء خلفية',
      qualityDisclaimer:
        'مؤشرات المراجعة تعكس درجة تردّد الموديل الصوتي؛ اضغط التوقيت للاستماع والتحقق قبل التعديل.',
    },
    history: {
      pageTitle: 'سجل التفريغات',
      pageSubtitle: 'تصفّح جلساتك المحفوظة محلياً، أعد تسميتها، صدّرها أو خذ نسخة احتياطية منها.',
      searchPlaceholder: 'ابحث بعنوان المحاضرة أو بمحتوى النص...',
      sortNewest: 'الأحدث أولاً',
      sortOldest: 'الأقدم أولاً',
      exportBackupBtn: 'تصدير نسخة احتياطية (JSON)',
      importBackupBtn: 'استيراد نسخة (JSON)',
      backupExportedToast: 'تم تنزيل النسخة الاحتياطية للسجل (بدون مفاتيح API).',
      backupImportedToast: 'تم استيراد ودمج {count} جلسة بنجاح.',
      backupImportError: 'ملف النسخة الاحتياطية غير صالح.',
      emptyTitle: 'لا توجد جلسات محفوظة في السجل بعد',
      emptyDesc: 'تُحفظ جميع المحاضرات التي تقوم بتفريغها محلياً في متصفحك للرجوع إليها لاحقاً.',
      emptyCta: 'ابدأ تفريغ محاضرة',
      noSearchResults: 'لا توجد جلسات تطابق بحثك.',
      statusCompleted: 'مكتمل',
      statusCancelled: 'جزئي',
      openAction: 'فتح',
      editAction: 'تحرير',
      renameAction: 'تسمية',
      renameSave: 'حفظ',
      renameCancel: 'إلغاء',
      copyAction: 'نسخ',
      exportAction: 'تصدير',
      deleteAction: 'حذف',
      confirmDeleteTitle: 'تأكيد حذف الجلسة',
      confirmDeleteBody: 'هل أنت متأكد من حذف «{title}» نهائياً من متصفحك؟',
      confirmDeleteBtn: 'نعم، احذف الجلسة',
      cancelDeleteBtn: 'إلغاء',
      deletedToast: 'تم حذف الجلسة.',
      renamedToast: 'تم تحديث عنوان المحاضرة.',
      loadError: 'تعذّر قراءة السجل من تخزين المتصفح.',
    },
    settings: {
      pageTitle: 'الإعدادات',
      pageSubtitle: 'أدِر مفاتيح المزوّدين (BYOK)، وتفضيلات التفريغ، والمظهر، وبياناتك المحلية.',
      tabs: {
        keys: 'مفاتيح API',
        transcription: 'التفريغ والصوت',
        appearance: 'المظهر واللغة',
        data: 'البيانات المحلية',
      },
      storageScopeLabel: 'طريقة حفظ المفاتيح في المتصفح',
      storageScopeLocal: 'دائم على هذا المتصفح (localStorage)',
      storageScopeSession: 'مؤقت حتى إغلاق التبويب فقط (sessionStorage)',
      storageScopeHint:
        'يُمسح sessionStorage تلقائياً فور إغلاق تبويب المتصفح، وهو أنسب للأجهزة المشتركة.',
      securityHonestNote:
        'شفافية الأمان والفوترة: يعمل التطبيق بالكامل من متصفحك دون خادم وسيط؛ تُرسل الطلبات مباشرةً من متصفحك إلى المزوّد المختار بمفتاحك الشخصي وتخضع لسياسة وحصة حسابك لديه. تجنّب إدخال مفتاحك على أجهزة غير موثوقة أو مع إضافات متصفح مجهولة.',
      groqSectionTitle: 'مفتاح Groq API (الافتراضي)',
      groqSectionDesc: 'يدعم موديلَي whisper-large-v3-turbo الاقتصادي و whisper-large-v3 عالي الدقة.',
      xaiSectionTitle: 'مفتاح xAI API (اختياري)',
      xaiSectionDesc: 'لتشغيل موديل grok-voice-transcribe-2.0 مباشرة عبر api.x.ai.',
      apiKeyLabel: 'مفتاح Groq API',
      xaiKeyLabel: 'مفتاح xAI API',
      showKey: 'إظهار',
      hideKey: 'إخفاء',
      saveKeyBtn: 'حفظ المفتاح',
      updateKeyBtn: 'تحديث المفتاح',
      deleteKeyBtn: 'حذف المفتاح',
      testConnBtn: 'اختبار الاتصال',
      testingConn: 'جاري الاختبار...',
      testConnSuccess: 'الاتصال ناجح والمفتاح صالح ✓',
      testConnInvalid: 'المفتاح مرفوض (401). تحقّق منه وأعد المحاولة.',
      testConnFailed: 'تعذّر الوصول إلى خادم المزوّد (انقطاع شبكة أو حجب CORS).',
      savedKeyLabel: 'المفتاح المحفوظ',
      keySavedToast: 'تم حفظ المفتاح محلياً.',
      keyDeletedToast: 'تم حذف المفتاح من المتصفح.',
      keyEmptyError: 'أدخل المفتاح أولاً قبل الحفظ.',
      groqStepsTitle: 'إنشاء مفتاح Groq مجاني',
      groqStep1Before: 'افتح لوحة Groq عبر',
      groqStep1After: 'وسجّل الدخول بحسابك.',
      groqStep2: 'اضغط Create API Key وانسخ المفتاح الذي يبدأ بـ gsk_.',
      groqStep3: 'الصقه أدناه واضغط «حفظ المفتاح» ثم «اختبار الاتصال».',
      xaiStepsNote: 'للحصول على مفتاح xAI افتح console.x.ai وأنشئ مفتاح API بصلاحية الوصول لنقطة نهاية الصوت.',
      prefsSectionTitle: 'تفضيلات التفريغ ومعالجة الصوت',
      prefsSectionDesc: 'اضبط الخيارات الافتراضية لجلسات التفريغ الجديدة.',
      defaultEngineLabel: 'المزوّد الافتراضي',
      defaultGroqModelLabel: 'موديل Groq الافتراضي',
      defaultAudioLangLabel: 'وضع لغة التسجيل الافتراضي',
      defaultOfflineModelLabel: 'الموديل المحلي الافتراضي (بدون إنترنت)',
      timestampsPrefLabel: 'تضمين الطوابع الزمنية ومؤشرات الجودة',
      timestampsPrefDesc: 'يطلب بيانات المقاطع التفصيلية لتمييز المقاطع المشكوك فيها والانتقال بالصوت.',
      normalizePrefLabel: 'موازنة مستوى الصوت تلقائياً (-16 LUFS)',
      normalizePrefDesc: 'يرفع الصوت المنخفض في قاعات المحاضرات بلطف دون تشويه.',
      noisePrefLabel: 'مرشّح تقليل الضوضاء المنخفضة (اختياري)',
      noisePrefDesc: 'يزيل طنين التكييف والاهتزازات تحت 85 هرتز دون المساس بوضوح الحروف.',
      appearanceSectionTitle: 'المظهر واللغة والخطوط',
      appearanceSectionDesc: 'خصّص سمة الألوان ولغة الواجهة وحجم خط المحرر.',
      themeLabel: 'سمة الألوان',
      themeDark: 'داكن (الافتراضي)',
      themeLight: 'فاتح',
      themeAuto: 'تلقائي حسب جهازك',
      uiLangLabel: 'لغة الواجهة',
      uiLangAr: 'العربية (RTL)',
      uiLangEn: 'English (LTR)',
      fontSizeLabel: 'حجم خط المحرر الافتراضي',
      fontSizes: {
        sm: 'صغير (16px)',
        md: 'مريح — الافتراضي (18px)',
        lg: 'كبير (20px)',
        xl: 'كبير جداً (23px)',
      },
      dataSectionTitle: 'إدارة البيانات المحلية والنسخ الاحتياطي',
      dataSectionDesc: 'جميع بياناتك محفوظة محلياً في متصفحك فقط دون أي سحابة خارجية.',
      clearAllHistoryBtn: 'مسح كل سجل التفريغات المحفوظ',
      confirmClearAllTitle: 'مسح السجل المحلي بالكامل؟',
      confirmClearAllBody:
        'سيؤدي هذا الإجراء إلى حذف جميع جلسات التفريغ المحفوظة في هذا المتصفح نهائياً. يُنصح بتصدير نسخة احتياطية JSON أولاً.',
      clearedAllToast: 'تم مسح السجل المحلي بالكامل.',
    },
    about: {
      pageTitle: 'عن المطوّر — DdxAhmed',
      pageSubtitle: 'قصّة بناء منصة «تفريغ» ومبادئ الخصوصية المعمارية التي تقوم عليها.',
      roleBadge: 'تطوير وهندسة الواجهة — DdxAhmed',
      bioParagraph1:
        'طوّر DdxAhmed تطبيق «تفريغ» لمساعدة الطلاب والباحثين على تحويل تسجيلات المحاضرات الطويلة إلى نصوص عربية وإنجليزية منسّقة وسهلة المراجعة دون عناء النسخ اليدوي.',
      bioParagraph2:
        'صُمّم التطبيق ليعمل بالكامل من جهة العميل (Client-Side Only) بنظام أحضِر مفتاحك الخاص (BYOK) أو الوضع المحلي على الجهاز، بحيث تبقى ملفاتك ومفاتيحك تحت سيطرتك المباشرة دون خوادم وسيطة أو حسابات إجبارية.',
      architectureTitle: 'المبادئ التقنية للتطبيق',
      architecturePoints: [
        'تطبيق ثابت يعمل 100% في المتصفح دون قواعد بيانات سحابية أو خوادم وسيطة.',
        'معالجة دقيقة للمحاضرات المختلطة بين العربية والمصطلحات العلمية الإنجليزية.',
        'مؤشرات مراجعة ذكية للمقاطع منخفضة الثقة مع مشغّل صوتي متزامن.',
        'تصدير مباشر إلى TXT و Word (DOCX) و PDF و Markdown و SRT و VTT.',
      ],
      connectTitle: 'تواصل وتابع DdxAhmed على المنصات الرسمية',
    },
    errors: {
      reasonLabel: 'السبب المحتمل',
      fixLabel: 'الحل المقترح',
      retryBtn: 'إعادة المحاولة',
      openSettingsBtn: 'فتح إعدادات المفاتيح',
      switchOfflineBtn: 'التحويل إلى الوضع بدون إنترنت',
      copyTechBtn: 'نسخ التفاصيل التقنية',
      copiedTechBtn: 'تم النسخ ✓',
    },
    installHint: {
      textBefore: 'لتثبيت التطبيق على آيفون: اضغط أيقونة',
      share: 'مشاركة',
      middle: 'في شريط Safari ثم اختر',
      addHome: 'إضافة إلى الشاشة الرئيسية',
      dismiss: 'إخفاء',
    },
    welcomeModal: {
      greetingBadge: 'مرحباً بك للمرة الأولى',
      heading: 'تم تطوير هذا التطبيق بواسطة DdxAhmed',
      developerCredit: 'مبادرة تقنية لتسهيل تفريغ المحاضرات الدراسية',
      personalMessage:
        'صُمّمت هذه الأداة لتجعل تحويل تسجيلات المحاضرات إلى نصوص عربية وإنجليزية واضحة أمراً سريعاً ومباشراً من متصفحك، مع الحفاظ على خصوصيتك ومصطلحاتك العلمية.',
      followHeading: 'تابعني على منصات التواصل',
      getStartedBtn: 'ابدأ الاستخدام',
      closeAria: 'إغلاق نافذة الترحيب',
    },
    footer: {
      developedWithLove: 'تم التطوير بواسطة DdxAhmed',
      aboutDeveloper: 'عن المطوّر',
      copyright: 'جميع الحقوق محفوظة',
    },
  },
  en: {
    appName: 'Tafreegh',
    appTagline: 'Lecture Transcription Workspace',
    skipToContent: 'Skip to main content',
    meta: {
      siteTitle: 'Tafreegh | Fast Lecture Transcription in Arabic and English',
      siteDescription:
        'Client-side BYOK web app for fast lecture transcription in Arabic, English, and mixed code-switching.',
      routeTitles: {
        home: 'Home — Tafreegh',
        transcribe: 'Transcribe Lecture — Tafreegh',
        history: 'Transcription History — Tafreegh',
        settings: 'Settings — Tafreegh',
        about: 'About DdxAhmed — Tafreegh',
      },
    },
    nav: {
      home: 'Home',
      transcribe: 'Transcribe',
      history: 'History',
      settings: 'Settings',
      about: 'About',
      openMenu: 'Open navigation menu',
      closeMenu: 'Close menu',
      apiKeyReady: 'API Key Active',
      apiKeyMissing: 'Add API Key',
      switchLang: 'Switch to Arabic',
      themeDark: 'Dark theme',
      themeLight: 'Light theme',
      themeAuto: 'Auto (System)',
      themeCycleLabel: 'Switch color theme (Current: {mode})',
    },
    home: {
      badge: 'Fast lecture transcription in Arabic and English',
      welcomeTitle: 'Turn lecture recordings into clean, structured transcripts',
      welcomeDesc:
        'Upload an audio file or record in your browser to get readable transcripts that preserve Arabic speech alongside English technical terminology, paired with a synchronized player and editor.',
      uploadCta: 'Upload Audio',
      recordCta: 'Start Recording',
      stopRecording: 'Stop & Use Recording',
      recordingLive: 'Recording audio live...',
      recordingPermissionError:
        'Could not access the microphone. Grant microphone permission or upload an existing audio file.',
      recentTitle: 'Recent Transcriptions',
      viewAllHistory: 'View all history',
      supportedFormatsTitle: 'Supported Audio Formats',
      supportedFormatsNote:
        'Decoded locally at 16 kHz mono with optional loudness conditioning without modifying your original file.',
    },
    upload: {
      pageTitle: 'Transcribe Lecture',
      pageSubtitle: 'Select an audio recording, choose your provider, spoken language mode, and custom terms.',
      dropTitle: 'Drag and drop your audio file here, or click to select',
      dropSubtitle: 'Supported standard formats:',
      browseBtn: 'Select Audio File',
      replaceBtn: 'Replace File',
      removeBtn: 'Remove',
      validationUnsupported:
        'Unsupported format. Please select an MP3, WAV, M4A, AAC, OGG, or FLAC audio file.',
      validationEmpty: 'The selected file is empty (0 bytes). Please choose a valid recording.',
      fileMetaSize: 'Size',
      fileMetaFormat: 'Format',
      fileMetaDuration: 'Duration',
      engineLabel: 'Transcription Provider',
      engineGroqTitle: 'Groq Cloud (Default)',
      engineGroqBadge: 'Fast & Economical',
      engineGroqDesc:
        'Direct browser requests to Groq using your own API key — fast turnaround on long lectures.',
      engineXaiTitle: 'xAI Cloud (Optional)',
      engineXaiBadge: 'Word Confidence',
      engineXaiDesc:
        'Direct browser requests to api.x.ai with word-level confidence scores and keyterm biasing.',
      engineOfflineTitle: 'Offline On-Device',
      engineOfflineBadge: '100% Local Privacy',
      engineOfflineDesc:
        'Runs locally inside your browser via WebGPU/WASM without uploading audio — private, slower, requires one-time model download.',
      cloudModelLabel: 'Cloud Model',
      groqKeyReadyTitle: 'Groq API key ready in browser',
      groqKeyReadyDesc: 'Uses speech-aligned ~4-minute chunks with 1.5s overlap and terminology prompt context.',
      groqKeyMissingTitle: 'Groq API key required',
      groqKeyMissingDesc: 'Add your personal Groq key in Settings to transcribe with Groq.',
      xaiKeyReadyTitle: 'xAI API key ready in browser',
      xaiKeyReadyDesc: 'Sends direct multipart requests to api.x.ai/v1/stt with your terminology hints.',
      xaiKeyMissingTitle: 'xAI API key required',
      xaiKeyMissingDesc: 'Add your xAI key in Settings or switch back to Groq.',
      manageKeyBtn: 'Manage Key',
      addKeyBtn: 'Add Key',
      offlinePrivacyBanner:
        'Privacy benefit: In Offline Mode your audio never leaves your device. Use whisper-small for usable Arabic results; tiny and base are faster but struggle with Arabic.',
      offlineModelLabel: 'On-Device Whisper Model',
      offlineConfirmTitle: 'Confirm One-Time Model Download',
      offlineConfirmBody:
        'Your browser will download the selected local model ({size}) once and cache it for future offline use. Continue?',
      offlineConfirmDownloadBtn: 'Download & Start',
      offlineConfirmCancelBtn: 'Cancel',
      audioLangLabel: 'Recording Language Mode',
      audioLangIndependentNote:
        'Recording language is independent of the UI language.',
      terminologyLabel: 'Lecture Terminology (Optional)',
      terminologyPlaceholder:
        'e.g. Machine Learning, Neural Networks, Supervised Learning, Database Management Systems',
      terminologyHint:
        'Enter comma-separated technical vocabulary to bias spelling across chunks (automatically capped within Whisper’s 224-token prompt limit).',
      terminologyPresetNamePlaceholder: 'Preset name (e.g. CS 101)...',
      savePresetBtn: 'Save Preset Locally',
      applyPresetLabel: 'Saved terminology sets:',
      deletePresetAria: 'Delete terminology preset',
      audioEnhanceTitle: 'Audio Conditioning',
      normalizeLabel: 'Loudness normalization (~-16 LUFS target)',
      noiseReductionLabel: 'Gentle low-rumble filter (optional)',
      startBtn: 'Start Transcription',
      disabledReasonNoFile: 'Upload an audio file first to enable Start Transcription.',
      disabledReasonNoGroqKey: 'Add your Groq API key in Settings first, or select Offline Mode.',
      disabledReasonNoXaiKey: 'Add your xAI API key in Settings first, or select Groq.',
      disabledReasonBusy: 'A transcription job is currently running.',
      newSessionBtn: 'Transcribe Another File',
      compareBtn: 'Compare Providers (A/B)',
      compareRunning: 'Running comparison...',
      compareTitle: 'Provider A/B Comparison (First 60s Sample)',
      compareSubtitle: 'Compare actual turnaround time, word count, and term preservation side by side.',
      compareClose: 'Close Comparison',
    },
    processing: {
      panelTitle: 'Processing Status',
      statusIdle: 'Waiting',
      statusFileSelected: 'Ready',
      statusDecoding: 'Processing Audio',
      statusDownloading: 'Downloading Model',
      statusLoading: 'Loading Model',
      statusTranscribing: 'Transcribing',
      statusDone: 'Completed',
      statusCancelled: 'Paused',
      statusError: 'Stopped on Error',
      decodingTitle: 'Decoding and conditioning audio',
      decodingCloudNote: 'Resampling to 16 kHz mono and locating natural speech boundaries with 1.5s overlap.',
      decodingOfflineNote: 'Resampling to 16 kHz mono Float32 for local worker execution.',
      downloadingTitle: 'Downloading on-device model',
      downloadingOnceNote: 'Cached locally in your browser so future sessions run offline.',
      loadingTitle: 'Loading model into device memory',
      loadingNote: 'Initializing weights can take several seconds on mobile devices.',
      transcribingCloudChunk: 'Processing chunk {current} of {total}',
      transcribingOfflineChunk: 'Processing chunk {current} of {total} on device',
      indeterminateNote: 'Working — exact percentage is unavailable during this step.',
      elapsed: 'Elapsed',
      remaining: 'Est. remaining',
      calculating: 'Calculating after first chunk...',
      speed: 'Speed',
      cancelBtn: 'Pause / Cancel',
      resumeBtn: 'Resume Transcription',
      startOverBtn: 'Start Over',
      cancelledTitle: 'Transcription paused — completed text preserved',
      cancelledDesc: 'Resume from the next remaining chunk or start over.',
      stallNotice: 'Still working — this is normal for long files while uploading or running inference.',
      keepOpenWarning: 'Keep this tab open and avoid locking your phone screen while transcribing.',
      completedStepsTitle: 'Completed Steps',
      chunkLabel: 'Chunk',
      chunkPending: 'Queued',
      chunkUploading: 'Uploading ({pct}%)',
      chunkTranscribing: 'Transcribing...',
      chunkRateLimited: 'Rate-limit wait...',
      chunkFailed: 'Failed — retry available',
      chunkDone: 'Done ✓',
      rateLimitBanner:
        'Rate limit reached (429) — automatically retrying chunk {chunk} in {sec}s.',
      retryNowBtn: 'Retry Now',
      backendGroq: 'Groq Cloud',
      backendXai: 'xAI Cloud',
      backendWebGpu: 'Local WebGPU',
      backendWasm: 'Local WASM',
      backendChecking: 'Detecting...',
      modelChip: 'Model',
      backendChip: 'Backend',
      webgpuFallbackNotice:
        'WebGPU was unavailable or failed on this device; fell back automatically to quantized WASM.',
      dismiss: 'Dismiss',
    },
    player: {
      play: 'Play',
      pause: 'Pause',
      mute: 'Mute',
      unmute: 'Unmute',
      speedLabel: 'Playback speed',
      volumeLabel: 'Volume',
      noAudioAttached: 'Original audio is not stored for past sessions — re-attach the file to listen along.',
      attachAudioBtn: 'Attach Audio',
      seekToTimestamp: 'Jump to {time}',
    },
    editor: {
      titlePlaceholder: 'Lecture title...',
      readMode: 'Read & Review',
      editMode: 'Edit Text',
      copyAll: 'Copy All',
      downloadTxt: 'Download TXT',
      exportBtn: 'Export',
      exportTxt: 'Plain Text (.txt)',
      exportMd: 'Markdown (.md)',
      exportDocx: 'Word Document (.docx)',
      exportPdf: 'Print / Save PDF (.pdf)',
      exportSrt: 'SubRip Subtitles (.srt)',
      exportVtt: 'WebVTT Subtitles (.vtt)',
      searchPlaceholder: 'Search transcript...',
      searchMatches: '{count} matches',
      noMatches: 'No matches',
      fontSizeSmaller: 'Decrease font size',
      fontSizeLarger: 'Increase font size',
      undo: 'Undo',
      redo: 'Redo',
      clearBtn: 'Clear',
      savedAuto: 'Saved locally',
      saving: 'Saving...',
      unsaved: 'Unsaved',
      liveStreaming: 'Streaming live...',
      wordsUnit: 'words',
      emptyPlaceholder: 'Your formatted lecture transcript will appear here...',
      copiedToast: 'Full transcript copied to clipboard.',
      copyFallbackToast: 'Select the text and copy manually.',
      exportedTxtToast: 'Downloaded UTF-8 .txt transcript.',
      exportedMdToast: 'Downloaded Markdown (.md) file.',
      exportedDocxToast: 'Downloaded Word (.docx) document.',
      exportedPdfToast: 'Prepared PDF print sheet.',
      exportedSrtToast: 'Downloaded .srt subtitle file.',
      exportedVttToast: 'Downloaded .vtt subtitle file.',
      clearedToast: 'Transcript cleared.',
      bidiHint: 'Bidirectional Arabic + English script isolation active',
      toggleTimestamps: 'Timestamps',
      reviewCountBadge: '{count} need review',
      filterReviewOnly: 'Questionable segments only',
      qualityNeedsReview: 'Needs review',
      qualityLowConfidence: 'Low confidence — click to verify',
      qualityPossibleSilence: 'Possible silence or background noise',
      qualityDisclaimer:
        'Quality flags reflect model uncertainty heuristics; click a timestamp to listen and verify.',
    },
    history: {
      pageTitle: 'Transcription History',
      pageSubtitle: 'Browse, rename, search, export, or back up your locally saved sessions.',
      searchPlaceholder: 'Search by lecture title or transcript text...',
      sortNewest: 'Newest first',
      sortOldest: 'Oldest first',
      exportBackupBtn: 'Export JSON Backup',
      importBackupBtn: 'Import JSON Backup',
      backupExportedToast: 'Exported history JSON backup (API keys excluded).',
      backupImportedToast: 'Imported and merged {count} sessions.',
      backupImportError: 'Invalid JSON backup file.',
      emptyTitle: 'No saved transcriptions yet',
      emptyDesc: 'Completed lecture transcriptions are saved locally in your browser.',
      emptyCta: 'Start a Transcription',
      noSearchResults: 'No sessions match your search query.',
      statusCompleted: 'Completed',
      statusCancelled: 'Partial',
      openAction: 'Open',
      editAction: 'Edit',
      renameAction: 'Rename',
      renameSave: 'Save',
      renameCancel: 'Cancel',
      copyAction: 'Copy',
      exportAction: 'Export',
      deleteAction: 'Delete',
      confirmDeleteTitle: 'Delete Transcription',
      confirmDeleteBody: 'Permanently delete "{title}" from local browser storage?',
      confirmDeleteBtn: 'Delete Session',
      cancelDeleteBtn: 'Cancel',
      deletedToast: 'Session deleted.',
      renamedToast: 'Session title updated.',
      loadError: 'Could not read saved history from browser storage.',
    },
    settings: {
      pageTitle: 'Settings',
      pageSubtitle: 'Manage BYOK API keys, transcription defaults, theme, language, and local backups.',
      tabs: {
        keys: 'API Keys',
        transcription: 'Transcription',
        appearance: 'Appearance & Language',
        data: 'Local Data',
      },
      storageScopeLabel: 'Browser Key Storage Duration',
      storageScopeLocal: 'Persistent on this browser (localStorage)',
      storageScopeSession: 'Current tab session only (sessionStorage)',
      storageScopeHint:
        'sessionStorage clears keys automatically when you close the browser tab — recommended on shared computers.',
      securityHonestNote:
        'Security & Billing Notice: Tafreegh runs 100% client-side with zero backend servers. Requests go directly from your browser to the chosen provider using your personal key and provider quota. Neither localStorage nor sessionStorage can hide an active key from browser DevTools or malicious extensions on untrusted machines.',
      groqSectionTitle: 'Groq API Key (Default Provider)',
      groqSectionDesc: 'Supports economical whisper-large-v3-turbo and high-accuracy whisper-large-v3.',
      xaiSectionTitle: 'xAI API Key (Optional Provider)',
      xaiSectionDesc: 'Enables direct browser transcription with grok-voice-transcribe-2.0 via api.x.ai.',
      apiKeyLabel: 'Groq API Key',
      xaiKeyLabel: 'xAI API Key',
      showKey: 'Show',
      hideKey: 'Hide',
      saveKeyBtn: 'Save Key',
      updateKeyBtn: 'Update Key',
      deleteKeyBtn: 'Delete Key',
      testConnBtn: 'Test Connection',
      testingConn: 'Testing...',
      testConnSuccess: 'Connection verified — API key is valid ✓',
      testConnInvalid: 'API key rejected (401). Please double-check your key.',
      testConnFailed: 'Could not reach provider endpoint (offline or blocked by CORS/extension).',
      savedKeyLabel: 'Stored key',
      keySavedToast: 'API key saved locally.',
      keyDeletedToast: 'API key removed from browser.',
      keyEmptyError: 'Enter an API key before saving.',
      groqStepsTitle: 'Create a free Groq API key',
      groqStep1Before: 'Open the Groq console at',
      groqStep1After: 'and sign in.',
      groqStep2: 'Click Create API Key and copy the key starting with gsk_.',
      groqStep3: 'Paste it below, click Save Key, and run Test Connection.',
      xaiStepsNote: 'Create an xAI API key at console.x.ai with Speech-to-Text access enabled.',
      prefsSectionTitle: 'Transcription & Audio Defaults',
      prefsSectionDesc: 'Configure default engine, language mode, timestamps, and audio conditioning.',
      defaultEngineLabel: 'Default Provider',
      defaultGroqModelLabel: 'Default Groq Model',
      defaultAudioLangLabel: 'Default Recording Language Mode',
      defaultOfflineModelLabel: 'Default Offline Model',
      timestampsPrefLabel: 'Include timestamps & quality indicators',
      timestampsPrefDesc: 'Requests segment diagnostics to flag uncertain phrases and enable click-to-seek.',
      normalizePrefLabel: 'Loudness normalization (~-16 LUFS target)',
      normalizePrefDesc: 'Gently boosts quiet lecture-hall recordings without clipping.',
      noisePrefLabel: 'Gentle low-frequency rumble filter (optional)',
      noisePrefDesc: 'Attenuates sub-85 Hz hum and mic handling noise while preserving speech clarity.',
      appearanceSectionTitle: 'Appearance, Language & Typography',
      appearanceSectionDesc: 'Customize theme mode, interface direction, and default transcript font size.',
      themeLabel: 'Theme Mode',
      themeDark: 'Dark (Default)',
      themeLight: 'Light',
      themeAuto: 'Auto (System preference)',
      uiLangLabel: 'Interface Language',
      uiLangAr: 'العربية (RTL)',
      uiLangEn: 'English (LTR)',
      fontSizeLabel: 'Default Editor Font Size',
      fontSizes: {
        sm: 'Small (16px)',
        md: 'Comfortable — Default (18px)',
        lg: 'Large (20px)',
        xl: 'Extra Large (23px)',
      },
      dataSectionTitle: 'Local Storage Backup & Reset',
      dataSectionDesc: 'All transcripts and dictionaries live strictly inside your browser.',
      clearAllHistoryBtn: 'Delete All Saved History',
      confirmClearAllTitle: 'Delete all local history?',
      confirmClearAllBody:
        'This permanently deletes all saved transcripts in this browser. Export a JSON backup first if you want to keep a copy.',
      clearedAllToast: 'Cleared all saved history.',
    },
    about: {
      pageTitle: 'About the Developer — DdxAhmed',
      pageSubtitle: 'Why Tafreegh was built and the client-side privacy principles behind it.',
      roleBadge: 'Creator & Software Engineer — DdxAhmed',
      bioParagraph1:
        'Tafreegh was created by DdxAhmed to help students and researchers turn long lecture recordings into clean, readable Arabic and English transcripts without tedious manual typing.',
      bioParagraph2:
        'The platform is engineered strictly as a 100% client-side, Bring-Your-Own-Key (BYOK) and offline-capable web app — meaning no developer backend ever sees your audio files, transcripts, or API keys.',
      architectureTitle: 'Core Engineering Principles',
      architecturePoints: [
        '100% static client-side architecture with zero backend servers, accounts, or cloud databases.',
        'Accurate mixed Arabic + English code-switching with custom lecture terminology biasing.',
        'Segment confidence indicators synchronized with an interactive waveform audio player.',
        'Reliable client-side exports to TXT, DOCX, PDF, Markdown, SRT, and WebVTT.',
      ],
      connectTitle: 'Follow & Connect with DdxAhmed',
    },
    errors: {
      reasonLabel: 'Likely cause',
      fixLabel: 'Suggested action',
      retryBtn: 'Retry',
      openSettingsBtn: 'Open API Key Settings',
      switchOfflineBtn: 'Switch to Offline Mode',
      copyTechBtn: 'Copy Technical Details',
      copiedTechBtn: 'Copied ✓',
    },
    installHint: {
      textBefore: 'Install on iPhone: tap',
      share: 'Share',
      middle: 'in Safari then choose',
      addHome: 'Add to Home Screen',
      dismiss: 'Dismiss',
    },
    welcomeModal: {
      greetingBadge: 'Welcome',
      heading: 'Developed by DdxAhmed',
      developerCredit: 'Built to make lecture transcription simpler',
      personalMessage:
        'This workspace was designed to turn lecture recordings into clean, readable Arabic and English transcripts directly in your browser — keeping your technical terminology intact and your data under your control.',
      followHeading: 'Follow me on social media',
      getStartedBtn: 'Get Started',
      closeAria: 'Close welcome dialog',
    },
    footer: {
      developedWithLove: 'Developed by DdxAhmed',
      aboutDeveloper: 'About the Developer',
      copyright: 'All rights reserved',
    },
  },
};

export function interpolate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    key in vars ? String(vars[key]) : `{${key}}`
  );
}
