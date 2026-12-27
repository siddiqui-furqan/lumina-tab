// Unified Wallpaper Metadata, Capabilities & Reviewed Visual Presets for Lumina Tab.
// Single source of truth for all built-in wallpapers and safe defaults for custom wallpapers.
// Pure, DOM-free module so it runs in both Chrome MV3 pages and Node unit tests.

export const CLOCK_STYLES = ['auto', 'depth', 'normal'];
export const CLOCK_COLOR_MODES = ['auto', 'light', 'dark', 'custom'];
export const TEXT_TREATMENTS = ['auto', 'none', 'soft', 'strong'];

/**
 * Capability matrix helper for a wallpaper entry.
 * Never claims depth support unless an actual foreground/mask asset exists on a static image.
 */
export function buildCapabilities({ kind = 'photo', hasDepth = false, hasRawDepth = false, hasFraming = false } = {}) {
  const isStatic = kind === 'photo';
  const depthAllowed = isStatic && !!hasDepth;
  const supportedClockStyles = depthAllowed ? ['auto', 'depth', 'normal'] : ['auto', 'normal'];
  const supportedDepthControls = depthAllowed
    ? (hasRawDepth ? ['strength', 'threshold', 'softness'] : ['strength'])
    : [];
  const depthReason = depthAllowed
    ? ''
    : kind === 'video'
      ? 'Depth Clock is unavailable for video wallpapers (no foreground mask).'
      : kind === 'animated'
        ? 'Depth Clock is unavailable for animated GIF/WebP wallpapers (no foreground mask).'
        : kind === 'html'
          ? 'Depth Clock is unavailable for HTML live wallpapers.'
          : 'This image has no foreground cut-out. Create a depth version in 3D Wallpaper Engine to enable Depth Clock.';

  return {
    assetType: kind,
    hasDepth: depthAllowed,
    supportedClockStyles,
    supportedDepthControls,
    supportsFraming: isStatic && hasFraming,
    supportsColorAnalysis: kind === 'photo' || kind === 'animated' || kind === 'video',
    depthReason,
  };
}

function entry(def) {
  const kind = def.kind || 'photo';
  const hasDepth = kind === 'photo' && !!(def.fg || def.mask);
  const capabilities = buildCapabilities({ kind, hasDepth, hasFraming: false });
  const preset = {
    clockStyle: def.recommendedClockStyle || (hasDepth ? 'depth' : 'normal'),
    clockColor: def.recommendedClockColor || 'auto',
    clockCustom: def.recommendedClockCustom || '#ffb36b',
    clockTop: def.clockTop ?? 14,
    clockLeft: def.clockLeft ?? 0,
    clockScale: def.clockScale ?? 100,
    clockWeight: def.clockWeight ?? 400,
    clockFade: def.clockFade ?? 0,
    depthStrength: hasDepth ? (def.depthStrength ?? 100) : 100,
    clockTreatment: def.recommendedTextTreatment || 'auto',
    wallBlur: def.wallBlur ?? 0,
  };
  return {
    id: def.id,
    name: def.name,
    description: def.description || '',
    collection: def.collection || 'regular',
    kind,
    builtin: true,
    legacy: !!def.legacy,
    bg: def.bg,
    fg: def.fg || null,
    mask: def.mask || null,
    thumb: def.thumb,
    // Keep top-level clockTop / clockFade aliases for backward compatibility with existing callers.
    clockTop: preset.clockTop,
    clockFade: preset.clockFade,
    recommendedClockStyle: preset.clockStyle,
    supportedClockStyles: capabilities.supportedClockStyles,
    clockColorStrategy: def.clockColorStrategy || 'auto-contrast',
    recommendedTextColor: def.recommendedTextColor || 'auto',
    recommendedTextTreatment: preset.clockTreatment,
    depthMaskAvailable: hasDepth,
    foregroundAsset: def.fg || null,
    supportedDepthControls: capabilities.supportedDepthControls,
    recommendedClockPosition: { top: preset.clockTop, left: preset.clockLeft, scale: preset.clockScale },
    capabilities,
    preset,
  };
}

