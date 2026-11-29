export type SocialIconName =
  | 'facebook'
  | 'instagram'
  | 'linkedin'
  | 'tiktok'
  | 'youtube'
  | 'github'
  | 'x'
  | 'telegram'
  | 'whatsapp';

export interface SocialLink {
  name: string;
  url: string;
  icon: SocialIconName;
  ariaLabel: string;
}

export interface SiteConfig {
  authorName: string;
  footerArabicText: string;
  footerEnglishText: string;
  socials: SocialLink[];
}

/**
 * إعدادات المؤلف وروابط الحسابات الاجتماعية في التذييل.
 * عدّل أي رابط هنا من مكان واحد؛ وأي عنصر يُترك رابطه فارغاً ("") سيُخفى تلقائياً من الواجهة.
 */
export const siteConfig: SiteConfig = {
  authorName: 'DdxAhmed',
  footerArabicText: 'تم التطوير بواسطة DdxAhmed',
  footerEnglishText: 'Built by DdxAhmed',
  socials: [
    {
      name: 'Facebook',
      url: 'https://www.facebook.com/share/19KjrpmZSB/',
      icon: 'facebook',
      ariaLabel: 'حساب DdxAhmed على Facebook',
    },
    {
      name: 'Instagram',
      url: 'https://www.instagram.com/ddxahmed.dev?igsh=Y3BiaW43aXd1cDR2',
      icon: 'instagram',
      ariaLabel: 'حساب DdxAhmed على Instagram',
    },
    {
      name: 'LinkedIn',
      url: 'https://www.linkedin.com/in/ahmed-salmona/',
      icon: 'linkedin',
      ariaLabel: 'حساب DdxAhmed على LinkedIn',
    },
    {
      name: 'TikTok',
      url: 'https://www.tiktok.com/@ddxahmed.dev?_r=1&_t=ZS-98IUsT8BImH',
      icon: 'tiktok',
      ariaLabel: 'حساب DdxAhmed على TikTok',
    },
    {
      name: 'YouTube',
      url: 'https://youtube.com/@ddxahmed?si=_ZfTwBgYa4rjd7mx',
      icon: 'youtube',
      ariaLabel: 'قناة DdxAhmed على YouTube',
    },
    // روابط اختيارية: أضف الرابط في أي وقت لتظهر الأيقونة تلقائياً
    {
      name: 'GitHub',
      url: '',
      icon: 'github',
      ariaLabel: 'حساب DdxAhmed على GitHub',
    },
    {
      name: 'X',
      url: '',
      icon: 'x',
      ariaLabel: 'حساب DdxAhmed على X',
    },
    {
      name: 'Telegram',
      url: '',
      icon: 'telegram',
      ariaLabel: 'تواصل مع DdxAhmed عبر Telegram',
    },
    {
      name: 'WhatsApp',
      url: '',
      icon: 'whatsapp',
      ariaLabel: 'تواصل مع DdxAhmed عبر WhatsApp',
    },
  ],
};
