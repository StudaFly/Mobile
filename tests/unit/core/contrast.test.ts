/** WCAG 2.1 AA colour contrast: tokens and the colours written in the screens. */
import { colors } from '../../../src/design-system/tokens/colors';

interface Fs {
  readdirSync(path: string): string[];
  readFileSync(path: string, encoding: 'utf8'): string;
  statSync(path: string): { isDirectory(): boolean };
}
const { readdirSync, readFileSync, statSync } = jest.requireActual<Fs>('fs');
const join = (...parts: string[]) => parts.join('/');

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const LIGHT_BACKGROUNDS = [colors.white, colors.bg, colors.bgB2B, '#F3F4F6', '#FFFBEB', '#FEF2F2', '#F0FDF4'];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name: string) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

describe('colour contrast', () => {
  it.each(['textMuted', 'success', 'danger', 'warning', 'goldDark', 'blue', 'darkBlue'] as const)(
    '%s reaches 4.5:1 as text on every light background',
    (name) => {
      for (const background of LIGHT_BACKGROUNDS) {
        expect(contrast(colors[name], background)).toBeGreaterThanOrEqual(4.5);
      }
    },
  );

  it.each(['success', 'danger', 'warning'] as const)('white text reaches 4.5:1 on %s', (name) => {
    expect(contrast(colors.white, colors[name])).toBeGreaterThanOrEqual(4.5);
  });

  it('draws control boundaries at 3:1', () => {
    for (const background of LIGHT_BACKGROUNDS) {
      expect(contrast(colors.controlBorder, background)).toBeGreaterThanOrEqual(3);
    }
    // Field outlines on the dark screens: white at 45 % over dark blue.
    expect(contrast('#858FA3', colors.darkBlue)).toBeGreaterThanOrEqual(3);
  });

  it('puts dark blue, not white, on the gold fill and gold on the dark headers', () => {
    expect(contrast(colors.darkBlue, colors.gold)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.white, colors.gold)).toBeLessThan(4.5);
    expect(contrast(colors.goldLight, colors.darkBlue)).toBeGreaterThanOrEqual(4.5);
  });

  it('writes no low-contrast colour in the screens', () => {
    const lowContrast = [
      /'#(9CA3AF|6B7280|ff6b6b|EF4444|22C55E|F59E0B)'/i,
      /trackColor[^\n]*'#(D1D5DB|E5E7EB)'/i,
      /(?<![A-Za-z])borderColor: 'rgba\(255, ?255, ?255, ?0?\.[0-3][0-9]?\)'[^\n]*input/i,
      /(?<![A-Za-z])color: 'rgba\(255, ?255, ?255, ?0?\.[0-6][0-9]?\)'/,
    ];
    const offenders = sourceFiles('src').flatMap((path) =>
      readFileSync(path, 'utf8')
        .split('\n')
        .map((text: string, index: number) => ({ path, line: index + 1, text }))
        .filter(({ text }: { text: string }) => /color/i.test(text) && lowContrast.some((pattern) => pattern.test(text)))
        .map(({ path: file, line, text }: { path: string; line: number; text: string }) => `${file}:${line} ${text.trim()}`),
    );

    expect(offenders).toEqual([]);
  });
});