// Luminance/variance values were measured directly from each wallpaper's clock band (x: 20–80%, y: 8–52%).
export const LUMINA_BUILTINS = {
  'lumina-cerro': entry({
    id: 'lumina-cerro',
    name: 'Cerro Torre',
    description: 'Granite spires beneath crisp alpine skies',
    collection: 'regular',
    bg: 'assets/lumina-cerro.jpg',
    fg: 'assets/lumina-cerro-fg.webp',
    thumb: 'assets/lumina-cerro-thumb.jpg',
    clockTop: 15,
    clockFade: 10,
    clockScale: 100,
    depthStrength: 100,
    recommendedClockStyle: 'depth',
    recommendedClockColor: 'auto',
    recommendedTextColor: 'auto', // bright sky (lum 0.619, std 0.105)
    recommendedTextTreatment: 'soft',
  }),
  'lumina-solstice': entry({
    id: 'lumina-solstice',
    name: 'Desert Solstice',
    description: 'Twilight rock cairns framed by a warm coral sun',
    collection: 'regular',
    bg: 'assets/lumina-solstice.jpg',
    fg: 'assets/lumina-solstice-fg.webp',
    thumb: 'assets/lumina-solstice-thumb.jpg',
    clockTop: 16,
    clockFade: 0,
    depthStrength: 100,
    recommendedClockStyle: 'depth',
    recommendedClockColor: 'auto',
    recommendedTextColor: 'light', // twilight coral sky (lum 0.441, std 0.187)
    recommendedTextTreatment: 'soft',
  }),
  'lumina-lofoten': entry({
    id: 'lumina-lofoten',
    name: 'Lofoten Fjord',
    description: 'Layered Nordic ridges under sunlit slate clouds',
    collection: 'regular',
    bg: 'assets/lumina-lofoten.jpg',
    fg: 'assets/lumina-lofoten-fg.webp',
    thumb: 'assets/lumina-lofoten-thumb.jpg',
    clockTop: 14,
    clockFade: 10,
    depthStrength: 100,
    recommendedClockStyle: 'depth',
    recommendedClockColor: 'auto',
    recommendedTextColor: 'auto', // calm slate clouds (lum 0.550, std 0.057)
    recommendedTextTreatment: 'none',
  }),
  'lumina-alpine-night': entry({
    id: 'lumina-alpine-night',
    name: 'Alpine Night',
    description: 'Milky Way stars mirrored across still alpine water',
    collection: 'regular',
    bg: 'assets/lumina-alpine-night.jpg',
    fg: 'assets/lumina-alpine-night-fg.webp',
    thumb: 'assets/lumina-alpine-night-thumb.jpg',
    clockTop: 11,
    clockFade: 10,
    depthStrength: 100,
    recommendedClockStyle: 'depth',
    recommendedClockColor: 'auto',
    recommendedTextColor: 'light', // dark starry sky (lum 0.368, std 0.174)
    recommendedTextTreatment: 'soft',
  }),
  'lumina-alps': entry({
    id: 'lumina-alps',
    name: 'Cloudline Alps',
    description: 'Snow-capped peaks rising above golden clouds',
    collection: 'regular',
    bg: 'assets/lumina-alps.jpg',
    fg: 'assets/lumina-alps-fg.webp',
    thumb: 'assets/lumina-alps-thumb.jpg',
    clockTop: 10,
    clockFade: 0,
    depthStrength: 100,
    recommendedClockStyle: 'depth',
    recommendedClockColor: 'auto',
    recommendedTextColor: 'dark', // bright peaks & clouds (lum 0.723, std 0.240)
    recommendedTextTreatment: 'soft',
  }),
  'lumina-kawah-ijen': entry({
    id: 'lumina-kawah-ijen',
    name: 'Kawah Ijen',
    description: 'Turquoise volcanic crater lake at sunrise',
    collection: 'regular',
    bg: 'assets/lumina-kawah-ijen.jpg',
    fg: null,
    thumb: 'assets/lumina-kawah-ijen-thumb.jpg',
    clockTop: 14,
    clockFade: 0,
    recommendedClockStyle: 'normal',
    recommendedClockColor: 'auto',
    recommendedTextColor: 'dark', // bright sunrise sky (lum 0.666, std 0.173)
    recommendedTextTreatment: 'soft',
  }),
  'lumina-stac-arch': entry({
    id: 'lumina-stac-arch',
    name: 'Stac a’ Phris Arch',
    description: 'Dramatic sea arch carved along the Scottish coast',
    collection: 'regular',
    bg: 'assets/lumina-stac-arch.jpg',
    fg: null,
    thumb: 'assets/lumina-stac-arch-thumb.jpg',
    clockTop: 14,
    clockFade: 0,
    recommendedClockStyle: 'normal',
    recommendedClockColor: 'auto',
    recommendedTextColor: 'light', // moody sea dusk (lum 0.210, std 0.225)
    recommendedTextTreatment: 'soft',
  }),
};

