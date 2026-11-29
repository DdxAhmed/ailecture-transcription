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
  ariaLabelAr: string;
  ariaLabelEn: string;
  /** Backwards-compatible default ariaLabel */
  ariaLabel: string;
}

export interface SiteConfig {
  authorName: string;
  footerArabicText: string;
  footerEnglishText: string;
  socials: SocialLink[];
}

/**
 * Unified developer identity ("DdxAhmed") and configurable social links.
 * Any entry with an empty `url` ("") is hidden automatically.
 */
export const siteConfig: SiteConfig = {
  authorName: 'DdxAhmed',
  footerArabicText: 'تم التطوير بواسطة DdxAhmed',
  footerEnglishText: 'Developed by DdxAhmed',
  socials: [
    {
      name: 'Facebook',
      url: 'https://www.facebook.com/share/19KjrpmZSB/',
      icon: 'facebook',
      ariaLabelAr: 'حساب DdxAhmed على Facebook',
      ariaLabelEn: 'DdxAhmed on Facebook',
      ariaLabel: 'DdxAhmed on Facebook',
    },
    {
      name: 'Instagram',
      url: 'https://www.instagram.com/ddxahmed.dev?igsh=Y3BiaW43aXd1cDR2',
      icon: 'instagram',
      ariaLabelAr: 'حساب DdxAhmed على Instagram',
      ariaLabelEn: 'DdxAhmed on Instagram',
      ariaLabel: 'DdxAhmed on Instagram',
    },
    {
      name: 'LinkedIn',
      url: 'https://www.linkedin.com/in/ahmed-salmona/',
      icon: 'linkedin',
      ariaLabelAr: 'حساب DdxAhmed على LinkedIn',
      ariaLabelEn: 'DdxAhmed on LinkedIn',
      ariaLabel: 'DdxAhmed on LinkedIn',
    },
    {
      name: 'TikTok',
      url: 'https://www.tiktok.com/@ddxahmed.dev?_r=1&_t=ZS-98IUsT8BImH',
      icon: 'tiktok',
      ariaLabelAr: 'حساب DdxAhmed على TikTok',
      ariaLabelEn: 'DdxAhmed on TikTok',
      ariaLabel: 'DdxAhmed on TikTok',
    },
    {
      name: 'YouTube',
      url: 'https://youtube.com/@ddxahmed?si=_ZfTwBgYa4rjd7mx',
      icon: 'youtube',
      ariaLabelAr: 'قناة DdxAhmed على YouTube',
      ariaLabelEn: 'DdxAhmed on YouTube',
      ariaLabel: 'DdxAhmed on YouTube',
    },
    {
      name: 'GitHub',
      url: 'https://github.com/DdxAhmed',
      icon: 'github',
      ariaLabelAr: 'حساب DdxAhmed على GitHub',
      ariaLabelEn: 'DdxAhmed on GitHub',
      ariaLabel: 'DdxAhmed on GitHub',
    },
    {
      name: 'X',
      url: '',
      icon: 'x',
      ariaLabelAr: 'حساب DdxAhmed على X',
      ariaLabelEn: 'DdxAhmed on X',
      ariaLabel: 'DdxAhmed on X',
    },
    {
      name: 'Telegram',
      url: '',
      icon: 'telegram',
      ariaLabelAr: 'تواصل مع DdxAhmed عبر Telegram',
      ariaLabelEn: 'Contact DdxAhmed on Telegram',
      ariaLabel: 'Contact DdxAhmed on Telegram',
    },
    {
      name: 'WhatsApp',
      url: '',
      icon: 'whatsapp',
      ariaLabelAr: 'تواصل مع DdxAhmed عبر WhatsApp',
      ariaLabelEn: 'Contact DdxAhmed on WhatsApp',
      ariaLabel: 'Contact DdxAhmed on WhatsApp',
    },
  ],
};
