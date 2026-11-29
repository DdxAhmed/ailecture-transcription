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
    disabledReasonNoGroqKey: string;
    disabledReasonBusy: string;
    newSessionBtn: string;
    compareBtn: string;
    compareRunning: string;
    compareTitle: string;
    compareSubtitle: string;
    compareRefLabel: string;
    compareRefPlaceholder: string;
    compareRunWithRefBtn: string;
    compareClose: string;
  };
  processing: {
    panelTitle: string;
    statusIdle: string;
    statusFileSelected: string;
    statusDecoding: string;
    statusTranscribing: string;
    statusDone: string;
    statusCancelled: string;
    statusError: string;
    decodingTitle: string;
    decodingNote: string;
    transcribingChunk: string;
    indeterminateNote: string;
    elapsed: string;
    remaining: string;
    calculating: string;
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
    appTagline: 'تفريغ المحاضرات بالعربية والإنجليزية',
    skipToContent: 'تخطّي إلى المحتوى الرئيسي',
    meta: {
      siteTitle: 'تفريغ | تفريغ المحاضرات المختلطة بالعربية والإنجليزية عبر Groq',
      siteDescription:
        'تطبيق ويب يعمل بالكامل من متصفحك لتفريغ المحاضرات الصوتية المختلطة بالعربية والإنجليزية عبر Groq بمفتاحك الشخصي.',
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
      badge: 'تفريغ دقيق للمحاضرات المختلطة بالعربية والإنجليزية',
      welcomeTitle: 'حوّل تسجيلات محاضراتك إلى نص واضح بالعربية والإنجليزية',
      welcomeDesc:
        'ارفع ملفاً صوتياً أو سجّل من المتصفح للحصول على نص يحافظ على الشرح العربي بالحروف العربية والمصطلحات العلمية بالحروف الإنجليزية، مع مشغّل صوتي متزامن ومحرر مقاطع.',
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
        'تُرسل الملفات القياسية القصيرة بجودتها الأصلية مباشرةً إلى Groq دون إعادة ترميز، وتُقسّم المحاضرات الطويلة تلقائياً عند فواصل الكلام مع الحفاظ على التوقيت الأصلي.',
    },
    upload: {
      pageTitle: 'تفريغ محاضرة',
      pageSubtitle: 'ارفع ملف المحاضرة، وتأكد من وضع «العربية + الإنجليزية (مختلط)»، ثم ابدأ التفريغ.',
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
      groqKeyReadyTitle: 'مفتاح Groq API جاهز في متصفحك',
      groqKeyReadyDesc: 'يتصل متصفحك مباشرةً بواجهة Groq Whisper باستخدام مفتاحك الشخصي.',
      groqKeyMissingTitle: 'مفتاح Groq API غير مُضاف بعد',
      groqKeyMissingDesc: 'أضف مفتاحك من صفحة الإعدادات لتفعيل التفريغ.',
      manageKeyBtn: 'إدارة المفتاح',
      addKeyBtn: 'إضافة مفتاح Groq',
      audioLangLabel: 'وضع لغة التسجيل',
      audioLangIndependentNote: 'لغة التسجيل مستقلة عن لغة الواجهة.',
      groqModelLabel: 'موديل Groq Whisper',
      startBtn: 'ابدأ التفريغ',
      disabledReasonNoFile: 'ارفع ملفاً صوتياً أولاً لتفعيل زر البدء.',
      disabledReasonNoGroqKey: 'أضف مفتاح Groq API الخاص بك في الإعدادات أولاً لتفعيل التفريغ.',
      disabledReasonBusy: 'توجد عملية تفريغ قيد التنفيذ حالياً.',
      newSessionBtn: 'تفريغ ملف جديد',
      compareBtn: 'مقارنة Large V3 مع Turbo',
      compareRunning: 'جاري مقارنة الموديلين...',
      compareTitle: 'مقارنة Turbo مع Large V3 على نفس التسجيل (أول 90 ثانية)',
      compareSubtitle:
        'اختبر سرعة ودقة كلا موديلَي Groq فعلياً على عينة من تسجيلك قبل اعتماد أحدهما للمحاضرات الطويلة.',
      compareRefLabel: 'نص مرجعي مصحّح لقياس WER و CER (اختياري):',
      compareRefPlaceholder: 'الصق النص الصحيح لهذه العينة لحساب معدل الخطأ ودقة المصطلحات الإنجليزية تلقائياً...',
      compareRunWithRefBtn: 'تشغيل المقارنة وحساب الدقة',
      compareClose: 'إغلاق المقارنة',
    },
    processing: {
      panelTitle: 'حالة التفريغ',
      statusIdle: 'في الانتظار',
      statusFileSelected: 'جاهز للبدء',
      statusDecoding: 'تجهيز المقاطع',
      statusTranscribing: 'جاري التفريغ',
      statusDone: 'مكتمل',
      statusCancelled: 'متوقف مؤقتاً',
      statusError: 'توقف بسبب خطأ',
      decodingTitle: 'جاري قراءة التسجيل الطويل وتحديد فواصل الكلام الطبيعية',
      decodingNote: 'تُقسّم المحاضرات الطويلة عند لحظات الصمت مع تداخل 1.5 ثانية لمنع ضياع أو تكرار الكلمات.',
      transcribingChunk: 'جاري تفريغ الجزء {current} من {total}',
      indeterminateNote: 'جاري معالجة الصوت لدى Groq...',
      elapsed: 'المنقضي',
      remaining: 'المتبقي التقديري',
      calculating: 'يُحسب بعد أول جزء...',
      cancelBtn: 'إيقاف مؤقت',
      resumeBtn: 'استئناف التفريغ',
      startOverBtn: 'البدء من جديد',
      cancelledTitle: 'تم إيقاف التفريغ مؤقتاً مع حفظ المقاطع المكتملة',
      cancelledDesc: 'يمكنك الاستئناف من الجزء التالي مباشرة دون تكرار المقاطع السابقة.',
      stallNotice: 'لا يزال الرفع أو التفريغ جارياً — هذا طبيعي مع المقاطع الطويلة.',
      keepOpenWarning: 'تنبيه: أبقِ الصفحة مفتوحة ولا تقفل شاشة الهاتف حتى يكتمل التفريغ.',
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
      readMode: 'وضع القراءة والمقاطع',
      editMode: 'وضع التحرير الكامل',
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
        'تعتمد مؤشرات المراجعة على بيانات Groq الصوتية الفعلية (avg_logprob / no_speech_prob)؛ اضغط أي مقطع لسماعه والتحقق منه.',
      clickSegmentHint: 'اضغط المقطع للاستماع من موقعه الصوتي',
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
      pageSubtitle: 'أدِر مفتاح Groq API الخاص بك، وتفضيلات التفريغ المختلط، والمظهر، وبياناتك المحلية.',
      tabs: {
        keys: 'مفتاح Groq API',
        transcription: 'التفريغ واللغة',
        appearance: 'المظهر والخط',
        data: 'البيانات المحلية',
      },
      storageScopeLabel: 'طريقة حفظ المفتاح في المتصفح',
      storageScopeLocal: 'دائم على هذا المتصفح (localStorage)',
      storageScopeSession: 'مؤقت حتى إغلاق التبويب فقط (sessionStorage)',
      storageScopeHint:
        'يُمسح sessionStorage تلقائياً فور إغلاق تبويب المتصفح، وهو الخيار الأنسب على الأجهزة المشتركة.',
      securityHonestNote:
        'شفافية الأمان: يعمل التطبيق بالكامل في متصفحك دون أي خادم وسيط؛ تُرسل الملفات الصوتية مباشرةً من متصفحك إلى api.groq.com باستخدام مفتاحك الشخصي وتخضع لحدود حسابك على Groq.',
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
      prefsSectionTitle: 'تفضيلات التفريغ الافتراضية',
      prefsSectionDesc: 'يُضبط الوضع الافتراضي على «العربية + الإنجليزية (مختلط)» لضمان كتابة كل لغة بنظام كتابتها الصحيح.',
      defaultGroqModelLabel: 'موديل Groq الافتراضي',
      defaultAudioLangLabel: 'وضع لغة التسجيل الافتراضي',
      timestampsPrefLabel: 'تضمين الطوابع الزمنية ومؤشرات المراجعة',
      timestampsPrefDesc: 'يطلب بيانات المقاطع التفصيلية (verbose_json) لمزامنة الصوت وتنبيهك للمقاطع غير الواضحة.',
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
        'طوّر DdxAhmed تطبيق «تفريغ» لمساعدة الطلاب والباحثين على تحويل تسجيلات المحاضرات الجامعية التي تمزج الشرح العربي بالمصطلحات العلمية الإنجليزية إلى نصوص واضحة ومنسّقة.',
      bioParagraph2:
        'صُمّم التطبيق ليعمل بالكامل من جهة العميل (Client-Side Only) عبر مفتاح Groq الشخصي لكل مستخدم (BYOK)، دون خوادم وسيطة أو حسابات أو قواعد بيانات مركزية.',
      architectureTitle: 'المبادئ التقنية للتطبيق',
      architecturePoints: [
        'تطبيق ثابت يعمل 100% من المتصفح ومتوافق مع النشر الثابت على Vercel وGitHub Pages.',
        'وضع افتراضي ذكي (العربية + الإنجليزية المختلط) يمنع تعريب المصطلحات الإنجليزية صوتياً.',
        'مزامنة دقيقة بين المقاطع النصية والمشغّل الصوتي مع تنبيه للمقاطع منخفضة الوضوح.',
        'تصدير مباشر إلى TXT و Word (DOCX) و PDF و Markdown و SRT و VTT.',
      ],
      connectTitle: 'تواصل وتابع DdxAhmed على المنصات الرسمية',
    },
    errors: {
      reasonLabel: 'السبب المحتمل',
      fixLabel: 'الحل المقترح',
      retryBtn: 'إعادة المحاولة',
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
        'صُمّمت هذه الأداة لتجعل تحويل تسجيلات المحاضرات المختلطة إلى نصوص عربية وإنجليزية سليمة أمراً سريعاً ومباشراً من متصفحك.',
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
    appTagline: 'Arabic & English Lecture Transcription',
    skipToContent: 'Skip to main content',
    meta: {
      siteTitle: 'Tafreegh | Mixed Arabic & English Lecture Transcription via Groq',
      siteDescription:
        'Client-side BYOK web app for accurate mixed Arabic and English lecture transcription powered by Groq Whisper.',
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
      badge: 'Accurate mixed Arabic & English lecture transcription',
      welcomeTitle: 'Turn mixed Arabic & English lectures into clean transcripts',
      welcomeDesc:
        'Upload an audio recording or record in your browser to keep Arabic speech in Arabic script and English technical terms in Latin script, paired with synchronized audio playback and segment editing.',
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
        'Short standard files upload directly in their original format with zero re-encoding; longer lectures split cleanly at speech pauses while preserving original timestamps.',
    },
    upload: {
      pageTitle: 'Transcribe Lecture',
      pageSubtitle: 'Upload your recording, keep Arabic + English Mixed selected, and start transcribing.',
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
      groqKeyReadyTitle: 'Groq API key is ready in your browser',
      groqKeyReadyDesc: 'Requests connect directly from your browser to Groq Whisper using your personal key.',
      groqKeyMissingTitle: 'Groq API key not configured yet',
      groqKeyMissingDesc: 'Add your Groq API key in Settings to start transcribing.',
      manageKeyBtn: 'Manage Key',
      addKeyBtn: 'Add Groq Key',
      audioLangLabel: 'Transcription Mode',
      audioLangIndependentNote: 'Recording mode is independent of UI language.',
      groqModelLabel: 'Groq Whisper Model',
      startBtn: 'Start Transcription',
      disabledReasonNoFile: 'Upload an audio file first to enable Start Transcription.',
      disabledReasonNoGroqKey: 'Add your Groq API key in Settings first to enable Start Transcription.',
      disabledReasonBusy: 'A transcription job is currently running.',
      newSessionBtn: 'New Transcription',
      compareBtn: 'Compare Large V3 vs Turbo',
      compareRunning: 'Comparing Groq models...',
      compareTitle: 'Turbo vs Large V3 Comparison (First 90s)',
      compareSubtitle:
        'Evaluate speed and mixed Arabic/English output side by side on your actual recording.',
      compareRefLabel: 'Optional manually corrected reference text (for WER / CER):',
      compareRefPlaceholder: 'Paste a verified reference transcript for this excerpt to compute WER, CER, Arabic & English accuracy...',
      compareRunWithRefBtn: 'Re-run & Measure Accuracy',
      compareClose: 'Close Comparison',
    },
    processing: {
      panelTitle: 'Transcription Status',
      statusIdle: 'Idle',
      statusFileSelected: 'Ready',
      statusDecoding: 'Preparing Audio',
      statusTranscribing: 'Transcribing',
      statusDone: 'Completed',
      statusCancelled: 'Paused',
      statusError: 'Stopped on Error',
      decodingTitle: 'Reading long recording and locating natural speech pauses',
      decodingNote: 'Splitting at quiet pauses with 1.5s boundary overlap so words are neither clipped nor duplicated.',
      transcribingChunk: 'Transcribing chunk {current} of {total}',
      indeterminateNote: 'Processing audio with Groq Whisper...',
      elapsed: 'Elapsed',
      remaining: 'Est. Remaining',
      calculating: 'Calculating after first chunk...',
      cancelBtn: 'Pause',
      resumeBtn: 'Resume Transcription',
      startOverBtn: 'Start Over',
      cancelledTitle: 'Transcription paused — completed segments are preserved',
      cancelledDesc: 'You can resume from the next chunk without duplicating finished segments.',
      stallNotice: 'Upload or transcription is still in progress — normal on longer recordings.',
      keepOpenWarning: 'Keep this browser tab open until transcription finishes.',
      completedStepsTitle: 'Completed Steps',
      chunkLabel: 'Chunk',
      chunkPending: 'Queued',
      chunkUploading: 'Uploading ({pct}%)',
      chunkTranscribing: 'Transcribing...',
      chunkRateLimited: 'Waiting for rate limit...',
      chunkFailed: 'Failed — retry',
      chunkDone: 'Done ✓',
      rateLimitBanner:
        'Groq rate limit (429) reached — automatically retrying chunk {chunk} in {sec}s.',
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
        'Flagged segments reflect actual Groq acoustic metadata (avg_logprob / no_speech_prob); click any segment to replay its audio.',
      clickSegmentHint: 'Click segment to seek & replay audio',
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
      pageSubtitle: 'Manage your Groq API key, mixed transcription defaults, appearance, and local data.',
      tabs: {
        keys: 'Groq API Key',
        transcription: 'Transcription',
        appearance: 'Appearance',
        data: 'Local Data',
      },
      storageScopeLabel: 'Browser Key Storage Scope',
      storageScopeLocal: 'Persistent on this browser (localStorage)',
      storageScopeSession: 'Current tab session only (sessionStorage)',
      storageScopeHint:
        'sessionStorage clears your key automatically when you close the browser tab — recommended on shared computers.',
      securityHonestNote:
        'Security transparency: Tafreegh runs 100% client-side with zero backend proxy; audio uploads go directly from your browser to api.groq.com using your personal Groq API key and account limits.',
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
      prefsSectionTitle: 'Default Transcription Preferences',
      prefsSectionDesc: 'Defaults to Arabic + English Mixed so Arabic and English speech stay in their respective writing systems.',
      defaultGroqModelLabel: 'Default Groq Model',
      defaultAudioLangLabel: 'Default Transcription Mode',
      timestampsPrefLabel: 'Include Segment Timestamps & Reliability Indicators',
      timestampsPrefDesc: 'Requests Groq verbose_json segments for synced audio playback and subtle quality flags.',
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
        'Tafreegh was created by DdxAhmed to help students and researchers turn bilingual Arabic/English university lectures into clean, accurate transcripts without manual typing.',
      bioParagraph2:
        'The platform runs 100% client-side in your browser using your own Groq API key (BYOK) — with zero backend servers, zero accounts, and zero centralized databases.',
      architectureTitle: 'Core Engineering Principles',
      architecturePoints: [
        '100% static client-side web app compatible with Vercel and GitHub Pages.',
        'Arabic + English Mixed default mode preserving Arabic script and Latin technical terminology.',
        'Timestamp-synced segment playback, inline segment editing, and Groq acoustic quality indicators.',
        'Direct client-side exports to TXT, DOCX, PDF, Markdown, SRT, and WebVTT.',
      ],
      connectTitle: 'Follow & Connect with DdxAhmed',
    },
    errors: {
      reasonLabel: 'Likely cause',
      fixLabel: 'Suggested action',
      retryBtn: 'Retry',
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
        'This workspace turns mixed Arabic and English lecture recordings into clean, readable transcripts directly in your browser — preserving both scripts accurately.',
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