export const WORK_BUILTINS = {
  'work-desk-minimal': entry({
    id: 'work-desk-minimal',
    name: 'Minimal Desk',
    description: 'Clean laptop workspace for focused work',
    collection: 'work',
    bg: 'assets/wallpapers/work/work-desk-minimal.jpg',
    thumb: 'assets/wallpapers/work/work-desk-minimal-thumb.jpg',
    clockTop: 14,
    recommendedClockStyle: 'normal',
    recommendedTextColor: 'dark', // bright desk (lum 0.669, std 0.156)
    recommendedTextTreatment: 'soft',
  }),
  'work-munich-office': entry({
    id: 'work-munich-office',
    name: 'Munich Glass Office',
    description: 'Modern architectural office facade in Theresienhöhe',
    collection: 'work',
    bg: 'assets/wallpapers/work/work-munich-office.jpg',
    thumb: 'assets/wallpapers/work/work-munich-office-thumb.jpg',
    clockTop: 14,
    recommendedClockStyle: 'normal',
    recommendedTextColor: 'light', // glass facade (lum 0.397, std 0.242)
    recommendedTextTreatment: 'strong',
  }),
  'work-rio-concrete': entry({
    id: 'work-rio-concrete',
    name: 'Rio Modernist Concrete',
    description: 'Clean geometric concrete skyline in soft light',
    collection: 'work',
    bg: 'assets/wallpapers/work/work-rio-concrete.jpg',
    thumb: 'assets/wallpapers/work/work-rio-concrete-thumb.jpg',
    clockTop: 12,
    recommendedClockStyle: 'normal',
    recommendedTextColor: 'auto', // mid concrete (lum 0.549, std 0.219)
    recommendedTextTreatment: 'strong',
  }),
  'work-arabella-facade': entry({
    id: 'work-arabella-facade',
    name: 'Arabella Tower',
    description: 'Rhythmic modernist tower facade in Munich',
    collection: 'work',
    bg: 'assets/wallpapers/work/work-arabella-facade.jpg',
    thumb: 'assets/wallpapers/work/work-arabella-facade-thumb.jpg',
    clockTop: 14,
    recommendedClockStyle: 'normal',
    recommendedTextColor: 'auto', // high-variance facade (lum 0.565, std 0.297)
    recommendedTextTreatment: 'strong',
  }),
  'work-hermes-ginza': entry({
    id: 'work-hermes-ginza',
    name: 'Glass Lantern Ginza',
    description: 'Illuminated glass-block architecture in Tokyo',
    collection: 'work',
    bg: 'assets/wallpapers/work/work-hermes-ginza.jpg',
    thumb: 'assets/wallpapers/work/work-hermes-ginza-thumb.jpg',
    clockTop: 14,
    recommendedClockStyle: 'normal',
    recommendedTextColor: 'light', // evening glass blocks (lum 0.388, std 0.229)
    recommendedTextTreatment: 'strong',
  }),
  'work-leipzig-concrete': entry({
    id: 'work-leipzig-concrete',
    name: 'Board-Formed Concrete',
    description: 'Minimal architectural concrete texture',
    collection: 'work',
    bg: 'assets/wallpapers/work/work-leipzig-concrete.jpg',
    thumb: 'assets/wallpapers/work/work-leipzig-concrete-thumb.jpg',
    clockTop: 14,
    recommendedClockStyle: 'normal',
    recommendedTextColor: 'auto', // smooth mid concrete (lum 0.588, std 0.106)
    recommendedTextTreatment: 'soft',
  }),
  'work-vasconcelos': entry({
    id: 'work-vasconcelos',
    name: 'Vasconcelos Atrium',
    description: 'Iconic steel-and-glass library architecture in Mexico City',
    collection: 'work',
    bg: 'assets/wallpapers/work/work-vasconcelos.jpg',
    thumb: 'assets/wallpapers/work/work-vasconcelos-thumb.jpg',
    clockTop: 12,
    recommendedClockStyle: 'normal',
    recommendedTextColor: 'light', // detailed atrium (lum 0.403, std 0.207)
    recommendedTextTreatment: 'strong',
  }),
  'work-study-room': entry({
    id: 'work-study-room',
    name: 'Classic Study Room',
    description: 'Warm wood-lined study desk and library interior',
    collection: 'work',
    bg: 'assets/wallpapers/work/work-study-room.jpg',
    thumb: 'assets/wallpapers/work/work-study-room-thumb.jpg',
    clockTop: 14,
    recommendedClockStyle: 'normal',
    recommendedTextColor: 'light', // dark wood library (lum 0.365, std 0.158)
    recommendedTextTreatment: 'soft',
  }),
  'work-amantaka-lib': entry({
    id: 'work-amantaka-lib',
    name: 'Calm Reading Room',
    description: 'Minimal sunlit reading room and architectural interior',
    collection: 'work',
    bg: 'assets/wallpapers/work/work-amantaka-lib.jpg',
    thumb: 'assets/wallpapers/work/work-amantaka-lib-thumb.jpg',
    clockTop: 14,
    recommendedClockStyle: 'normal',
    recommendedTextColor: 'light', // balanced interior (lum 0.424, std 0.187)
    recommendedTextTreatment: 'soft',
  }),
  'work-copenhagen-arch': entry({
    id: 'work-copenhagen-arch',
    name: 'Nordic Courtyard',
    description: 'Minimal Scandinavian architectural facade in daylight',
    collection: 'work',
    bg: 'assets/wallpapers/work/work-copenhagen-arch.jpg',
    thumb: 'assets/wallpapers/work/work-copenhagen-arch-thumb.jpg',
    clockTop: 12,
    recommendedClockStyle: 'normal',
    recommendedTextColor: 'auto', // daylight courtyard (lum 0.463, std 0.170)
    recommendedTextTreatment: 'soft',
  }),
};

