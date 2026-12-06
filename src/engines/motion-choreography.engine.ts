import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { MotionTokens } from '../contracts/design-tokens.schema.js';

export interface MotionChoreographyOutput {
  motion: MotionTokens;
  motionJsonPath: string;
  motionCssPath: string;
}

export async function runMotionChoreographyEngine(outDir: string): Promise<MotionChoreographyOutput> {
  const motion: MotionTokens = {
    durationsMs: {
      instant: 90,
      fast: 160,
      base: 240,
      editorial: 420,
    },
    easings: {
      standard: 'cubic-bezier(0.22, 1, 0.36, 1)',
      exit: 'cubic-bezier(0.4, 0, 1, 1)',
      spring: 'cubic-bezier(0.16, 1, 0.3, 1)',
    },
    tactilePressScale: 0.98,
    reducedMotionEnforced: true,
  };

  const tokensDir = path.join(outDir, 'tokens');
  await mkdir(tokensDir, { recursive: true });
  const motionJsonPath = path.join(tokensDir, 'motion.tokens.json');
  const motionCssPath = path.join(tokensDir, 'motion.css');

  await writeFile(motionJsonPath, JSON.stringify(motion, null, 2), 'utf-8');

  const css = [
    `/* GPU-Only Motion Choreography Tokens */`,
    `:root {`,
    `  --studio-dur-instant: ${motion.durationsMs.instant}ms;`,
    `  --studio-dur-fast: ${motion.durationsMs.fast}ms;`,
    `  --studio-dur-base: ${motion.durationsMs.base}ms;`,
    `  --studio-dur-editorial: ${motion.durationsMs.editorial}ms;`,
    `  --studio-ease-standard: ${motion.easings.standard};`,
    `  --studio-ease-exit: ${motion.easings.exit};`,
    `  --studio-ease-spring: ${motion.easings.spring};`,
    `}`,
    ``,
    `.studio-interactive {`,
    `  transition-property: transform, opacity;`,
    `  transition-duration: var(--studio-dur-fast);`,
    `  transition-timing-function: var(--studio-ease-standard);`,
    `}`,
    ``,
    `.studio-interactive:active {`,
    `  transform: scale(${motion.tactilePressScale});`,
    `}`,
    ``,
    `@view-transition {`,
    `  navigation: auto;`,
    `}`,
    ``,
    `@media (prefers-reduced-motion: reduce) {`,
    `  *, *::before, *::after {`,
    `    animation-duration: 0.01ms !important;`,
    `    animation-iteration-count: 1 !important;`,
    `    transition-duration: 0.01ms !important;`,
    `    scroll-behavior: auto !important;`,
    `  }`,
    `}`,
  ].join('\n');

  await writeFile(motionCssPath, css, 'utf-8');
  return { motion, motionJsonPath, motionCssPath };
}
