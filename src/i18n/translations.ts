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
    inspectionTitle: string;
    inspectionInspecting: string;
    inspectionSampleRate: string;
    inspectionChannels: string;
    inspectionMono: string;
    inspectionStereo: string;
    inspectionLoudness: string;
    inspectionPeak: string;
    inspectionSilence: string;
    inspectionTierLimit: string;
    inspectionQuietBadge: string;
    inspectionClipBadge: string;
    inspectionPhaseBadge: string;
    inspectionSilenceBadge: string;
    inspectionCleanBadge: string;
    audioModeLabel: string;
    audioModeOriginalTitle: string;
    audioModeOriginalDesc: string;
    audioModeOptimizedTitle: string;
    audioModeOptimizedDesc: string;
    audioModeHonestNote: string;
    retryOriginalBtn: string;
    groqKeyReadyTitle: string;
    groqKeyReadyDesc: string;
    groqKeyMissingTitle: string;
    groqKeyMissingDesc: string;
    manageKeyBtn: string;
    addKeyBtn: string;
    audioLangLabel: string;
    audioLangIndependentNote: string;
    groqModelLabel: string;
    startBtn: string;
    disabledReasonNoFile: string;
    disabledReasonInspecting: string;
    disabledReasonNoGroqKey: string;
    disabledReasonBusy: string;
    newSessionBtn: string;
    compareBtn: string;
    compareRunning: string;
    compareTitle: string;
    compareSubtitle: string;
    compareIncludeAudioModes: string;
    compareRefLabel: string;
    compareRefPlaceholder: string;
    compareRunWithRefBtn: string;
    compareClose: string;
  };
  processing: {
    panelTitle: string;
    statusIdle: string;
    statusInspecting: string;
    statusFileSelected: string;
    statusPreprocessing: string;
    statusTranscribing: string;
    statusProcessingTranscript: string;
    statusDone: string;
    statusCancelled: string;
    statusError: string;
    inspectingTitle: string;
    inspectingNote: string;
    preprocessingTitle: string;
    preprocessingNote: string;
    processingTranscriptTitle: string;
    transcribingChunk: string;
    indeterminateNote: string;
    elapsed: string;
    remaining: string;
    calculating: string;
    apiRequestsLabel: string;
    billedDurationLabel: string;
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
    modelChip: string;
    providerChip: string;
    providerGroq: string;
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
    clickSegmentHint: string;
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
    groqTierLabel: string;
    groqTierFree: string;
    groqTierDeveloper: string;
    groqTierHint: string;
    securityHonestNote: string;
    groqSectionTitle: string;
    groqSectionDesc: string;
    apiKeyLabel: string;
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
    prefsSectionTitle: string;
    prefsSectionDesc: string;
    defaultGroqModelLabel: string;
    defaultAudioLangLabel: string;
    defaultAudioModeLabel: string;
    timestampsPrefLabel: string;
    timestampsPrefDesc: string;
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
    retryOriginalBtn: string;
    openSettingsBtn: string;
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
    appTagline: 'تفريغ المحاضرات الصوتية عبر Groq',
    skipToContent: 'تخطّي إلى المحتوى الرئيسي',
    meta: {
      siteTitle: 'تفريغ | تفريغ المحاضرات بالعربية والإنجليزية عبر Groq',
      siteDescription:
        'تطبيق ويب يعمل بالكامل من متصفحك لتفريغ المحاضرات الصوتية بالعربية والإنجليزية مع فحص وتحسين الصوت محلياً قبل الرفع إلى Groq.',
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
      apiKeyReady: 'مفتاح Groq جاهز',
      apiKeyMissing: 'أضف مفتاح Groq',
      switchLang: 'التبديل إلى الإنجليزية',
      themeDark: 'الوضع الداكن',
      themeLight: 'الوضع الفاتح',
      themeAuto: 'تلقائي (حسب النظام)',
      themeCycleLabel: 'تغيير سمة الألوان (الحالي: {mode})',
    },
    home: {
      badge: 'اكتشاف تلقائي للغة ومعالجة صوتية ذكية قبل الرفع',
      welcomeTitle: 'حوّل تسجيلات محاضراتك إلى نص دقيق بالعربية والإنجليزية',
      welcomeDesc:
        'ارفع ملفاً صوتياً أو سجّل من المتصفح ليتم فحص جودة الصوت تلقائياً، والتعرّف على العربية والإنجليزية دون ترجمة، مع مشغّل صوتي متزامن ومحرر مقاطع.',
      uploadCta: 'رفع ملف صوتي',
      recordCta: 'بدء تسجيل صوتي',
      stopRecording: 'إيقاف التسجيل والمتابعة',
      recordingLive: 'جاري التسجيل الصوتي الآن...',
      recordingPermissionError:
        'تعذّر الوصول إلى الميكروفون. امنح المتصفح صلاحية الميكروفون أو ارفع ملفاً صوتياً جاهزاً.',
      recentTitle: 'أحدث جلسات التفريغ',
      viewAllHistory: 'عرض كل السجل',
      supportedFormatsTitle: 'الصيغ الصوتية المدعومة عبر Groq',
      supportedFormatsNote:
        'يحافظ التطبيق على ملفك الأصلي كاملاً، ويدعم ضغط FLAC بدون فقدان عند تحسين الصوت لتقليل حجم الرفع وعدد الطلبات.',
    },
    upload: {
      pageTitle: 'تفريغ محاضرة',
      pageSubtitle: 'ارفع ملف المحاضرة، وراجع فحص جودة الصوت، ثم ابدأ التفريغ بالوضع الأنسب.',
      dropTitle: 'اسحب الملف الصوتي وأفلته هنا، أو اضغط للاختيار',
      dropSubtitle: 'الصيغ المدعومة:',
      browseBtn: 'اختيار ملف صوتي',
      replaceBtn: 'تغيير الملف',
      removeBtn: 'إزالة',
      validationUnsupported:
        'صيغة هذا الملف غير مدعومة. اختر ملفاً بصيغة MP3 أو WAV أو M4A أو AAC أو OGG أو FLAC.',
      validationEmpty: 'الملف المختار فارغ (0 بايت). اختر تسجيلاً صوتياً سليماً.',
      fileMetaSize: 'الحجم',
      fileMetaFormat: 'الصيغة',
      fileMetaDuration: 'المدة',
      inspectionTitle: 'نتائج فحص الملف الصوتي قبل التفريغ',
      inspectionInspecting: 'جاري فحص التردد والقنوات ومستوى الصوت وفترات الصمت...',
      inspectionSampleRate: 'التردد',
      inspectionChannels: 'القنوات',
      inspectionMono: 'أحادي (Mono)',
      inspectionStereo: 'ثنائي (Stereo)',
      inspectionLoudness: 'متوسط الكلام (RMS)',
      inspectionPeak: 'القمة (Peak)',
      inspectionSilence: 'صمت طويل',
      inspectionTierLimit: 'حد الرفع للطلب الواحد',
      inspectionQuietBadge: 'صوت منخفض — يُنصح بالصوت المحسّن لرفعه بأمان',
      inspectionClipBadge: 'تشبّع صوتي (Clipping) في التسجيل الأصلي',
      inspectionPhaseBadge: 'تعاكس طور في قناتَي Stereo — يُصلحه الوضع المحسّن',
      inspectionSilenceBadge: 'فترات صمت طويلة قد تسبب هلوسة في Large V3',
      inspectionCleanBadge: 'مستوى الصوت سليم ومناسب للرفع المباشر',
      audioModeLabel: 'إعداد الصوت قبل الرفع إلى Groq',
      audioModeOriginalTitle: 'الصوت الأصلي (بدون معالجة)',
      audioModeOriginalDesc:
        'يرسل ملفك الأصلي مباشرةً بطلب واحد متى ما كان ضمن حد الحجم المسموح به.',
      audioModeOptimizedTitle: 'الصوت المحسّن (FLAC غير فاقد)',
      audioModeOptimizedDesc:
        'يطبّق فقط ما يحتاجه التسجيل: دمج القنوات بأمان، موازنة الصوت المنخفض، تقليص الصمت الطويل مع حفظ التوقيت الأصلي، وضغط FLAC.',
      audioModeHonestNote:
        'يبقى تسجيلك الأصلي محفوظاً طوال الجلسة؛ إذا لم يناسبك الصوت المحسّن يمكنك دائماً إعادة المحاولة بالصوت الأصلي.',
      retryOriginalBtn: 'إعادة التفريغ بالصوت الأصلي',
      groqKeyReadyTitle: 'مفتاح Groq API جاهز في متصفحك',
      groqKeyReadyDesc: 'يتصل متصفحك مباشرةً بواجهة Groq Whisper (الحد الأدنى للفوترة لدى Groq هو 10 ثوانٍ لكل طلب).',
      groqKeyMissingTitle: 'مفتاح Groq API غير مُضاف بعد',
      groqKeyMissingDesc: 'أضف مفتاحك من صفحة الإعدادات لتفعيل التفريغ.',
      manageKeyBtn: 'إدارة المفتاح',
      addKeyBtn: 'إضافة مفتاح Groq',
      audioLangLabel: 'لغة التسجيل',
      audioLangIndependentNote: 'لغة التسجيل مستقلة تماماً عن لغة الواجهة.',
      groqModelLabel: 'موديل Groq Whisper',
      startBtn: 'ابدأ التفريغ',
      disabledReasonNoFile: 'ارفع ملفاً صوتياً أولاً لتفعيل زر البدء.',
      disabledReasonInspecting: 'انتظر لحظة ريثما يكتمل فحص الملف الصوتي...',
      disabledReasonNoGroqKey: 'أضف مفتاح Groq API الخاص بك في الإعدادات أولاً لتفعيل التفريغ.',
      disabledReasonBusy: 'توجد عملية تفريغ قيد التنفيذ حالياً.',
      newSessionBtn: 'تفريغ ملف جديد',
      compareBtn: 'مقارنة الموديلين (Turbo / Large V3)',
      compareRunning: 'جاري تشغيل المقارنة...',
      compareTitle: 'مقارنة موضوعية على نفس التسجيل (حتى أول 90 ثانية)',
      compareSubtitle:
        'قارن دقة وسرعة وحجم الطلب بين Whisper Large V3 Turbo و Whisper Large V3.',
      compareIncludeAudioModes: 'شمل مقارنة «الصوت الأصلي» مقابل «الصوت المحسّن (FLAC)»',
      compareRefLabel: 'نص مرجعي مصحّح لحساب WER و CER (اختياري):',
      compareRefPlaceholder: 'الصق النص الصحيح لهذه العينة لقياس دقة العربية والإنجليزية والكلمات المفقودة/المكررة...',
      compareRunWithRefBtn: 'تشغيل المقارنة وحساب المقاييس',
      compareClose: 'إغلاق المقارنة',
    },
    processing: {
      panelTitle: 'حالة المعالجة والتفريغ',
      statusIdle: 'في الانتظار',
      statusInspecting: 'فحص الصوت',
      statusFileSelected: 'جاهز للبدء',
      statusPreprocessing: 'تهيئة الصوت',
      statusTranscribing: 'رفع وتفريغ',
      statusProcessingTranscript: 'معالجة النص',
      statusDone: 'مكتمل',
      statusCancelled: 'متوقف مؤقتاً',
      statusError: 'توقف بسبب خطأ',
      inspectingTitle: 'جاري فحص خصائص الملف الصوتي...',
      inspectingNote: 'قياس التردد، القنوات، مستوى الكلام، وفترات الصمت دون تعديل ملفك الأصلي.',
      preprocessingTitle: 'جاري تجهيز الصوت وضغطه بصيغة FLAC بدون فقدان...',
      preprocessingNote: 'تُحفظ خريطة التوقيت الزمني بدقة ليبقى النص متزامناً مع التسجيل الأصلي.',
      processingTranscriptTitle: 'جاري دمج المقاطع ومطابقة الطوابع الزمنية...',
      transcribingChunk: 'جاري معالجة الطلب {current} من {total}',
      indeterminateNote: 'جاري التفريغ لدى Groq Whisper...',
      elapsed: 'المنقضي',
      remaining: 'المتبقي التقديري',
      calculating: 'يُحسب بعد أول طلب...',
      apiRequestsLabel: 'طلبات API',
      billedDurationLabel: 'المدة المحتسبة',
      cancelBtn: 'إيقاف مؤقت',
      resumeBtn: 'استئناف التفريغ',
      startOverBtn: 'البدء من جديد',
      cancelledTitle: 'تم إيقاف التفريغ مؤقتاً مع حفظ المقاطع المكتملة',
      cancelledDesc: 'يمكنك الاستئناف من الطلب التالي دون إعادة إرسال الأجزاء المكتملة.',
      stallNotice: 'لا يزال الرفع أو التفريغ جارياً لدى Groq — هذا طبيعي مع الملفات الكبيرة.',
      keepOpenWarning: 'تنبيه: أبقِ الصفحة مفتوحة ولا تقفل شاشة الهاتف حتى يكتمل التفريغ.',
      completedStepsTitle: 'المراحل المكتملة',
      chunkLabel: 'الطلب',
      chunkPending: 'في الانتظار',
      chunkUploading: 'جاري الرفع ({pct}%)',
      chunkTranscribing: 'جاري التفريغ...',
      chunkRateLimited: 'انتظار حد الطلبات...',
      chunkFailed: 'تعذّر — أعد المحاولة',
      chunkDone: 'مكتمل ✓',
      rateLimitBanner:
        'تم الوصول إلى حد الطلبات المؤقت (429) — سيُعاد إرسال الطلب {chunk} تلقائياً خلال {sec} ثانية.',
      retryNowBtn: 'إعادة المحاولة الآن',
      modelChip: 'الموديل',
      providerChip: 'المزوّد',
      providerGroq: 'Groq Whisper',
    },
    player: {
      play: 'تشغيل',
      pause: 'إيقاف مؤقت',
      mute: 'كتم الصوت',
      unmute: 'إلغاء الكتم',
      speedLabel: 'سرعة التشغيل',
      volumeLabel: 'مستوى الصوت',
      noAudioAttached: 'الملف الصوتي غير محفوظ مع الجلسات السابقة — أرفق الملف للاستماع المتزامن.',
      attachAudioBtn: 'إرفاق الملف الصوتي',
      seekToTimestamp: 'الاستماع من التوقيت {time}',
    },
    editor: {
      titlePlaceholder: 'عنوان المحاضرة...',
      readMode: 'المقاطع المتزامنة',
      editMode: 'التحرير النصي الكامل',
      copyAll: 'نسخ الكل',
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
      bidiHint: 'عزل ثنائي الاتجاه للمصطلحات والأرقام والمعادلات الإنجليزية داخل الجمل العربية',
      toggleTimestamps: 'التوقيت',
      reviewCountBadge: '{count} للمراجعة',
      filterReviewOnly: 'المقاطع غير المؤكدة فقط',
      qualityNeedsReview: 'يُستحسن مراجعته بالاستماع',
      qualityLowConfidence: 'احتمال عدم وضوح صوتي — اضغط للاستماع',
      qualityPossibleSilence: 'احتمال صمت أو ضوضاء خلفية',
      qualityDisclaimer:
        'مؤشرات المراجعة استرشادية فقط وتعتمد على بيانات Groq الفعلية (avg_logprob / no_speech_prob) وليست حكماً قاطعاً؛ اضغط أي مقطع لسماع التسجيل الأصلي.',
      clickSegmentHint: 'اضغط المقطع للاستماع من موقعه في التسجيل الأصلي',
    },
    history: {
      pageTitle: 'سجل التفريغات',
      pageSubtitle: 'تصفّح جلساتك المحفوظة محلياً، أعد تسميتها، صدّرها أو خذ نسخة احتياطية منها.',
      searchPlaceholder: 'ابحث بعنوان المحاضرة أو بمحتوى النص...',
      sortNewest: 'الأحدث أولاً',
      sortOldest: 'الأقدم أولاً',
      exportBackupBtn: 'تصدير نسخة احتياطية (JSON)',
      importBackupBtn: 'استيراد نسخة (JSON)',
      backupExportedToast: 'تم تنزيل النسخة الاحتياطية للسجل (بدون مفتاح API).',
      backupImportedToast: 'تم استيراد ودمج {count} جلسة بنجاح.',
      backupImportError: 'ملف النسخة الاحتياطية غير صالح.',
      emptyTitle: 'لا توجد جلسات محفوظة في السجل بعد',
      emptyDesc: 'تُحفظ المحاضرات التي تقوم بتفريغها محلياً في متصفحك للرجوع إليها لاحقاً.',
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
      pageSubtitle: 'أدِر مفتاح Groq API وحدّ حسابك وتفضيلات التفريغ والمظهر وبياناتك المحلية.',
      tabs: {
        keys: 'مفتاح Groq وحده',
        transcription: 'التفريغ والصوت',
        appearance: 'المظهر والخط',
        data: 'البيانات المحلية',
      },
      storageScopeLabel: 'طريقة حفظ المفتاح في المتصفح',
      storageScopeLocal: 'دائم على هذا المتصفح (localStorage)',
      storageScopeSession: 'مؤقت حتى إغلاق التبويب فقط (sessionStorage)',
      storageScopeHint:
        'يُمسح sessionStorage تلقائياً فور إغلاق تبويب المتصفح، وهو الأنسب على الأجهزة المشتركة.',
      groqTierLabel: 'نوع حساب Groq وحد حجم الملف للطلب الواحد',
      groqTierFree: 'الخطة المجانية (Free Tier — حتى 25 ميجابايت للطلب)',
      groqTierDeveloper: 'خطة المطوّرين (Developer Tier — حتى 100 ميجابايت للطلب)',
      groqTierHint:
        'يُستخدم هذا الإعداد لمعرفة متى يمكن إرسال التسجيل بطلب واحد دون تقسيم. الحد الأدنى للفوترة لدى Groq هو 10 ثوانٍ لكل طلب.',
      securityHonestNote:
        'شفافية الأمان: يعمل التطبيق بالكامل في متصفحك دون خادم وسيط؛ تُرسل الطلبات مباشرةً إلى api.groq.com بمفتاحك الشخصي.',
      groqSectionTitle: 'إعداد مفتاح Groq API (أحضِر مفتاحك الخاص)',
      groqSectionDesc: 'لتشغيل موديلَي whisper-large-v3-turbo و whisper-large-v3 مباشرةً من المتصفح.',
      apiKeyLabel: 'مفتاح Groq API',
      showKey: 'إظهار',
      hideKey: 'إخفاء',
      saveKeyBtn: 'حفظ المفتاح',
      updateKeyBtn: 'تحديث المفتاح',
      deleteKeyBtn: 'حذف المفتاح',
      testConnBtn: 'اختبار الاتصال',
      testingConn: 'جاري الاختبار...',
      testConnSuccess: 'الاتصال ناجح ومفتاح Groq صالح ✓',
      testConnInvalid: 'المفتاح مرفوض (401). تحقّق منه وأعد المحاولة.',
      testConnFailed: 'تعذّر الوصول إلى api.groq.com (انقطاع شبكة أو حجب إضافة متصفح).',
      savedKeyLabel: 'المفتاح المحفوظ',
      keySavedToast: 'تم حفظ مفتاح Groq محلياً.',
      keyDeletedToast: 'تم حذف مفتاح Groq من المتصفح.',
      keyEmptyError: 'أدخل مفتاح Groq أولاً قبل الحفظ.',
      groqStepsTitle: 'خطوات الحصول على مفتاح Groq مجاني',
      groqStep1Before: 'افتح لوحة Groq عبر',
      groqStep1After: 'وسجّل الدخول بحسابك.',
      groqStep2: 'اضغط Create API Key وانسخ المفتاح الذي يبدأ بـ gsk_.',
      groqStep3: 'الصقه أدناه واضغط «حفظ المفتاح» ثم «اختبار الاتصال».',
      prefsSectionTitle: 'تفضيلات التفريغ ومعالجة الصوت',
      prefsSectionDesc: 'تبدأ كل جلسة جديدة تلقائياً بوضع «اكتشاف تلقائي» للغة التسجيل.',
      defaultGroqModelLabel: 'موديل Groq الافتراضي',
      defaultAudioLangLabel: 'لغة التسجيل الافتراضية',
      defaultAudioModeLabel: 'وضع الصوت الافتراضي قبل الرفع',
      timestampsPrefLabel: 'تضمين الطوابع الزمنية ومؤشرات المراجعة (verbose_json)',
      timestampsPrefDesc: 'يتيح مزامنة الصوت مع كل مقطع وتنبيهك للمقاطع التي يُستحسن سماعها.',
      appearanceSectionTitle: 'المظهر واللغة والخطوط',
      appearanceSectionDesc: 'خصّص سمة الألوان ولغة الواجهة وحجم خط القراءة.',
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
      dataSectionDesc: 'جميع تفريغاتك محفوظة محلياً في متصفحك فقط دون أي قاعدة بيانات سحابية.',
      clearAllHistoryBtn: 'مسح كل سجل التفريغات المحفوظ',
      confirmClearAllTitle: 'مسح السجل المحلي بالكامل؟',
      confirmClearAllBody:
        'سيؤدي هذا الإجراء إلى حذف جميع جلسات التفريغ المحفوظة في هذا المتصفح نهائياً. يُنصح بتصدير نسخة احتياطية JSON أولاً.',
      clearedAllToast: 'تم مسح السجل المحلي بالكامل.',
    },
    about: {
      pageTitle: 'عن المطوّر — DdxAhmed',
      pageSubtitle: 'قصّة بناء منصة «تفريغ» ومبادئ الخصوصية والدقة التي تقوم عليها.',
      roleBadge: 'تطوير وهندسة الواجهة — DdxAhmed',
      bioParagraph1:
        'طوّر DdxAhmed تطبيق «تفريغ» لمساعدة الطلاب والباحثين على تحويل تسجيلات المحاضرات الصوتية بالعربية والإنجليزية إلى نصوص واضحة ومنسّقة.',
      bioParagraph2:
        'يعمل التطبيق بالكامل من جهة العميل (Client-Side Only) عبر مفتاح Groq الشخصي لكل مستخدم (BYOK)، مع فحص وتحسين غير مدمّر للصوت محلياً قبل الرفع.',
      architectureTitle: 'المبادئ التقنية للتطبيق',
      architecturePoints: [
        'تطبيق ثابت يعمل 100% من المتصفح ومتوافق مع النشر الثابت على Vercel وGitHub Pages.',
        'اكتشاف تلقائي افتراضي للغة يحافظ على العربية والإنجليزية دون ترجمة.',
        'فحص صوتي مسبق وضغط FLAC غير فاقد مع الحفاظ الكامل على التسجيل الأصلي وتوقيته.',
        'تصدير مباشر إلى TXT و Word (DOCX) و PDF و Markdown و SRT و VTT.',
      ],
      connectTitle: 'تواصل وتابع DdxAhmed على المنصات الرسمية',
    },
    errors: {
      reasonLabel: 'السبب المحتمل',
      fixLabel: 'الحل المقترح',
      retryBtn: 'إعادة المحاولة',
      retryOriginalBtn: 'إعادة المحاولة بالصوت الأصلي',
      openSettingsBtn: 'فتح إعدادات مفتاح Groq',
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
        'صُمّمت هذه الأداة لتجعل تحويل تسجيلات المحاضرات بالعربية والإنجليزية إلى نصوص واضحة أمراً سريعاً ودقيقاً من متصفحك.',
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
    appTagline: 'Lecture Transcription via Groq',
    skipToContent: 'Skip to main content',
    meta: {
      siteTitle: 'Tafreegh | Arabic & English Lecture Transcription via Groq',
      siteDescription:
        'Client-side BYOK lecture transcription app with non-destructive browser audio inspection, lossless FLAC optimization, and Groq Whisper.',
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
      apiKeyReady: 'Groq Key Active',
      apiKeyMissing: 'Add Groq Key',
      switchLang: 'Switch to Arabic',
      themeDark: 'Dark theme',
      themeLight: 'Light theme',
      themeAuto: 'Auto (System)',
      themeCycleLabel: 'Switch color theme (Current: {mode})',
    },
    home: {
      badge: 'Automatic language detection & smart pre-upload audio conditioning',
      welcomeTitle: 'Turn Arabic & English lectures into accurate transcripts',
      welcomeDesc:
        'Upload an audio recording or record in your browser for automatic acoustic inspection, natural Arabic and English recognition without translation, and synced segment editing.',
      uploadCta: 'Upload Audio',
      recordCta: 'Start Recording',
      stopRecording: 'Stop & Use Recording',
      recordingLive: 'Recording audio live...',
      recordingPermissionError:
        'Could not access the microphone. Grant microphone permission or upload an existing audio file.',
      recentTitle: 'Recent Transcriptions',
      viewAllHistory: 'View all history',
      supportedFormatsTitle: 'Supported Audio Formats via Groq',
      supportedFormatsNote:
        'Your original recording is always preserved untouched, with optional lossless 16 kHz FLAC optimization when beneficial.',
    },
    upload: {
      pageTitle: 'Transcribe Lecture',
      pageSubtitle: 'Upload your recording, review the acoustic inspection summary, and start transcribing.',
      dropTitle: 'Drag & drop your lecture audio here, or click to browse',
      dropSubtitle: 'Supported formats:',
      browseBtn: 'Choose Audio File',
      replaceBtn: 'Replace File',
      removeBtn: 'Remove',
      validationUnsupported:
        'Unsupported file format. Please choose an MP3, WAV, M4A, AAC, OGG, or FLAC audio file.',
      validationEmpty: 'The selected file is empty (0 bytes). Please choose a valid recording.',
      fileMetaSize: 'Size',
      fileMetaFormat: 'Format',
      fileMetaDuration: 'Duration',
      inspectionTitle: 'Pre-Upload Audio Inspection',
      inspectionInspecting: 'Inspecting sample rate, channels, loudness, clipping, and silence...',
      inspectionSampleRate: 'Sample Rate',
      inspectionChannels: 'Channels',
      inspectionMono: 'Mono (1 ch)',
      inspectionStereo: 'Stereo (2 ch)',
      inspectionLoudness: 'Speech RMS',
      inspectionPeak: 'Peak Level',
      inspectionSilence: 'Long Silence',
      inspectionTierLimit: 'Max Request Size',
      inspectionQuietBadge: 'Quiet speech — Optimized Audio recommended for safe gain boost',
      inspectionClipBadge: 'Digital clipping detected in source file',
      inspectionPhaseBadge: 'Out-of-phase stereo detected — Optimized Audio rescues speech',
      inspectionSilenceBadge: 'Long silent stretches detected (can trigger Large V3 hallucinations)',
      inspectionCleanBadge: 'Healthy signal level — ready for direct upload',
      audioModeLabel: 'Audio Preparation Mode',
      audioModeOriginalTitle: 'Original Audio',
      audioModeOriginalDesc:
        'Uploads your untouched recording directly in a single request whenever within the size limit.',
      audioModeOptimizedTitle: 'Optimized Audio (Lossless FLAC)',
      audioModeOptimizedDesc:
        'Applies only needed fixes: phase-safe mono, conservative quiet-speech gain, safe >=2.5s silence compaction with exact timestamp mapping, and lossless FLAC.',
      audioModeHonestNote:
        'Your original recording stays intact throughout the session; if preprocessing ever hurts accuracy, you can retry with Original Audio in one click.',
      retryOriginalBtn: 'Retry with Original Audio',
      groqKeyReadyTitle: 'Groq API key is ready in your browser',
      groqKeyReadyDesc: 'Connects directly to Groq Whisper (Groq bills a 10-second minimum per transcription request).',
      groqKeyMissingTitle: 'Groq API key not configured yet',
      groqKeyMissingDesc: 'Add your Groq API key in Settings to start transcribing.',
      manageKeyBtn: 'Manage Key',
      addKeyBtn: 'Add Groq Key',
      audioLangLabel: 'Recording Language',
      audioLangIndependentNote: 'Recording language is independent of UI language.',
      groqModelLabel: 'Groq Whisper Model',
      startBtn: 'Start Transcription',
      disabledReasonNoFile: 'Upload an audio file first to enable Start Transcription.',
      disabledReasonInspecting: 'Completing quick audio inspection...',
      disabledReasonNoGroqKey: 'Add your Groq API key in Settings first to enable Start Transcription.',
      disabledReasonBusy: 'A transcription job is currently running.',
      newSessionBtn: 'New Transcription',
      compareBtn: 'Compare Models (Turbo vs Large V3)',
      compareRunning: 'Running comparison...',
      compareTitle: 'Model & Audio Comparison (Up to First 90s)',
      compareSubtitle:
        'Compare accuracy, latency, payload size, and billed seconds across Whisper Large V3 Turbo and Large V3.',
      compareIncludeAudioModes: 'Also compare Original Audio vs Optimized Audio (FLAC)',
      compareRefLabel: 'Optional verified reference transcript (for WER / CER):',
      compareRefPlaceholder: 'Paste a manually corrected reference transcript for this excerpt to measure WER, CER, Arabic & English accuracy...',
      compareRunWithRefBtn: 'Run & Measure Accuracy',
      compareClose: 'Close Comparison',
    },
    processing: {
      panelTitle: 'Transcription Progress',
      statusIdle: 'Idle',
      statusInspecting: 'Inspecting Audio',
      statusFileSelected: 'Ready',
      statusPreprocessing: 'Preprocessing Audio',
      statusTranscribing: 'Uploading & Transcribing',
      statusProcessingTranscript: 'Processing Transcript',
      statusDone: 'Completed',
      statusCancelled: 'Paused',
      statusError: 'Stopped on Error',
      inspectingTitle: 'Inspecting audio format, loudness, and silence profile...',
      inspectingNote: 'Measuring sample rate, channels, peak/RMS levels, and long silences non-destructively.',
      preprocessingTitle: 'Conditioning audio and encoding lossless 16 kHz FLAC...',
      preprocessingNote: 'Preserving exact timeline anchors so all timestamps match your original recording.',
      processingTranscriptTitle: 'Aligning timestamps and merging transcript segments...',
      transcribingChunk: 'Processing request {current} of {total}',
      indeterminateNote: 'Transcribing with Groq Whisper...',
      elapsed: 'Elapsed',
      remaining: 'Est. Remaining',
      calculating: 'Calculating after first request...',
      apiRequestsLabel: 'API Requests',
      billedDurationLabel: 'Billed Audio',
      cancelBtn: 'Pause',
      resumeBtn: 'Resume Transcription',
      startOverBtn: 'Start Over',
      cancelledTitle: 'Transcription paused — completed segments are preserved',
      cancelledDesc: 'Resume from the next request without re-submitting completed parts.',
      stallNotice: 'Upload or Groq transcription is still running — normal on larger recordings.',
      keepOpenWarning: 'Keep this browser tab open until transcription finishes.',
      completedStepsTitle: 'Completed Stages',
      chunkLabel: 'Request',
      chunkPending: 'Queued',
      chunkUploading: 'Uploading ({pct}%)',
      chunkTranscribing: 'Transcribing...',
      chunkRateLimited: 'Waiting for rate limit...',
      chunkFailed: 'Failed — retry',
      chunkDone: 'Done ✓',
      rateLimitBanner:
        'Groq rate limit (429) reached — automatically retrying request {chunk} in {sec}s.',
      retryNowBtn: 'Retry Now',
      modelChip: 'Model',
      providerChip: 'Provider',
      providerGroq: 'Groq Whisper',
    },
    player: {
      play: 'Play',
      pause: 'Pause',
      mute: 'Mute',
      unmute: 'Unmute',
      speedLabel: 'Playback speed',
      volumeLabel: 'Volume',
      noAudioAttached: 'Audio file is not stored with past sessions — attach the audio file for synced playback.',
      attachAudioBtn: 'Attach Audio File',
      seekToTimestamp: 'Seek audio to {time}',
    },
    editor: {
      titlePlaceholder: 'Lecture title...',
      readMode: 'Synced Segments',
      editMode: 'Full Text Edit',
      copyAll: 'Copy All',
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
      emptyPlaceholder: 'Your formatted lecture transcript will appear here once transcription begins...',
      copiedToast: 'Full transcript copied to clipboard.',
      copyFallbackToast: 'Select the text and copy manually from your browser.',
      exportedTxtToast: 'Downloaded UTF-8 TXT file.',
      exportedMdToast: 'Downloaded Markdown (.md) file.',
      exportedDocxToast: 'Generated and downloaded Word (.docx) document.',
      exportedPdfToast: 'Opened print view to save as PDF.',
      exportedSrtToast: 'Downloaded SRT (.srt) subtitles.',
      exportedVttToast: 'Downloaded WebVTT (.vtt) subtitles.',
      clearedToast: 'Cleared transcript text.',
      bidiHint: 'Bidirectional isolation active for English terms, numbers, and formulas inside Arabic sentences',
      toggleTimestamps: 'Timestamps',
      reviewCountBadge: '{count} flagged',
      filterReviewOnly: 'Flagged segments only',
      qualityNeedsReview: 'Suggested audio check',
      qualityLowConfidence: 'Uncertain audio — click to replay',
      qualityPossibleSilence: 'Possible silence / background noise',
      qualityDisclaimer:
        'Quality flags are heuristic cues from actual Groq metadata (avg_logprob / no_speech_prob), not a guarantee of error; click any segment to replay the original audio.',
      clickSegmentHint: 'Click segment to seek & replay original audio',
    },
    history: {
      pageTitle: 'Transcription History',
      pageSubtitle: 'Browse locally saved sessions, rename titles, export files, or back up as JSON.',
      searchPlaceholder: 'Search by lecture title or transcript text...',
      sortNewest: 'Newest first',
      sortOldest: 'Oldest first',
      exportBackupBtn: 'Export Backup (JSON)',
      importBackupBtn: 'Import Backup (JSON)',
      backupExportedToast: 'Downloaded history JSON backup (API key excluded).',
      backupImportedToast: 'Imported and merged {count} session(s).',
      backupImportError: 'Invalid JSON backup file.',
      emptyTitle: 'No saved transcription sessions yet',
      emptyDesc: 'Lectures you transcribe are saved locally in your browser for easy access.',
      emptyCta: 'Transcribe a Lecture',
      noSearchResults: 'No saved sessions match your search.',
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
      confirmDeleteTitle: 'Delete Saved Session',
      confirmDeleteBody: 'Permanently delete “{title}” from this browser?',
      confirmDeleteBtn: 'Delete Session',
      cancelDeleteBtn: 'Cancel',
      deletedToast: 'Session deleted.',
      renamedToast: 'Session title updated.',
      loadError: 'Could not read history from browser storage.',
    },
    settings: {
      pageTitle: 'Settings',
      pageSubtitle: 'Manage your Groq API key, account tier limit, transcription defaults, appearance, and local data.',
      tabs: {
        keys: 'Groq Key & Limits',
        transcription: 'Transcription & Audio',
        appearance: 'Appearance',
        data: 'Local Data',
      },
      storageScopeLabel: 'Browser Key Storage Scope',
      storageScopeLocal: 'Persistent on this browser (localStorage)',
      storageScopeSession: 'Current tab session only (sessionStorage)',
      storageScopeHint:
        'sessionStorage clears your key automatically when you close the browser tab — recommended on shared computers.',
      groqTierLabel: 'Groq Account File-Size Limit',
      groqTierFree: 'Free Tier (Up to 25 MB per request)',
      groqTierDeveloper: 'Developer Tier (Up to 100 MB per request)',
      groqTierHint:
        'Determines when recordings can be uploaded as a single request without chunking. Groq bills a 10-second minimum per request.',
      securityHonestNote:
        'Security transparency: Tafreegh runs 100% client-side with zero backend proxy; audio uploads go directly from your browser to api.groq.com using your personal Groq API key.',
      groqSectionTitle: 'Groq API Key (Bring Your Own Key)',
      groqSectionDesc: 'Powers whisper-large-v3-turbo and whisper-large-v3 directly from your browser.',
      apiKeyLabel: 'Groq API Key',
      showKey: 'Show',
      hideKey: 'Hide',
      saveKeyBtn: 'Save Key',
      updateKeyBtn: 'Update Key',
      deleteKeyBtn: 'Delete Key',
      testConnBtn: 'Test Connection',
      testingConn: 'Testing...',
      testConnSuccess: 'Connected — Groq API key is valid ✓',
      testConnInvalid: 'Key rejected (401). Double-check your key and try again.',
      testConnFailed: 'Could not reach api.groq.com (offline or blocked by a browser extension).',
      savedKeyLabel: 'Saved key',
      keySavedToast: 'Groq API key saved locally.',
      keyDeletedToast: 'Groq API key removed from browser.',
      keyEmptyError: 'Please paste your Groq API key before saving.',
      groqStepsTitle: 'How to create a free Groq API key',
      groqStep1Before: 'Open',
      groqStep1After: 'and sign in to your Groq account.',
      groqStep2: 'Click Create API Key and copy the key starting with gsk_.',
      groqStep3: 'Paste it below, click Save Key, and verify with Test Connection.',
      prefsSectionTitle: 'Default Transcription & Audio Preferences',
      prefsSectionDesc: 'Every new session starts with Auto Detect selected by default.',
      defaultGroqModelLabel: 'Default Groq Model',
      defaultAudioLangLabel: 'Default Recording Language',
      defaultAudioModeLabel: 'Default Audio Preparation Mode',
      timestampsPrefLabel: 'Include Segment Timestamps & Reliability Indicators (verbose_json)',
      timestampsPrefDesc: 'Enables synced audio playback and subtle segment review highlights.',
      appearanceSectionTitle: 'Appearance, UI Language & Typography',
      appearanceSectionDesc: 'Customize color theme, interface language, and default reading font size.',
      themeLabel: 'Color Theme',
      themeDark: 'Dark (Default)',
      themeLight: 'Light',
      themeAuto: 'Auto (Match System)',
      uiLangLabel: 'Interface Language',
      uiLangAr: 'العربية (RTL)',
      uiLangEn: 'English (LTR)',
      fontSizeLabel: 'Default Transcript Font Size',
      fontSizes: {
        sm: 'Small (16px)',
        md: 'Comfortable — Default (18px)',
        lg: 'Large (20px)',
        xl: 'Extra Large (23px)',
      },
      dataSectionTitle: 'Local Storage & Backup',
      dataSectionDesc: 'All transcripts live locally in your browser with no external database.',
      clearAllHistoryBtn: 'Clear All Saved History',
      confirmClearAllTitle: 'Clear All Local History?',
      confirmClearAllBody:
        'This permanently deletes all saved transcription sessions in this browser. Exporting a JSON backup first is recommended.',
      clearedAllToast: 'Cleared all saved history.',
    },
    about: {
      pageTitle: 'About the Developer — DdxAhmed',
      pageSubtitle: 'Why Tafreegh was built and its client-side architecture.',
      roleBadge: 'Creator & Software Engineer — DdxAhmed',
      bioParagraph1:
        'Tafreegh was created by DdxAhmed to help students and researchers turn Arabic and English university lectures into clean, accurate transcripts without manual typing.',
      bioParagraph2:
        'The platform runs 100% client-side in your browser using your own Groq API key (BYOK) — pairing non-destructive local audio inspection and lossless FLAC optimization with Groq Whisper.',
      architectureTitle: 'Core Engineering Principles',
      architecturePoints: [
        '100% static client-side web app compatible with Vercel and GitHub Pages.',
        'Automatic language detection by default, preserving Arabic and English in their native scripts.',
        'Pre-upload acoustic inspection and lossless FLAC optimization while keeping original audio intact.',
        'Direct client-side exports to TXT, DOCX, PDF, Markdown, SRT, and WebVTT.',
      ],
      connectTitle: 'Follow & Connect with DdxAhmed',
    },
    errors: {
      reasonLabel: 'Likely cause',
      fixLabel: 'Suggested action',
      retryBtn: 'Retry',
      retryOriginalBtn: 'Retry with Original Audio',
      openSettingsBtn: 'Open Groq Key Settings',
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
        'This workspace turns Arabic and English lecture recordings into clean, readable transcripts directly in your browser — preserving both scripts accurately.',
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