export const GAMING_BUILTINS = {
  'gaming-crown-shadow': entry({
    id: 'gaming-crown-shadow',
    name: 'Crown of Shadow',
    description: 'Dark atmospheric 3D live loop',
    collection: 'gaming',
    kind: 'video',
    bg: 'assets/wallpapers/gaming/gaming-crown-shadow.mp4',
    thumb: 'assets/wallpapers/gaming/gaming-crown-shadow-thumb.jpg',
    clockTop: 14,
    recommendedClockStyle: 'normal',
    recommendedTextColor: 'light', // lum 0.046
    recommendedTextTreatment: 'none',
  }),
  'gaming-white-silk-samurai': entry({
    id: 'gaming-white-silk-samurai',
    name: 'White Silk Samurai',
    description: 'Flowing samurai silhouette live wallpaper',
    collection: 'gaming',
    kind: 'video',
    bg: 'assets/wallpapers/gaming/gaming-white-silk-samurai.mp4',
    thumb: 'assets/wallpapers/gaming/gaming-white-silk-samurai-thumb.jpg',
    clockTop: 14,
    recommendedClockStyle: 'normal',
    recommendedTextColor: 'light', // lum 0.123, std 0.190
    recommendedTextTreatment: 'soft',
  }),
  'gaming-heart-eye': entry({
    id: 'gaming-heart-eye',
    name: 'Crimson Gaze',
    description: 'Stylized anime live wallpaper loop',
    collection: 'gaming',
    kind: 'video',
    bg: 'assets/wallpapers/gaming/gaming-heart-eye.mp4',
    thumb: 'assets/wallpapers/gaming/gaming-heart-eye-thumb.jpg',
    clockTop: 14,
    recommendedClockStyle: 'normal',
    recommendedTextColor: 'light', // lum 0.088
    recommendedTextTreatment: 'soft',
  }),
  'gaming-starry-firefly': entry({
    id: 'gaming-starry-firefly',
    name: 'Firefly Starry Night',
    description: 'Warm glowing fireflies beneath a starry sky',
    collection: 'gaming',
    kind: 'video',
    bg: 'assets/wallpapers/gaming/gaming-starry-firefly.mp4',
    thumb: 'assets/wallpapers/gaming/gaming-starry-firefly-thumb.jpg',
    clockTop: 14,
    recommendedClockStyle: 'normal',
    recommendedTextColor: 'light', // lum 0.354, std 0.204
    recommendedTextTreatment: 'soft',
  }),
  'gaming-samurai-flowers': entry({
    id: 'gaming-samurai-flowers',
    name: 'Samurai in Flowers',
    description: 'Wind-swept blossoms and samurai live loop',
    collection: 'gaming',
    kind: 'video',
    bg: 'assets/wallpapers/gaming/gaming-samurai-flowers.mp4',
    thumb: 'assets/wallpapers/gaming/gaming-samurai-flowers-thumb.jpg',
    clockTop: 14,
    recommendedClockStyle: 'normal',
    recommendedTextColor: 'light', // lum 0.116, std 0.019
    recommendedTextTreatment: 'none',
  }),
  'gaming-phantom-blade': entry({
    id: 'gaming-phantom-blade',
    name: 'Phantom Blade',
    description: 'Moody warrior live wallpaper loop',
    collection: 'gaming',
    kind: 'video',
    bg: 'assets/wallpapers/gaming/gaming-phantom-blade.mp4',
    thumb: 'assets/wallpapers/gaming/gaming-phantom-blade-thumb.jpg',
    clockTop: 14,
    recommendedClockStyle: 'normal',
    recommendedTextColor: 'light', // lum 0.385, std 0.221
    recommendedTextTreatment: 'strong',
  }),
  'gaming-minecraft-summer': entry({
    id: 'gaming-minecraft-summer',
    name: 'Japanese Summer',
    description: 'Peaceful voxel summer scenery live loop',
    collection: 'gaming',
    kind: 'video',
    bg: 'assets/wallpapers/gaming/gaming-minecraft-summer.mp4',
    thumb: 'assets/wallpapers/gaming/gaming-minecraft-summer-thumb.jpg',
    clockTop: 14,
    recommendedClockStyle: 'normal',
    recommendedTextColor: 'auto', // bright sky & foliage (lum 0.486, std 0.241)
    recommendedTextTreatment: 'strong',
  }),
  'gaming-gamma-rage': entry({
    id: 'gaming-gamma-rage',
    name: 'Gamma Rage',
    description: 'Gamma energy silhouette live wallpaper',
    collection: 'gaming',
    kind: 'video',
    bg: 'assets/wallpapers/gaming/gaming-gamma-rage.mp4',
    thumb: 'assets/wallpapers/gaming/gaming-gamma-rage-thumb.jpg',
    clockTop: 14,
    recommendedClockStyle: 'normal',
    recommendedTextColor: 'light', // lum 0.104, std 0.177
    recommendedTextTreatment: 'soft',
  }),
  'gaming-crimson-stare': entry({
    id: 'gaming-crimson-stare',
    name: 'Crimson Stare',
    description: 'Crimson energy web-hero live wallpaper',
    collection: 'gaming',
    kind: 'video',
    bg: 'assets/wallpapers/gaming/gaming-crimson-stare.mp4',
    thumb: 'assets/wallpapers/gaming/gaming-crimson-stare-thumb.jpg',
    clockTop: 14,
    recommendedClockStyle: 'normal',
    recommendedTextColor: 'light', // lum 0.068
    recommendedTextTreatment: 'none',
  }),
  'gaming-king-curses': entry({
    id: 'gaming-king-curses',
    name: 'King of Curses',
    description: 'Dark crimson sorcerer live wallpaper',
    collection: 'gaming',
    kind: 'video',
    bg: 'assets/wallpapers/gaming/gaming-king-curses.mp4',
    thumb: 'assets/wallpapers/gaming/gaming-king-curses-thumb.jpg',
    clockTop: 14,
    recommendedClockStyle: 'normal',
    recommendedTextColor: 'light', // lum 0.209, std 0.207
    recommendedTextTreatment: 'soft',
  }),
  'gaming-cursed-halo': entry({
    id: 'gaming-cursed-halo',
    name: 'Cursed Halo',
    description: 'Rotating ink halo & flame live wallpaper',
    collection: 'gaming',
    kind: 'video',
    bg: 'assets/wallpapers/gaming/gaming-cursed-halo.mp4',
    thumb: 'assets/wallpapers/gaming/gaming-cursed-halo-thumb.jpg',
    clockTop: 14,
    recommendedClockStyle: 'normal',
    recommendedTextColor: 'light', // lum 0.157, std 0.211
    recommendedTextTreatment: 'soft',
  }),
  'gaming-crimson-sorcerer': entry({
    id: 'gaming-crimson-sorcerer',
    name: 'Crimson Sorcerer',
    description: 'Floating embers sorcerer live wallpaper',
    collection: 'gaming',
    kind: 'video',
    bg: 'assets/wallpapers/gaming/gaming-crimson-sorcerer.mp4',
    thumb: 'assets/wallpapers/gaming/gaming-crimson-sorcerer-thumb.jpg',
    clockTop: 14,
    recommendedClockStyle: 'normal',
    recommendedTextColor: 'light', // lum 0.172
    recommendedTextTreatment: 'soft',
  }),
  'gaming-katana-ink': entry({
    id: 'gaming-katana-ink',
    name: 'Katana Ink',
    description: 'Sumi-e ink & katana live wallpaper',
    collection: 'gaming',
    kind: 'video',
    bg: 'assets/wallpapers/gaming/gaming-katana-ink.mp4',
    thumb: 'assets/wallpapers/gaming/gaming-katana-ink-thumb.jpg',
    clockTop: 14,
    recommendedClockStyle: 'normal',
    recommendedTextColor: 'auto', // extreme contrast sumi-e ink (lum 0.509, std 0.347)
    recommendedTextTreatment: 'strong',
  }),
  'gaming-denim-katana': entry({
    id: 'gaming-denim-katana',
    name: 'Denim Katana',
    description: 'Moonlit 3D katana live wallpaper',
    collection: 'gaming',
    kind: 'video',
    bg: 'assets/wallpapers/gaming/gaming-denim-katana.mp4',
    thumb: 'assets/wallpapers/gaming/gaming-denim-katana-thumb.jpg',
    clockTop: 14,
    recommendedClockStyle: 'normal',
    recommendedTextColor: 'light', // lum 0.170
    recommendedTextTreatment: 'soft',
  }),
  'gaming-web-of-light': entry({
    id: 'gaming-web-of-light',
    name: 'Web of Light',
    description: 'Blue web of light live wallpaper',
    collection: 'gaming',
    kind: 'video',
    bg: 'assets/wallpapers/gaming/gaming-web-of-light.mp4',
    thumb: 'assets/wallpapers/gaming/gaming-web-of-light-thumb.jpg',
    clockTop: 14,
    recommendedClockStyle: 'normal',
    recommendedTextColor: 'light', // lum 0.222
    recommendedTextTreatment: 'soft',
  }),
  'gaming-bushido-red-sun': entry({
    id: 'gaming-bushido-red-sun',
    name: 'Bushido Red Sun',
    description: 'Red sun samurai live wallpaper',
    collection: 'gaming',
    kind: 'video',
    bg: 'assets/wallpapers/gaming/gaming-bushido-red-sun.mp4',
    thumb: 'assets/wallpapers/gaming/gaming-bushido-red-sun-thumb.jpg',
    clockTop: 14,
    recommendedClockStyle: 'normal',
    recommendedTextColor: 'light', // lum 0.357, std 0.261
    recommendedTextTreatment: 'strong',
  }),
};

