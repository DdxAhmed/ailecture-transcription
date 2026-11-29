import type { UiLanguage } from '../types';

export interface Translations {
  appName: string;
  appTagline: string;
  nav: {
    home: string;
    transcribe: string;
    history: string;
    settings: string;
    openMenu: string;
    closeMenu: string;
    apiKeyReady: string;
    apiKeyMissing: string;
    switchLang: string;
    switchThemeLight: string;
    switchThemeDark: string;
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
    noRecentTitle: string;
    noRecentDesc: string;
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
    engineOfflineTitle: string;
    engineOfflineBadge: string;
    engineOfflineDesc: string;
    groqKeyReadyTitle: string;
    groqKeyReadyDesc: string;
    groqKeyMissingTitle: string;
    groqKeyMissingDesc: string;
    manageKeyBtn: string;
    addKeyBtn: string;
    offlineArabicWarning: string;
    offlineModelLabel: string;
    audioLangLabel: string;
    audioLangIndependentNote: string;
    startBtn: string;
    newSessionBtn: string;
  };
  processing: {
    panelTitle: string;
    statusIdle: string;
    statusFileSelected: string;
    statusDecoding: string;
    statusDownloading: string;
    statusLoading: string;
    statusTranscribing: string;
    statusFinalizing: string;
    statusDone: string;
    statusCancelled: string;
    statusError: string;
    decodingTitle: string;
    decodingGroqNote: string;
    decodingOfflineNote: string;
    downloadingTitle: string;
    downloadingOnceNote: string;
    loadingTitle: string;
    loadingNote: string;
    transcribingGroqChunk: string;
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
    chunkDone: string;
    rateLimitBanner: string;
    retryNowBtn: string;
    backendGroq: string;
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
    exportDocx: string;
    exportPdf: string;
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
    exportedDocxToast: string;
    exportedPdfToast: string;
    clearedToast: string;
    bidiHint: string;
    timestampsTitle: string;
    toggleTimestamps: string;
  };
  history: {
    pageTitle: string;
    pageSubtitle: string;
    searchPlaceholder: string;
    sortNewest: string;
    sortOldest: string;
    emptyTitle: string;
    emptyDesc: string;
    emptyCta: string;
    noSearchResults: string;
    colFile: string;
    colDate: string;
    colDuration: string;
    colFormat: string;
    colStatus: string;
    colActions: string;
    statusCompleted: string;
    statusCancelled: string;
    openAction: string;
    editAction: string;
    copyAction: string;
    exportAction: string;
    deleteAction: string;
    confirmDeleteTitle: string;
    confirmDeleteBody: string;
    confirmDeleteBtn: string;
    cancelDeleteBtn: string;
    deletedToast: string;
    loadError: string;
  };
  settings: {
    pageTitle: string;
    pageSubtitle: string;
    apiSectionTitle: string;
    apiSectionDesc: string;
    apiKeyLabel: string;
    apiKeyPlaceholder: string;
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
    privacyNoteTitle: string;
    privacyNoteBody: string;
    prefsSectionTitle: string;
    prefsSectionDesc: string;
    defaultEngineLabel: string;
    defaultAudioLangLabel: string;
    defaultOfflineModelLabel: string;
    timestampsPrefLabel: string;
    timestampsPrefDesc: string;
    appearanceSectionTitle: string;
    appearanceSectionDesc: string;
    themeLabel: string;
    themeDark: string;
    themeLight: string;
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
    developerSubtitle: string;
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
    appTagline: 'منصة تفريغ المحاضرات الصوتية',
    nav: {
      home: 'الرئيسية',
      transcribe: 'تفريغ محاضرة',
      history: 'سجل التفريغات',
      settings: 'الإعدادات',
      openMenu: 'فتح القائمة الجانبية',
      closeMenu: 'إغلاق القائمة',
      apiKeyReady: 'مفتاح Groq مفعّل',
      apiKeyMissing: 'أضف مفتاح Groq',
      switchLang: 'English',
      switchThemeLight: 'الوضع الفاتح',
      switchThemeDark: 'الوضع الداكن',
    },
    home: {
      badge: 'تفريغ صوتي احترافي للعربية والإنجليزية',
      welcomeTitle: 'حوّل تسجيلات محاضراتك إلى نص واضح ومنسّق',
      welcomeDesc:
        'ارفع تسجيل المحاضرة أو سجّل صوتياً مباشرة للحصول على نص دقيق يحافظ على المصطلحات العربية والإنجليزية معاً، مع مشغّل صوتي ومحرر متكامل.',
      uploadCta: 'رفع ملف صوتي',
      recordCta: 'بدء تسجيل صوتي',
      stopRecording: 'إيقاف التسجيل والمتابعة',
      recordingLive: 'جاري التسجيل الصوتي الآن...',
      recordingPermissionError:
        'تعذّر الوصول إلى الميكروفون. امنح المتصفح صلاحية التسجيل أو ارفع ملفاً صوتياً جاهزاً.',
      recentTitle: 'أحدث جلسات التفريغ',
      viewAllHistory: 'عرض كل السجل',
      noRecentTitle: 'لا توجد جلسات تفريغ سابقة بعد',
      noRecentDesc: 'ابدأ برفع أول تسجيل لمحاضرة وستُحفظ جلساتك هنا تلقائياً للرجوع إليها في أي وقت.',
      supportedFormatsTitle: 'الصيغ الصوتية المدعومة',
      supportedFormatsNote:
        'تُفكّ جميع هذه الصيغ محلياً في متصفحك وتُضبط على تردد 16 كيلوهرتز أحادي القناة لأعلى دقة تفريغ.',
    },
    upload: {
      pageTitle: 'تفريغ محاضرة جديدة',
      pageSubtitle: 'ارفع ملف التسجيل الصوتي، اختر المحرّك ولغة الصوت، ثم ابدأ التفريغ.',
      dropTitle: 'اسحب الملف الصوتي وأفلته هنا',
      dropSubtitle: 'أو اضغط لاختيار ملف من جهازك (MP3, WAV, M4A, AAC, OGG, FLAC, MP4)',
      browseBtn: 'استعراض الملفات',
      replaceBtn: 'تغيير الملف',
      removeBtn: 'إزالة',
      validationUnsupported:
        'صيغة هذا الملف غير مدعومة. اختر ملفاً صوتياً بصيغة MP3 أو WAV أو M4A أو AAC أو OGG أو FLAC أو MP4.',
      validationEmpty: 'الملف المختار فارغ (0 بايت). اختر تسجيلاً صوتياً سليماً.',
      fileMetaSize: 'الحجم',
      fileMetaFormat: 'الصيغة',
      fileMetaDuration: 'المدة',
      engineLabel: 'محرّك التفريغ',
      engineGroqTitle: 'الوضع السريع (Groq)',
      engineGroqBadge: 'الافتراضي · الأسرع والأدق',
      engineGroqDesc:
        'يستخدم whisper-large-v3-turbo عبر مفتاحك المجاني — دقة فائقة للعربية الفصحى والعامية والمصطلحات الإنجليزية.',
      engineOfflineTitle: 'الوضع بدون إنترنت (على الجهاز)',
      engineOfflineBadge: 'أبطأ وأقل دقة',
      engineOfflineDesc:
        'يعمل محلياً بالكامل داخل المتصفح (WebGPU / WASM) دون إرسال الصوت لأي خادم.',
      groqKeyReadyTitle: 'مفتاح Groq محفوظ في متصفحك',
      groqKeyReadyDesc: 'يُقسَّم التسجيل تلقائياً إلى أجزاء ~10 دقائق (<25 م.ب) وتُرفع بالتتابع.',
      groqKeyMissingTitle: 'مفتاح Groq المجاني غير مُضاف بعد',
      groqKeyMissingDesc: 'أنشئ مفتاحاً مجانياً خلال دقيقة واحفظه في صفحة الإعدادات لتشغيل الوضع السريع.',
      manageKeyBtn: 'إدارة المفتاح',
      addKeyBtn: 'إضافة مفتاح Groq',
      offlineArabicWarning:
        'ملاحظة للعربية: موديلا whisper-tiny و whisper-base ضعيفان مع اللغة العربية؛ لذا يُنصح بـ whisper-small (الافتراضي هنا) أو استخدام الوضع السريع (Groq).',
      offlineModelLabel: 'الموديل المحلي',
      audioLangLabel: 'لغة التسجيل الصوتي',
      audioLangIndependentNote:
        'لغة التسجيل مستقلة تماماً عن لغة الواجهة — يمكنك مثلاً تصفّح التطبيق بالعربية وتفريغ محاضرة إنجليزية.',
      startBtn: 'ابدأ التفريغ',
      newSessionBtn: 'تفريغ ملف جديد',
    },
    processing: {
      panelTitle: 'حالة المعالجة',
      statusIdle: 'في الانتظار',
      statusFileSelected: 'جاهز للبدء',
      statusDecoding: 'معالجة الصوت',
      statusDownloading: 'تنزيل الموديل',
      statusLoading: 'تجهيز الموديل',
      statusTranscribing: 'جاري التفريغ',
      statusFinalizing: 'إنهاء التفريغ',
      statusDone: 'مكتمل',
      statusCancelled: 'متوقف مؤقتاً',
      statusError: 'فشل',
      decodingTitle: 'جاري قراءة ومعالجة الملف الصوتي',
      decodingGroqNote:
        'فكّ التشفير إلى 16 كيلوهرتز أحادي القناة وتجهيز مقاطع WAV بطول ~10 دقائق (<25 م.ب).',
      decodingOfflineNote: 'فكّ التشفير إلى 16 كيلوهرتز أحادي القناة لتشغيله في العامل الخلفي.',
      downloadingTitle: 'جاري تنزيل الموديل المحلي لأول مرة',
      downloadingOnceNote: 'يحدث هذا التنزيل مرة واحدة فقط، وبعدها يعمل الموديل دون إنترنت.',
      loadingTitle: 'جاري تجهيز الموديل في الذاكرة',
      loadingNote: 'قد تستغرق تهيئة الموديل بضع ثوانٍ على الهواتف دون نسبة مئوية دقيقة.',
      transcribingGroqChunk: 'معالجة الجزء {current} من {total} عبر Groq',
      transcribingOfflineChunk: 'تفريغ المقطع {current} من {total} على جهازك',
      indeterminateNote: 'العملية جارية الآن — لا توجد نسبة مئوية دقيقة لهذه المرحلة.',
      elapsed: 'المنقضي',
      remaining: 'المتبقي التقديري',
      calculating: 'جاري الحساب...',
      speed: 'السرعة',
      cancelBtn: 'إيقاف مؤقت',
      resumeBtn: 'استئناف التفريغ',
      startOverBtn: 'البدء من جديد',
      cancelledTitle: 'تم إيقاف التفريغ مؤقتاً مع حفظ النص الناتج حتى الآن',
      cancelledDesc: 'يمكنك الاستئناف من حيث توقفت دون إعادة الأجزاء المكتملة، أو البدء من جديد.',
      stallNotice:
        'لا يزال العمل جارياً ولم يتجمّد التطبيق — هذا طبيعي مع الملفات الطويلة أثناء الرفع أو المعالجة.',
      keepOpenWarning:
        'تنبيه: أبقِ هذه الصفحة مفتوحة ولا تقفل شاشة الهاتف أثناء التفريغ لضمان عدم توقّف المعالجة.',
      completedStepsTitle: 'الخطوات المكتملة',
      chunkLabel: 'الجزء',
      chunkPending: 'في الانتظار',
      chunkUploading: 'جاري الرفع ({pct}%)',
      chunkTranscribing: 'جاري التفريغ...',
      chunkRateLimited: 'انتظار حد الطلبات...',
      chunkDone: 'مكتمل ✓',
      rateLimitBanner:
        'تم الوصول إلى حد الطلبات المؤقت في Groq (429) — سيُعاد إرسال الجزء {chunk} تلقائياً خلال {sec} ثانية.',
      retryNowBtn: 'إعادة المحاولة الآن',
      backendGroq: 'سحابة Groq',
      backendWebGpu: 'WebGPU السريع',
      backendWasm: 'WASM المكمّم',
      backendChecking: 'جاري الفحص...',
      modelChip: 'الموديل',
      backendChip: 'المعالج',
      webgpuFallbackNotice:
        'تعذّر تشغيل WebGPU على هذا الجهاز، فتحوّل التطبيق تلقائياً إلى معالج WASM لضمان استقرار التفريغ.',
      dismiss: 'حسناً',
    },
    player: {
      play: 'تشغيل',
      pause: 'إيقاف مؤقت',
      mute: 'كتم الصوت',
      unmute: 'إلغاء الكتم',
      speedLabel: 'سرعة التشغيل',
      volumeLabel: 'مستوى الصوت',
      noAudioAttached: 'ملف الصوت الأصلي غير مخزّن للجلسات القديمة — يمكنك إعادة إرفاقه للتشغيل المتزامن.',
      attachAudioBtn: 'إرفاق الملف الصوتي',
      seekToTimestamp: 'الانتقال إلى {time} في التسجيل',
    },
    editor: {
      titlePlaceholder: 'عنوان المحاضرة...',
      readMode: 'وضع القراءة',
      editMode: 'وضع التحرير',
      copyAll: 'نسخ الكل',
      downloadTxt: 'تنزيل TXT',
      exportBtn: 'تصدير',
      exportTxt: 'ملف نصي (.txt)',
      exportDocx: 'مستند Word (.docx)',
      exportPdf: 'مستند PDF للطباعة (.pdf)',
      searchPlaceholder: 'ابحث داخل النص...',
      searchMatches: '{count} نتيجة',
      noMatches: 'لا نتائج',
      fontSizeSmaller: 'تصغير الخط',
      fontSizeLarger: 'تكبير الخط',
      undo: 'تراجع',
      redo: 'إعادة',
      clearBtn: 'مسح النص',
      savedAuto: 'محفوظ تلقائياً',
      saving: 'جاري الحفظ...',
      unsaved: 'تغييرات غير محفوظة',
      liveStreaming: 'يُكتب النص مباشرةً...',
      wordsUnit: 'كلمة',
      emptyPlaceholder: 'سيظهر نص المحاضرة المنسّق هنا بمجرّد بدء التفريغ...',
      copiedToast: 'تم نسخ النص بالكامل إلى الحافظة.',
      copyFallbackToast: 'حدّد النص وانسخه يدوياً من المتصفح.',
      exportedTxtToast: 'تم تنزيل ملف TXT بصيغة UTF-8.',
      exportedDocxToast: 'تم إنشاء وتنزيل مستند Word (.docx).',
      exportedPdfToast: 'تم فتح نافذة حفظ PDF — اختر «حفظ كملف PDF».',
      clearedToast: 'تم مسح نص المحاضرة.',
      bidiHint: 'معالجة ذكية تلقائية للنصوص المختلطة (عربي + إنجليزي)',
      timestampsTitle: 'المقاطع الزمنية',
      toggleTimestamps: 'عرض التوقيت',
    },
    history: {
      pageTitle: 'سجل التفريغات',
      pageSubtitle: 'ارجع إلى جلسات التفريغ السابقة، عدّلها، انسخها أو صدّرها في أي وقت.',
      searchPlaceholder: 'ابحث باسم المحاضرة أو بكلمة داخل النص...',
      sortNewest: 'الأحدث أولاً',
      sortOldest: 'الأقدم أولاً',
      emptyTitle: 'سجل التفريغات فارغ حالياً',
      emptyDesc: 'كل محاضرة تقوم بتفريغها تُحفظ تلقائياً هنا في متصفحك.',
      emptyCta: 'ابدأ أول تفريغ الآن',
      noSearchResults: 'لا توجد جلسات تطابق عبارة البحث.',
      colFile: 'المحاضرة / الملف',
      colDate: 'التاريخ',
      colDuration: 'المدة',
      colFormat: 'الصيغة',
      colStatus: 'الحالة',
      colActions: 'الإجراءات',
      statusCompleted: 'مكتمل',
      statusCancelled: 'جزئي',
      openAction: 'فتح',
      editAction: 'تحرير',
      copyAction: 'نسخ',
      exportAction: 'تصدير',
      deleteAction: 'حذف',
      confirmDeleteTitle: 'تأكيد حذف التفريغ',
      confirmDeleteBody: 'هل أنت متأكد من حذف جلسة «{title}»؟ لا يمكن التراجع عن هذا الإجراء.',
      confirmDeleteBtn: 'نعم، احذف الجلسة',
      cancelDeleteBtn: 'إلغاء',
      deletedToast: 'تم حذف الجلسة من السجل.',
      loadError: 'تعذّر قراءة السجل من ذاكرة المتصفح.',
    },
    settings: {
      pageTitle: 'الإعدادات',
      pageSubtitle: 'اضبط مفتاح Groq API، وتفضيلات التفريغ، ومظهر الواجهة.',
      apiSectionTitle: 'إعداد مفتاح Groq API',
      apiSectionDesc:
        'يُستخدم مفتاحك الشخصي للاتصال المباشر بخدمة Groq لتفريغ المحاضرات بسرعة فائقة ودقة عالية.',
      apiKeyLabel: 'مفتاح Groq API',
      apiKeyPlaceholder: 'gsk_...',
      showKey: 'إظهار',
      hideKey: 'إخفاء',
      saveKeyBtn: 'حفظ المفتاح',
      updateKeyBtn: 'تحديث المفتاح',
      deleteKeyBtn: 'حذف المفتاح',
      testConnBtn: 'اختبار الاتصال',
      testingConn: 'جاري الاختبار...',
      testConnSuccess: 'الاتصال بخادم Groq ناجح والمفتاح صالح ✓',
      testConnInvalid: 'المفتاح غير صالح أو منتهي الصلاحية (401). تحقّق منه وأعد المحاولة.',
      testConnFailed: 'تعذّر الوصول إلى خادم Groq (انقطاع شبكة أو حجب CORS من المتصفح).',
      savedKeyLabel: 'المفتاح المحفوظ حالياً',
      keySavedToast: 'تم حفظ مفتاح Groq في متصفحك بنجاح.',
      keyDeletedToast: 'تم حذف مفتاح Groq من جهازك.',
      keyEmptyError: 'الصق مفتاح Groq API أولاً قبل الحفظ.',
      groqStepsTitle: 'خطوات إنشاء مفتاح مجاني من Groq',
      groqStep1Before: 'افتح صفحة المفاتيح في Groq عبر',
      groqStep1After: 'وسجّل الدخول مجاناً بحساب Google أو GitHub.',
      groqStep2: 'اضغط Create API Key، اختر اسماً (مثل tafreegh) وانسخ المفتاح الذي يبدأ بـ gsk_.',
      groqStep3: 'الصق المفتاح في الحقل أدناه ثم اضغط «حفظ المفتاح» واختبر الاتصال.',
      privacyNoteTitle: 'الخصوصية وتخزين المفتاح',
      privacyNoteBody:
        'يُحفظ المفتاح في localStorage داخل متصفحك فقط ولا يُضمَّن أبداً في الشيفرة أو يُرسل لخادم وسيط. في الوضع السريع تُرسل مقاطع الصوت إلى خادم Groq للتفريغ؛ وفي الوضع بدون إنترنت يبقى الصوت 100% على جهازك.',
      prefsSectionTitle: 'تفضيلات التفريغ',
      prefsSectionDesc: 'اختر المحرّك الافتراضي ولغة التسجيل الصوتي وخيارات التوقيت.',
      defaultEngineLabel: 'محرّك التفريغ الافتراضي',
      defaultAudioLangLabel: 'لغة التسجيل الصوتي الافتراضية',
      defaultOfflineModelLabel: 'الموديل الافتراضي للوضع بدون إنترنت',
      timestampsPrefLabel: 'تضمين الطوابع الزمنية للمقاطع',
      timestampsPrefDesc:
        'عند تفعيلها يُرجع Groq والوضع المحلي توقيت كل جملة لتتمكّن من النقر على أي توقيت والانتقال إليه في مشغّل الصوت.',
      appearanceSectionTitle: 'المظهر واللغة',
      appearanceSectionDesc: 'تحكّم في المظهر ولغة الواجهة وحجم خط النص المفرَّغ.',
      themeLabel: 'سمة الواجهة',
      themeDark: 'داكن (الافتراضي)',
      themeLight: 'فاتح',
      uiLangLabel: 'لغة الواجهة',
      uiLangAr: 'العربية (RTL)',
      uiLangEn: 'English (LTR)',
      fontSizeLabel: 'حجم خط النص المفرَّغ',
      fontSizes: {
        sm: 'صغير',
        md: 'متوسط',
        lg: 'كبير',
        xl: 'كبير جداً',
      },
    },
    errors: {
      reasonLabel: 'السبب المحتمل',
      fixLabel: 'الحل المقترح',
      retryBtn: 'إعادة المحاولة',
      openSettingsBtn: 'فتح إعدادات مفتاح Groq',
      switchOfflineBtn: 'التحويل إلى الوضع بدون إنترنت',
      copyTechBtn: 'نسخ التفاصيل التقنية',
      copiedTechBtn: 'تم النسخ ✓',
    },
    installHint: {
      textBefore: 'لتثبيت تفريغ على شاشة آيفون: اضغط زر',
      share: 'مشاركة (Share)',
      middle: 'ثم اختر',
      addHome: 'إضافة إلى الشاشة الرئيسية',
      dismiss: 'إخفاء',
    },
    welcomeModal: {
      greetingBadge: 'أهلاً بك في تفريغ',
      heading: 'تم تطوير هذا التطبيق بواسطة أحمد',
      developerCredit: 'Created with ❤️ by Ahmed · صُنع بشغف لتسهيل المذاكرة',
      developerSubtitle: 'تم تطوير هذا التطبيق بواسطة أحمد',
      personalMessage:
        'طوّرت هذا التطبيق ليجعل تفريغ المحاضرات والتسجيلات الصوتية أسرع وأسهل، مع الحفاظ على الكلمات العربية والمصطلحات الإنجليزية بوضوح دون تعقيد.',
      followHeading: 'تابعني على منصات التواصل',
      getStartedBtn: 'ابدأ الاستخدام',
      closeAria: 'إغلاق نافذة الترحيب',
    },
    footer: {
      developedWithLove: 'تم التطوير بـ ❤️ بواسطة أحمد',
      aboutDeveloper: 'عن المطوّر',
      copyright: 'جميع الحقوق محفوظة',
    },
  },
  en: {
    appName: 'Tafreegh',
    appTagline: 'AI Lecture Transcription Workspace',
    nav: {
      home: 'Home',
      transcribe: 'Transcribe',
      history: 'History',
      settings: 'Settings',
      openMenu: 'Open navigation menu',
      closeMenu: 'Close menu',
      apiKeyReady: 'Groq Key Active',
      apiKeyMissing: 'Add Groq Key',
      switchLang: 'العربية',
      switchThemeLight: 'Light mode',
      switchThemeDark: 'Dark mode',
    },
    home: {
      badge: 'High-accuracy Arabic & English lecture transcription',
      welcomeTitle: 'Turn lecture recordings into clean, readable transcripts',
      welcomeDesc:
        'Upload an audio recording or record directly in the browser to get accurate, properly formatted transcripts that preserve mixed Arabic and English terminology.',
      uploadCta: 'Upload Audio',
      recordCta: 'Start Recording',
      stopRecording: 'Stop & Use Recording',
      recordingLive: 'Recording audio live...',
      recordingPermissionError:
        'Could not access the microphone. Allow microphone permission or upload an audio file instead.',
      recentTitle: 'Recent Transcriptions',
      viewAllHistory: 'View all history',
      noRecentTitle: 'No transcription sessions yet',
      noRecentDesc: 'Upload your first lecture recording and your completed transcripts will appear here automatically.',
      supportedFormatsTitle: 'Supported Audio Formats',
      supportedFormatsNote:
        'Decoded client-side at 16 kHz mono for optimal Whisper speech recognition accuracy.',
    },
    upload: {
      pageTitle: 'New Transcription',
      pageSubtitle: 'Upload your lecture audio, choose your engine and spoken language, and start.',
      dropTitle: 'Drag and drop your audio file here',
      dropSubtitle: 'Or click to browse files (MP3, WAV, M4A, AAC, OGG, FLAC, MP4)',
      browseBtn: 'Browse Files',
      replaceBtn: 'Replace File',
      removeBtn: 'Remove',
      validationUnsupported:
        'Unsupported file format. Please choose an MP3, WAV, M4A, AAC, OGG, FLAC, or MP4 audio file.',
      validationEmpty: 'The selected file is empty (0 bytes). Please choose a valid audio recording.',
      fileMetaSize: 'Size',
      fileMetaFormat: 'Format',
      fileMetaDuration: 'Duration',
      engineLabel: 'Transcription Engine',
      engineGroqTitle: 'Fast Mode (Groq)',
      engineGroqBadge: 'Default · Fastest & Most Accurate',
      engineGroqDesc:
        'Powered by whisper-large-v3-turbo with your free API key — ideal for Arabic, dialects, and mixed technical terms.',
      engineOfflineTitle: 'Offline Mode (On-Device)',
      engineOfflineBadge: 'Slower & Less Accurate',
      engineOfflineDesc:
        'Runs 100% locally in your browser (WebGPU / WASM) without uploading audio anywhere.',
      groqKeyReadyTitle: 'Groq API key saved in this browser',
      groqKeyReadyDesc: 'Audio is split into ~10-minute WAV chunks (<25 MB) and uploaded sequentially.',
      groqKeyMissingTitle: 'Groq API key not configured yet',
      groqKeyMissingDesc: 'Create a free key in one minute and save it in Settings to use Fast Mode.',
      manageKeyBtn: 'Manage Key',
      addKeyBtn: 'Add Groq Key',
      offlineArabicWarning:
        'Arabic accuracy note: whisper-tiny and whisper-base are poor for Arabic. Use whisper-small (default here) or switch to Fast Mode (Groq) for best results.',
      offlineModelLabel: 'On-Device Model',
      audioLangLabel: 'Audio Spoken Language',
      audioLangIndependentNote:
        'Independent of the interface language — e.g. use English UI while transcribing an Arabic lecture.',
      startBtn: 'Start Transcription',
      newSessionBtn: 'Transcribe Another File',
    },
    processing: {
      panelTitle: 'Processing Status',
      statusIdle: 'Waiting',
      statusFileSelected: 'Ready to Start',
      statusDecoding: 'Processing Audio',
      statusDownloading: 'Downloading Model',
      statusLoading: 'Loading Model',
      statusTranscribing: 'Transcribing',
      statusFinalizing: 'Finalizing',
      statusDone: 'Completed',
      statusCancelled: 'Paused',
      statusError: 'Failed',
      decodingTitle: 'Decoding & preparing audio file',
      decodingGroqNote:
        'Converting to 16 kHz mono and preparing ~10-minute WAV chunks safely under 25 MB.',
      decodingOfflineNote: 'Converting to 16 kHz mono Float32 for the local Web Worker.',
      downloadingTitle: 'Downloading on-device model (first use only)',
      downloadingOnceNote: 'Cached in your browser after first download so future runs work offline.',
      loadingTitle: 'Loading model into memory',
      loadingNote: 'Initializing model weights can take several seconds on mobile devices.',
      transcribingGroqChunk: 'Processing part {current} of {total} via Groq',
      transcribingOfflineChunk: 'Transcribing segment {current} of {total} on device',
      indeterminateNote: 'Working — exact percentage is not reported during this step.',
      elapsed: 'Elapsed',
      remaining: 'Est. remaining',
      calculating: 'Calculating...',
      speed: 'Speed',
      cancelBtn: 'Pause / Cancel',
      resumeBtn: 'Resume Transcription',
      startOverBtn: 'Start Over',
      cancelledTitle: 'Transcription paused — partial transcript preserved',
      cancelledDesc: 'Resume right where you left off without redoing completed chunks, or start over.',
      stallNotice:
        'Still working — this is normal for long files while uploading or running inference.',
      keepOpenWarning:
        'Keep this tab open and avoid locking your phone screen while transcribing.',
      completedStepsTitle: 'Completed Steps',
      chunkLabel: 'Part',
      chunkPending: 'Queued',
      chunkUploading: 'Uploading ({pct}%)',
      chunkTranscribing: 'Transcribing...',
      chunkRateLimited: 'Waiting on rate limit...',
      chunkDone: 'Done ✓',
      rateLimitBanner:
        'Groq rate limit reached (429) — automatically retrying part {chunk} in {sec}s.',
      retryNowBtn: 'Retry Now',
      backendGroq: 'Groq Cloud',
      backendWebGpu: 'WebGPU',
      backendWasm: 'WASM (Quantized)',
      backendChecking: 'Detecting...',
      modelChip: 'Model',
      backendChip: 'Backend',
      webgpuFallbackNotice:
        'WebGPU was unavailable or failed on this device, so the app fell back to quantized WASM automatically.',
      dismiss: 'Got it',
    },
    player: {
      play: 'Play',
      pause: 'Pause',
      mute: 'Mute',
      unmute: 'Unmute',
      speedLabel: 'Playback speed',
      volumeLabel: 'Volume',
      noAudioAttached: 'Audio file is not stored for past sessions — re-attach the file to play along.',
      attachAudioBtn: 'Attach Audio',
      seekToTimestamp: 'Jump to {time}',
    },
    editor: {
      titlePlaceholder: 'Lecture title...',
      readMode: 'Read View',
      editMode: 'Edit Mode',
      copyAll: 'Copy All',
      downloadTxt: 'Download TXT',
      exportBtn: 'Export',
      exportTxt: 'Plain Text (.txt)',
      exportDocx: 'Word Document (.docx)',
      exportPdf: 'Print / Save PDF (.pdf)',
      searchPlaceholder: 'Search inside transcript...',
      searchMatches: '{count} matches',
      noMatches: 'No matches',
      fontSizeSmaller: 'Decrease font size',
      fontSizeLarger: 'Increase font size',
      undo: 'Undo',
      redo: 'Redo',
      clearBtn: 'Clear',
      savedAuto: 'Auto-saved',
      saving: 'Saving...',
      unsaved: 'Unsaved changes',
      liveStreaming: 'Streaming live...',
      wordsUnit: 'words',
      emptyPlaceholder: 'Your formatted lecture transcript will appear here...',
      copiedToast: 'Full transcript copied to clipboard.',
      copyFallbackToast: 'Select the text and copy manually.',
      exportedTxtToast: 'Downloaded UTF-8 .txt transcript.',
      exportedDocxToast: 'Generated and downloaded Word (.docx) document.',
      exportedPdfToast: 'Opened PDF print sheet — choose "Save as PDF".',
      clearedToast: 'Transcript cleared.',
      bidiHint: 'Bidirectional Arabic + English isolation active',
      timestampsTitle: 'Timestamped Segments',
      toggleTimestamps: 'Timestamps',
    },
    history: {
      pageTitle: 'Transcription History',
      pageSubtitle: 'Open, edit, copy, export, or manage your previous lecture sessions.',
      searchPlaceholder: 'Search by lecture name or transcript text...',
      sortNewest: 'Newest first',
      sortOldest: 'Oldest first',
      emptyTitle: 'No saved transcriptions yet',
      emptyDesc: 'Every lecture you transcribe is automatically saved in your browser.',
      emptyCta: 'Start a Transcription',
      noSearchResults: 'No sessions match your search query.',
      colFile: 'Lecture / File',
      colDate: 'Date',
      colDuration: 'Duration',
      colFormat: 'Format',
      colStatus: 'Status',
      colActions: 'Actions',
      statusCompleted: 'Completed',
      statusCancelled: 'Partial',
      openAction: 'Open',
      editAction: 'Edit',
      copyAction: 'Copy',
      exportAction: 'Export',
      deleteAction: 'Delete',
      confirmDeleteTitle: 'Delete Transcription',
      confirmDeleteBody: 'Are you sure you want to permanently delete "{title}"?',
      confirmDeleteBtn: 'Delete Session',
      cancelDeleteBtn: 'Cancel',
      deletedToast: 'Session deleted from history.',
      loadError: 'Failed to read saved history from browser storage.',
    },
    settings: {
      pageTitle: 'Settings',
      pageSubtitle: 'Configure your Groq API key, transcription preferences, and workspace appearance.',
      apiSectionTitle: 'API Configuration (Groq)',
      apiSectionDesc:
        'Paste your personal Groq API key for fast cloud transcription with whisper-large-v3-turbo.',
      apiKeyLabel: 'Groq API Key',
      apiKeyPlaceholder: 'gsk_...',
      showKey: 'Show',
      hideKey: 'Hide',
      saveKeyBtn: 'Save Key',
      updateKeyBtn: 'Update Key',
      deleteKeyBtn: 'Delete Key',
      testConnBtn: 'Test Connection',
      testingConn: 'Testing...',
      testConnSuccess: 'Connected to Groq successfully — API key is valid ✓',
      testConnInvalid: 'API key was rejected (401). Check your key and try again.',
      testConnFailed: 'Could not reach Groq API (network offline or CORS blocked).',
      savedKeyLabel: 'Currently stored key',
      keySavedToast: 'Groq API key saved locally in your browser.',
      keyDeletedToast: 'Groq API key removed from this browser.',
      keyEmptyError: 'Please paste a Groq API key before saving.',
      groqStepsTitle: 'How to create a free Groq API key',
      groqStep1Before: 'Visit the Groq console at',
      groqStep1After: 'and sign in free with Google or GitHub.',
      groqStep2: 'Click Create API Key, give it a name (e.g. tafreegh), and copy the gsk_ key.',
      groqStep3: 'Paste the key below, click Save Key, and run Test Connection.',
      privacyNoteTitle: 'Privacy & Key Storage',
      privacyNoteBody:
        'Your key is stored strictly in your browser localStorage — never hardcoded or sent to any third-party backend. In Fast Mode, audio chunks are sent directly to Groq; in Offline Mode, audio never leaves your device.',
      prefsSectionTitle: 'Transcription Preferences',
      prefsSectionDesc: 'Choose default engine, spoken lecture language, and timestamp output.',
      defaultEngineLabel: 'Default Engine',
      defaultAudioLangLabel: 'Default Audio Language',
      defaultOfflineModelLabel: 'Default Offline Model',
      timestampsPrefLabel: 'Include timestamps when available',
      timestampsPrefDesc:
        'Requests real segment timestamps so you can click any timestamp to jump straight to that moment in the audio player.',
      appearanceSectionTitle: 'Appearance & Interface',
      appearanceSectionDesc: 'Customize theme, interface language, and default reading size.',
      themeLabel: 'Theme',
      themeDark: 'Dark (Default)',
      themeLight: 'Light',
      uiLangLabel: 'Interface Language',
      uiLangAr: 'العربية (RTL)',
      uiLangEn: 'English (LTR)',
      fontSizeLabel: 'Default Transcript Font Size',
      fontSizes: {
        sm: 'Small',
        md: 'Medium',
        lg: 'Large',
        xl: 'Extra Large',
      },
    },
    errors: {
      reasonLabel: 'Likely cause',
      fixLabel: 'What you can do',
      retryBtn: 'Retry',
      openSettingsBtn: 'Open Groq API Settings',
      switchOfflineBtn: 'Switch to Offline Mode',
      copyTechBtn: 'Copy Technical Details',
      copiedTechBtn: 'Copied ✓',
    },
    installHint: {
      textBefore: 'Install Tafreegh on iPhone: tap',
      share: 'Share',
      middle: 'then choose',
      addHome: 'Add to Home Screen',
      dismiss: 'Dismiss',
    },
    welcomeModal: {
      greetingBadge: 'Welcome to Tafreegh',
      heading: 'Developed by Ahmed',
      developerCredit: 'Created with ❤️ by Ahmed',
      developerSubtitle: 'Developed by Ahmed',
      personalMessage:
        'I built this app to make turning lecture recordings into clean, readable transcripts fast and effortless — keeping mixed Arabic and English terminology intact.',
      followHeading: 'Follow me on social media',
      getStartedBtn: 'Get Started',
      closeAria: 'Close welcome dialog',
    },
    footer: {
      developedWithLove: 'Developed with ❤️ by Ahmed',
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
