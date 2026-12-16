/**
 * 无封面时按书稿种子生成柔和渐变封面
 * 服务需求：REQ-011；对应功能：FEAT-005
 */
export interface CoverPalette {
  from: string;
  to: string;
  ink: string;
  glow: string;
  accent: string;
}

const PALETTES: CoverPalette[] = [
  { from: '#2f3f46', to: '#18262d', ink: '#f1ebe0', glow: 'rgba(255, 225, 175, 0.13)', accent: '#cfb27a' },
  { from: '#4a3940', to: '#261b22', ink: '#f6eee9', glow: 'rgba(255, 190, 170, 0.12)', accent: '#d9a08e' },
  { from: '#38443a', to: '#1b2821', ink: '#eef2e6', glow: 'rgba(200, 235, 180, 0.12)', accent: '#b8c8a0' },
  { from: '#3d435c', to: '#1e2238', ink: '#eef0fa', glow: 'rgba(190, 205, 255, 0.13)', accent: '#aebbe0' },
  { from: '#514431', to: '#2a2118', ink: '#f7f0e3', glow: 'rgba(255, 215, 150, 0.13)', accent: '#d8b57a' },
  { from: '#2f4550', to: '#17262f', ink: '#edf5f7', glow: 'rgba(160, 225, 240, 0.12)', accent: '#95c4d0' },
  { from: '#46394f', to: '#241c2b', ink: '#f1ebf6', glow: 'rgba(220, 185, 255, 0.12)', accent: '#c5a9d8' },
  { from: '#4a3c32', to: '#261d18', ink: '#f5ede4', glow: 'rgba(255, 200, 160, 0.12)', accent: '#d3a884' },
  { from: '#5a3a24', to: '#2b1810', ink: '#fbf0df', glow: 'rgba(255, 180, 100, 0.18)', accent: '#f0b06a' },
  { from: '#5c3a2e', to: '#2c1915', ink: '#f8ece4', glow: 'rgba(255, 170, 130, 0.14)', accent: '#e2a082' },
  { from: '#4a2f3a', to: '#24161e', ink: '#f7ecf1', glow: 'rgba(240, 170, 190, 0.13)', accent: '#dd9fb5' },
  { from: '#3f4230', to: '#1f2118', ink: '#f1f2e3', glow: 'rgba(220, 215, 150, 0.13)', accent: '#cfca8e' },
];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function coverPalette(seed: string): CoverPalette {
  return PALETTES[hashString(seed || '文火') % PALETTES.length];
}

export function coverGradientStyle(seed: string): Record<string, string> {
  const p = coverPalette(seed);
  return {
    background: `radial-gradient(120% 90% at 18% 8%, ${p.glow}, transparent 60%), linear-gradient(150deg, ${p.from} 0%, ${p.to} 100%)`,
    color: p.ink,
    '--cover-accent': p.accent,
  };
}

export function coverInitial(title: string): string {
  const clean = String(title || '').trim();
  return clean ? Array.from(clean)[0] : '火';
}