export const LEGACY_BUILTINS = {
  'lumina-tatra': entry({
    id: 'lumina-tatra',
    name: 'Tatra Dusk',
    description: 'Alpine ridge beneath twilight clouds',
    collection: 'legacy',
    bg: 'assets/lumina-tatra.jpg',
    fg: 'assets/lumina-tatra-fg.webp',
    thumb: 'assets/lumina-tatra-thumb.jpg',
    clockTop: 3.5,
    clockFade: 0,
    legacy: true,
    recommendedClockStyle: 'depth',
    recommendedTextColor: 'auto', // lum 0.597, std 0.153
    recommendedTextTreatment: 'soft',
  }),
  builtin: entry({
    id: 'builtin',
    name: 'Mountains',
    description: 'Classic Lumina mountain horizon',
    collection: 'legacy',
    bg: 'assets/wallpaper.jpg',
    fg: 'assets/wallpaper-fg.webp',
    thumb: 'assets/wallpaper-thumb.jpg',
    clockTop: 14,
    legacy: true,
    recommendedClockStyle: 'depth',
    recommendedTextColor: 'light', // lum 0.356, std 0.084
    recommendedTextTreatment: 'none',
  }),
  dusk: entry({
    id: 'dusk',
    name: 'Dusk',
    description: 'Evening sky over shadowed ridges',
    collection: 'legacy',
    bg: 'assets/wallpaper-dusk.jpg',
    fg: 'assets/wallpaper-dusk-fg.webp',
    thumb: 'assets/wallpaper-dusk-thumb.jpg',
    clockTop: 20,
    clockFade: 30,
    legacy: true,
    recommendedClockStyle: 'depth',
    recommendedTextColor: 'light', // lum 0.449, std 0.201
    recommendedTextTreatment: 'soft',
  }),
  glen: entry({
    id: 'glen',
    name: 'Glen',
    description: 'Highland valley with layered peaks',
    collection: 'legacy',
    bg: 'assets/wallpaper-glen.jpg',
    fg: 'assets/wallpaper-glen-fg.webp',
    thumb: 'assets/wallpaper-glen-thumb.jpg',
    clockTop: 13.5,
    clockFade: 20,
    legacy: true,
    recommendedClockStyle: 'depth',
    recommendedTextColor: 'auto', // lum 0.585, std 0.247
    recommendedTextTreatment: 'strong',
  }),
  mist: entry({
    id: 'mist',
    name: 'Mist',
    description: 'Soft morning haze over rolling hills',
    collection: 'legacy',
    bg: 'assets/wallpaper-mist.jpg',
    fg: 'assets/wallpaper-mist-fg.webp',
    thumb: 'assets/wallpaper-mist-thumb.jpg',
    clockTop: 10,
    clockFade: 20,
    legacy: true,
    recommendedClockStyle: 'depth',
    recommendedTextColor: 'dark', // lum 0.772, std 0.131
    recommendedTextTreatment: 'soft',
  }),
};

