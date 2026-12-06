import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { BrandLogoArchitectAgent } from '../agents/design/brand-logo-architect.agent.js';
import { CampaignTemplateDesignerAgent } from '../agents/design/campaign-template-designer.agent.js';
import { ColorTokenScientistAgent } from '../agents/design/color-token-scientist.agent.js';
import { ComponentEngineerAgent } from '../agents/design/component-engineer.agent.js';
import { CreativeDirectorAgent } from '../agents/design/creative-director.agent.js';
import { IconImageryArtisanAgent } from '../agents/design/icon-imagery-artisan.agent.js';
import { InspirationResearcherAgent } from '../agents/design/inspiration-researcher.agent.js';
import { LayoutSectionArchitectAgent } from '../agents/design/layout-section-architect.agent.js';
import { LightingShadowSpecialistAgent } from '../agents/design/lighting-shadow-specialist.agent.js';
import { MotionAnimationChoreographerAgent } from '../agents/design/motion-animation-choreographer.agent.js';
import { ResponsiveQaCriticAgent } from '../agents/design/responsive-qa-critic.agent.js';
import { VideoReelProducerAgent } from '../agents/design/video-reel-producer.agent.js';
import type { RoutingMode } from '../contracts/common.schema.js';
import type { DesignBrief } from '../contracts/design-brief.schema.js';
import type { VideoFormat } from '../contracts/reel-campaign.schema.js';
import { StudioRunManifestSchema, type StudioRunManifest } from '../contracts/studio-manifest.schema.js';
import { renderWorkbenchHtml } from '../engines/workbench-renderer.engine.js';
import { AntiSlopDesignGateHook } from '../hooks/design/anti-slop-design-gate.hook.js';
import { BriefGateHook } from '../hooks/design/brief-gate.hook.js';
import { ColorApcaWcagGateHook } from '../hooks/design/color-apca-wcag-gate.hook.js';
import { LightingMotionBudgetHook } from '../hooks/design/lighting-motion-budget.hook.js';
import { ResponsiveMediaGateHook } from '../hooks/design/responsive-media-gate.hook.js';
import { SvgAssetIntegrityHook } from '../hooks/design/svg-asset-integrity.hook.js';
import { HookRunner } from '../hooks/hook-runner.js';
import { sha256File } from '../utils/hash.js';
import { sliceContextForSubagent } from './context-slicer.js';
import { LlmGateway, type LlmProviderName } from './llm-gateway.js';
import { ModelRouter } from './model-router.js';

export interface DesignPipelineOptions {
  brief: DesignBrief;
  outputDir: string;
  routingMode?: RoutingMode;
  llmProvider?: LlmProviderName;
  strict?: boolean;
  withCampaign?: boolean;
  withReel?: boolean;
  reelFormat?: VideoFormat;
  reelDurationScale?: number;
  burnCaptions?: boolean;
  runLiveQa?: boolean;
}

