export const HERO_BACKGROUND_VARIANTS = [
  { key: "desktop", label: "Desktop", description: "1280px and wider", recommended: "1774 x 887 px (2:1)" },
  { key: "tabletLandscape", label: "Tablet landscape", description: "1024-1279px", recommended: "2732 x 2048 px (4:3)" },
  { key: "tabletPortrait", label: "Tablet portrait", description: "600-1023px", recommended: "1448 x 1086 px (4:3)" },
  { key: "mobile", label: "Mobile", description: "Under 600px", recommended: "863 x 1823 px (about 1:2.1)" },
] as const;

export type HeroBackgroundVariant = (typeof HERO_BACKGROUND_VARIANTS)[number]["key"];

export interface HeroBackgroundAsset {
  url: string;
  width: number;
  height: number;
}

export type HeroBackgrounds = Record<HeroBackgroundVariant, HeroBackgroundAsset>;

export const DEFAULT_HERO_BACKGROUNDS: HeroBackgrounds = {
  desktop: { url: "/hero-bg.webp", width: 1774, height: 887 },
  tabletLandscape: { url: "/hero-tablet-landscape-bg.webp", width: 2732, height: 2048 },
  tabletPortrait: { url: "/hero-tablet-bg.webp", width: 1448, height: 1086 },
  mobile: { url: "/hero-mobile-bg.webp", width: 863, height: 1823 },
};