export const BUILTINS = {
  ...LUMINA_BUILTINS,
  ...WORK_BUILTINS,
  ...GAMING_BUILTINS,
  ...LEGACY_BUILTINS,
};

/** Safe capability metadata for a custom wallpaper record from IndexedDB. */
export function buildCustomWallpaperMeta(rec) {
  const kind = rec?.kind || 'photo';
  const hasDepth = kind === 'photo' && !!(rec?.fg || rec?.mask);
  const capabilities = buildCapabilities({ kind, hasDepth, hasRawDepth: !!(rec?.hasRawDepth), hasFraming: kind === 'photo' });
  const preset = {
    clockStyle: hasDepth ? 'depth' : 'normal',
    clockColor: rec?.preset?.clockColor || 'auto',
    clockCustom: rec?.preset?.clockCustom || '#ffb36b',
    clockTop: rec?.preset?.clockTop ?? rec?.clockTop ?? 14,
    clockLeft: rec?.preset?.clockLeft ?? 0,
    clockScale: rec?.preset?.clockScale ?? 100,
    clockWeight: rec?.preset?.clockWeight ?? 400,
    clockFade: rec?.preset?.clockFade ?? rec?.clockFade ?? 0,
    depthStrength: hasDepth ? (rec?.preset?.depthStrength ?? 100) : 100,
    clockTreatment: rec?.preset?.clockTreatment || 'auto',
    wallBlur: rec?.preset?.wallBlur ?? 0,
  };
  return {
    id: rec?.id || 'custom',
    name: rec?.name || 'Custom wallpaper',
    description: rec?.description || '',
    kind,
    builtin: false,
    depthMaskAvailable: hasDepth,
    supportedClockStyles: capabilities.supportedClockStyles,
    supportedDepthControls: capabilities.supportedDepthControls,
    capabilities,
    preset,
  };
}