export async function runDesignPipeline(options: DesignPipelineOptions): Promise<StudioRunManifest> {
  const runId = `studio-${Date.now()}`;
  const runDir = path.resolve(options.outputDir);
  const artifactsDir = path.join(runDir, 'artifacts');
  await mkdir(artifactsDir, { recursive: true });

  const routingMode: RoutingMode = options.routingMode ?? 'auto';
  const modelRouter = await ModelRouter.loadFromConfig();
  const hookRunner = new HookRunner(options.strict ?? true);
  const gateway = new LlmGateway({ provider: options.llmProvider ?? 'deterministic-mock' });

  const manifest: StudioRunManifest = {
    version: '2.0.0',
    runId,
    projectName: options.brief.projectName,
    routingMode,
    startedAt: new Date().toISOString(),
    stages: [],
  };

  const persistStage = async (
    stage: string,
    agentId: string,
    relPath: string,
    data: unknown,
    modelAssignment: ReturnType<ModelRouter['resolveForPhase']>,
    hooksPassed: string[]
  ) => {
    const full = path.join(runDir, relPath);
    await writeFile(full, JSON.stringify(data, null, 2), 'utf-8');
    const sha256 = await sha256File(full);
    manifest.stages.push({
      stage,
      agentId,
      status: 'completed',
      artifactPath: relPath,
      sha256,
      modelAssignment,
      hooksPassed,
      completedAt: new Date().toISOString(),
    });
  };

  // Stage 0: Creative Director & Brief Gate
  const m0 = modelRouter.resolveForPhase('design-0', routingMode);
  await hookRunner.execute(new BriefGateHook(), 'design-0', { brief: options.brief });
  const directorOut = await new CreativeDirectorAgent().execute(
    sliceContextForSubagent(runId, 'design-0', null, m0, { brief: options.brief }),
    gateway
  );
  const briefPath = path.join(runDir, 'design-brief.json');
  await writeFile(briefPath, JSON.stringify(directorOut.payload.brief, null, 2), 'utf-8');
  await persistStage('design-0', directorOut.agentId, 'artifacts/design-0-brief.json', directorOut, m0, ['brief-gate']);

  // Stage 1: Inspiration Researcher
  const m1 = modelRouter.resolveForPhase('design-1', routingMode);
  const inspOut = await new InspirationResearcherAgent().execute(
    sliceContextForSubagent(runId, 'design-1', null, m1, { outDir: runDir, brief: options.brief }),
    gateway
  );
  await persistStage('design-1', inspOut.agentId, 'artifacts/design-1-inspiration.json', inspOut, m1, []);

  // Stage 2: Color Science (OKLCH/APCA) + Lighting/Shadows + Motion
  const m2 = modelRouter.resolveForPhase('design-2', routingMode);
  const colorOut = await new ColorTokenScientistAgent().execute(
    sliceContextForSubagent(runId, 'design-2', null, m2, { outDir: runDir, brief: options.brief }),
    gateway
  );
  const variablesCssContent = await readFile(colorOut.payload.variablesCssPath, 'utf-8');
  await hookRunner.execute(new ColorApcaWcagGateHook(), 'design-2', {
    tokens: colorOut.payload.tokens,
    contrastChecks: colorOut.payload.contrastChecks,
    variablesCssContent,
  });

  const lightOut = await new LightingShadowSpecialistAgent().execute(
    sliceContextForSubagent(runId, 'design-2', null, m2, {
      outDir: runDir,
      lightSurfaceHex: String(colorOut.payload.tokens.color.light['surface']?.$value ?? '#FFFFFF'),
      darkSurfaceHex: String(colorOut.payload.tokens.color.dark['surface']?.$value ?? '#141923'),
    }),
    gateway
  );
  const motionOut = await new MotionAnimationChoreographerAgent().execute(
    sliceContextForSubagent(runId, 'design-2', null, m2, { outDir: runDir }),
    gateway
  );

  const elevationCssContent = await readFile(lightOut.payload.elevationCssPath, 'utf-8');
  const motionCssContent = await readFile(motionOut.payload.motionCssPath, 'utf-8');
  await hookRunner.execute(new LightingMotionBudgetHook(), 'design-2', {
    elevationCssContent,
    motionCssContent,
  });
  await persistStage('design-2', colorOut.agentId, 'artifacts/design-2-tokens.json', { color: colorOut.payload, lighting: lightOut.payload, motion: motionOut.payload }, m2, [
    'color-apca-wcag-gate',
    'lighting-motion-budget',
  ]);

  // Stage 3: Brand Logos + Icon System
  const m3 = modelRouter.resolveForPhase('design-3', routingMode);
  const brandColor = String(colorOut.payload.tokens.color.light['brand']?.$value ?? '#1E3A8A');
  const accentColor = String(colorOut.payload.tokens.color.light['accent']?.$value ?? '#D97736');
  const logoOut = await new BrandLogoArchitectAgent().execute(
    sliceContextForSubagent(runId, 'design-3', null, m3, { outDir: runDir, brief: options.brief, brandColor, accentColor }),
    gateway
  );
  const iconOut = await new IconImageryArtisanAgent().execute(
    sliceContextForSubagent(runId, 'design-3', null, m3, { outDir: runDir, brief: options.brief }),
    gateway
  );

  const svgAssets = await Promise.all([
    ...logoOut.payload.proposals.map(async (p) => ({
      filePath: p.primarySvgPath,
      kind: 'logo' as const,
      content: await readFile(p.primarySvgPath, 'utf-8'),
    })),
    ...iconOut.payload.iconSet.icons.map(async (ic) => ({
      filePath: ic.svgPath,
      kind: 'icon' as const,
      content: await readFile(ic.svgPath, 'utf-8'),
    })),
  ]);
  await hookRunner.execute(new SvgAssetIntegrityHook(), 'design-3', { assets: svgAssets });
  await persistStage('design-3', logoOut.agentId, 'artifacts/design-3-brand.json', { logos: logoOut.payload, icons: iconOut.payload }, m3, ['svg-asset-integrity']);

  // Stage 4: Section Composer (A/B/C) + Component Engineer + Anti-Slop Design Gate
  const m4 = modelRouter.resolveForPhase('design-4', routingMode);
  const designMdContent = await readFile(colorOut.payload.designMdPath, 'utf-8');
  const layoutOut = await new LayoutSectionArchitectAgent().execute(
    sliceContextForSubagent(runId, 'design-4', null, m4, {
      outDir: runDir,
      brief: options.brief,
      tokens: colorOut.payload.tokens,
      designMdContent,
    }),
    gateway
  );
  const compOut = await new ComponentEngineerAgent().execute(
    sliceContextForSubagent(runId, 'design-4', null, m4, { outDir: runDir, brief: options.brief }),
    gateway
  );

  const pagesToCheck = await Promise.all(
    layoutOut.payload.variants.map(async (v) => ({ file: v.entryHtmlPath, rawHtml: await readFile(v.entryHtmlPath, 'utf-8') }))
  );
  const cssToCheck = await Promise.all(
    layoutOut.payload.variants.map(async (v) => ({ file: v.stylesheetPath, content: await readFile(v.stylesheetPath, 'utf-8') }))
  );
  await hookRunner.execute(new AntiSlopDesignGateHook(), 'design-4', { pages: pagesToCheck, stylesheets: cssToCheck });
  await persistStage('design-4', layoutOut.agentId, 'artifacts/design-4-variants.json', { layout: layoutOut.payload, component: compOut.payload }, m4, ['anti-slop-design-gate']);

  // Stage 5: Optional Campaign Kit & Video Reel
  const m5 = modelRouter.resolveForPhase('design-5', routingMode);
  const wantCampaign = options.withCampaign || options.brief.deliverables.includes('campaign-kit');
  const wantReel = options.withReel || options.brief.deliverables.includes('reel-video');

  const campaignOut = wantCampaign
    ? await new CampaignTemplateDesignerAgent().execute(
        sliceContextForSubagent(runId, 'design-5', null, m5, { outDir: runDir, brief: options.brief, tokens: colorOut.payload.tokens }),
        gateway
      )
    : null;

  const reelOut = wantReel
    ? await new VideoReelProducerAgent().execute(
        sliceContextForSubagent(runId, 'design-5', null, m5, {
          outDir: runDir,
          brief: options.brief,
          tokens: colorOut.payload.tokens,
          format: options.reelFormat ?? '9x16',
          durationScale: options.reelDurationScale ?? 0.35,
          burnCaptions: options.burnCaptions,
        }),
        gateway
      )
    : null;

  await persistStage('design-5', 'video-reel-producer', 'artifacts/design-5-media.json', { campaign: campaignOut?.payload ?? null, reel: reelOut?.payload ?? null }, m5, []);

  // Stage 6: Responsive QA & Lower-Deck Cold Review + Workbench HTML
  const m6 = modelRouter.resolveForPhase('design-6', routingMode);
  const qaOut = await new ResponsiveQaCriticAgent().execute(
    sliceContextForSubagent(runId, 'design-6', null, m6, {
      variants: layoutOut.payload.variants,
      runLivePlaywright: options.runLiveQa ?? false,
      locale: options.brief.locale ?? 'es',
    }),
    gateway
  );

  const srtContent = reelOut ? await readFile(reelOut.payload.renderResult.srtPath, 'utf-8') : '';
  await hookRunner.execute(new ResponsiveMediaGateHook(), 'design-6', {
    stylesheets: cssToCheck,
    viewportOverflowCount: qaOut.payload.viewportOverflowCount,
    axeCriticalViolations: qaOut.payload.axeCriticalViolations,
    videoCheck: reelOut
      ? {
          width: reelOut.payload.renderResult.width,
          height: reelOut.payload.renderResult.height,
          expectedWidth: reelOut.payload.storyboard.width,
          expectedHeight: reelOut.payload.storyboard.height,
          srtContent,
        }
      : undefined,
  });

  const workbenchHtmlPath = await renderWorkbenchHtml({
    runDir,
    brief: options.brief,
    contrastChecks: colorOut.payload.contrastChecks,
    elevation: lightOut.payload.elevation,
    logos: logoOut.payload,
    icons: iconOut.payload.iconSet,
    variants: layoutOut.payload.variants,
    campaign: campaignOut?.payload,
    reel: reelOut?.payload.renderResult,
    qaVerdict: qaOut.payload,
  });

  await persistStage('design-6', qaOut.agentId, 'artifacts/design-6-qa.json', qaOut.payload, m6, ['responsive-media-gate']);

  manifest.completedAt = new Date().toISOString();
  manifest.deliverables = {
    briefPath,
    designMdPath: colorOut.payload.designMdPath,
    tokensJsonPath: colorOut.payload.tokensJsonPath,
    variablesCssPath: colorOut.payload.variablesCssPath,
    elevationCssPath: lightOut.payload.elevationCssPath,
    motionCssPath: motionOut.payload.motionCssPath,
    workbenchHtmlPath,
    variantPaths: layoutOut.payload.variants.map((v) => v.entryHtmlPath),
    logoSheetPath: logoOut.payload.constructionSheetHtmlPath,
    campaignKitPath: campaignOut?.payload.ogImagePath,
    reelMp4Path: reelOut?.payload.renderResult.mp4Path,
  };

  StudioRunManifestSchema.parse(manifest);
  await writeFile(path.join(runDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf-8');
  return manifest;
}
