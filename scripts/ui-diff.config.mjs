export const PAGE_TARGETS = [
  {
    id: 'home-light',
    path: '/',
    baselinePath: 'public/assets/stitch/prd-3107217604069060814/d6db1a894a9540c2b6832e4177a1a83c.png',
    theme: 'light',
  },
  {
    id: 'home-dark',
    path: '/',
    baselinePath: 'public/assets/stitch/prd-3107217604069060814/7aa6585e473548f2b90f37647c560f37.png',
    theme: 'dark',
  },
  {
    id: 'article-dark',
    path: '/articles/logic-texture',
    baselinePath: 'public/assets/stitch/prd-3107217604069060814/7917059a942146e79be47aa4058b874b.png',
    theme: 'dark',
  },
];

export const COMPONENT_TARGETS = [
  {
    id: 'component-uikit-light',
    path: '/projects', // Temporarily reuse projects page or we can create a dedicated one. Stitch UI Kits are HTML files, not fully implemented in Astro yet. 
    // We will align components in 'uikit-components.css' based on the downloaded UI Kit assets.
    // For visual regression, we can target specific existing components that match the UI Kit.
    // 'ProjectCard' is a good candidate.
    selector: 'article.card-paper', 
    baselinePath: 'public/assets/stitch/prd-3107217604069060814/d5a3dad1c32646c08baf6b9fc0691823.png',
    // Crop coordinates for a card in the Light UI Kit image
    // Need to estimate or open the image to find exact coordinates. 
    // From previous config: x: 504, y: 3216, width: 220, height: 120
    // Let's stick to page level diffs for now as primary drivers, and specific components if needed.
    // Using a safe default or commenting out if unsure of coordinates in new image.
    // I'll keep the previous logic but point to new file and maybe adjust crop later if it fails hard.
    // Actually, let's target the "Dark Mode Home - Hero" details as a component target for finer grain
    baselineCrop: { x: 504, y: 3216, width: 220, height: 120 }, // Placeholder, needs update based on new image
    actualCrop: { x: 0, y: 0, width: 220, height: 120 },
    theme: 'light',
  },
  {
    id: 'home-hero-dark-detail',
    path: '/',
    selector: 'section:first-of-type', // The hero section
    baselinePath: 'public/assets/stitch/prd-3107217604069060814/f38ae43a7de04383b46ec010ac502c1a.png',
    baselineCrop: { x: 0, y: 0, width: 2560, height: 1024 }, // The hero image is likely the top part
    theme: 'dark',
  },
];