/** Retrieve unified metadata for either a built-in wallpaper ID or a custom wallpaper record. */
export function getWallpaperMeta(id, customRec = null) {
  if (BUILTINS[id]) return BUILTINS[id];
  if (customRec && customRec.id === id) return buildCustomWallpaperMeta(customRec);
  return {
    id: id || 'unknown',
    name: 'Wallpaper',
    description: '',
    kind: 'photo',
    builtin: false,
    depthMaskAvailable: false,
    capabilities: buildCapabilities({ kind: 'photo', hasDepth: false, hasFraming: false }),
    preset: {
      clockStyle: 'normal',
      clockColor: 'auto',
      clockCustom: '#ffb36b',
      clockTop: 14,
      clockLeft: 0,
      clockScale: 100,
      clockWeight: 400,
      clockFade: 0,
      depthStrength: 100,
      clockTreatment: 'auto',
      wallBlur: 0,
    },
  };
}

/**
 * Resolve the effective clock rendering style ('depth' | 'normal') honestly.
 * - 'depth' only renders as 'depth' when the wallpaper actually has a foreground/mask cutout.
 * - 'auto' uses the wallpaper's recommended style, falling back to 'normal' if depth is absent.
 * - 'normal' always renders in front of the scene.
 */
export function resolveEffectiveClockStyle(requestedStyle, meta) {
  const hasDepth = !!meta?.capabilities?.hasDepth;
  const req = CLOCK_STYLES.includes(requestedStyle) ? requestedStyle : 'auto';
  if (req === 'normal') return { style: 'normal', fallback: false, requested: req, hasDepth };
  if (req === 'depth') {
    if (hasDepth) return { style: 'depth', fallback: false, requested: req, hasDepth };
    return { style: 'normal', fallback: true, requested: req, hasDepth };
  }
  const rec = meta?.preset?.clockStyle === 'depth' ? 'depth' : 'normal';
  return { style: hasDepth ? rec : 'normal', fallback: false, requested: 'auto', hasDepth };
}

/** Merge a built-in/custom wallpaper's default preset with an optional user-saved wallpaper-level override. */
export function effectiveWallpaperPreset(meta, wallOverride = null) {
  const base = { ...(meta?.preset || {}) };
  if (wallOverride && typeof wallOverride === 'object') {
    for (const k of Object.keys(base)) {
      if (k in wallOverride && wallOverride[k] !== undefined) base[k] = wallOverride[k];
    }
  }
  // Never let a saved preset claim depth when the wallpaper lacks depth assets.
  if (!meta?.capabilities?.hasDepth && base.clockStyle === 'depth') base.clockStyle = 'normal';
  return base;
}
