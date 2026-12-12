import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normId = id.replace(/\\/g, '/');
          if (normId.includes('node_modules/react') || normId.includes('node_modules/react-dom')) {
            return 'vendor-react';
          }
          if (normId.includes('node_modules/lucide-react')) {
            return 'vendor-icons';
          }
          if (
            normId.includes('/idiomData.') ||
            (normId.includes('/packages/core/') && normId.includes('/idioms.'))
          ) {
            return 'data-idioms';
          }
          if (normId.includes('/v060VocabularyData.')) {
            return 'data-idioms-ext';
          }
          if (
            normId.includes('/verbalQuality.') ||
            normId.includes('/v023VerbalQuality.') ||
            normId.includes('/v023VerbalSourceData.')
          ) {
            return 'data-verbal-shared';
          }
          if (
            normId.includes('/idiomContextDrills.') ||
            normId.includes('/v040VerbalTransferData.') ||
            normId.includes('/verbalXray.')
          ) {
            return 'data-idiom-context';
          }
          if (normId.includes('/readingFragments.') || normId.includes('/verbalReadingV020.')) {
            return 'data-reading-fragments';
          }
          const shardMatch = normId.match(/\/searchIndex\.([a-z_]+)\.generated\.json$/);
          if (shardMatch) {
            return `data-search-index-${shardMatch[1]}`;
          }
          if (normId.includes('/searchIndex.generated.json')) {
            return 'data-search-index';
          }
          if (
            normId.includes('/verbalCorpus.') ||
            normId.includes('/verbal-corpus.json') ||
            normId.includes('/verbalAnalytics.')
          ) {
            return 'data-verbal-corpus';
          }
          if (normId.includes('/markLecture.')) {
            return 'data-mark-lecture';
          }
          if (
            normId.includes('/packages/core/') &&
            (normId.includes('/shenlun.') || normId.includes('/shenlunV060Data.'))
          ) {
            return 'data-shenlun';
          }
          if (
            normId.includes('/packages/core/') &&
            (normId.includes('/theory.') || normId.includes('/theoryV020Data.'))
          ) {
            return 'data-theory';
          }
          if (
            normId.includes('/packages/core/') &&
            (normId.includes('/judgment.') ||
              normId.includes('/v040JudgmentTransferData.') ||
              normId.includes('/logicProEngine.') ||
              normId.includes('/spatialEngine.'))
          ) {
            return 'data-judgment';
          }
          if (normId.includes('/packages/core/') && normId.includes('/majorDefinitionData.')) {
            return 'data-judgment-def';
          }
          if (
            normId.includes('/packages/core/') &&
            (normId.includes('/majorAnalogyData.') ||
              normId.includes('/providedAnalogyData.') ||
              normId.includes('/providedAnalogyGroup2Data.'))
          ) {
            return 'data-judgment-analogy';
          }
          if (normId.includes('/packages/core/') && normId.includes('/transferEngine.')) {
            return 'data-transfer-engine';
          }
          if (
            normId.includes('/packages/core/') &&
            (normId.includes('/fsrsPro.') || normId.includes('/weeklyReport.'))
          ) {
            return 'data-v020-engines';
          }
          if (
            normId.includes('/packages/core/') &&
            (normId.includes('/v030VerbalJudgmentMicro.') ||
              normId.includes('/v030ScienceHumanitiesMicro.') ||
              normId.includes('/v030MicroHub.') ||
              normId.includes('/v040ExamMicro.') ||
              normId.includes('/v040MasteryDiagnostics.') ||
              normId.includes('/v100UnifiedEngine.') ||
              normId.includes('/v050MaturityEngine.') ||
              normId.includes('/v060PersonalMemory.'))
          ) {
            return 'data-v030-drills';
          }
          if (normId.includes('/packages/core/') && normId.includes('/v060ReflexMicro.')) {
            return 'data-v060-reflex';
          }
          if (normId.includes('/packages/core/') && normId.includes('/v070ReflexScience.')) {
            return 'data-v070-reflex-sci';
          }
          if (normId.includes('/packages/core/') && normId.includes('/v070ReflexHumanities.')) {
            return 'data-v070-reflex-hum';
          }
          if (normId.includes('/packages/core/') && normId.includes('/v070MemoryOs.')) {
            return 'data-v070-memory-os';
          }
          if (normId.includes('/packages/core/') && normId.includes('/v080CoachEngine.')) {
            return 'data-v080-coach';
          }
          if (normId.includes('/packages/core/') && normId.includes('/v080AdvancedDrills.')) {
            return 'data-v080-drills';
          }
          if (normId.includes('/packages/core/') && normId.includes('/v090MaturityOs.')) {
            return 'data-v090-maturity';
          }
          if (normId.includes('/packages/core/') && (normId.includes('/v100ContentExpansion.') || normId.includes('/v100Wave2Expansion.'))) {
            return 'data-v100-expansion';
          }
          if (normId.includes('/packages/core/') && normId.includes('/v100ReleaseEngine.')) {
            return 'data-v100-release';
          }
          if (normId.includes('/packages/core/') && (normId.includes('/v100MegaContent.') || normId.includes('/v100MegaEngine.'))) {
            return 'data-v100-mega';
          }
          if (
            normId.includes('/packages/core/') &&
            (normId.includes('/commonSense.') ||
              normId.includes('/commonSenseCards.') ||
              normId.includes('/commonSenseV020Cards.'))
          ) {
            return 'data-common-sense';
          }
          if (
            normId.includes('/packages/core/') &&
            (normId.includes('/dataAnalysisSets.') ||
              normId.includes('/dataAnalysisV020Sets.') ||
              normId.includes('/estimationCoach.') ||
              normId.includes('/dataAnalysisTraps.') ||
              normId.includes('/speedDiagnosis.'))
          ) {
            return 'data-da-sets';
          }
          if (
            normId.includes('/packages/core/') &&
            (normId.includes('/quantTemplates.') || normId.includes('/quantV020Templates.'))
          ) {
            return 'data-quant-templates';
          }
          if (normId.includes('/packages/core/') && normId.includes('/verbalExtra.')) {
            return 'data-verbal-extra';
          }
          if (
            normId.includes('/packages/core/') &&
            (normId.includes('/shenlunWorkshop.') || normId.includes('/shenlunV020Coach.'))
          ) {
            return 'data-shenlun-workshop';
          }
          if (normId.includes('/packages/core/') && normId.includes('/microMock.')) {
            return 'data-micro-mock';
          }
          const CORE_BASE_FILES = new Set([
            'math.js',
            'cognitive.js',
            'idiomState.js',
            'storage.js',
            'lectureMeta.js',
            'contentStats.js',
            'examProfile.js',
            'cheatsheet.js',
            'dataAnalysis.js',
            'numberSeries.js',
            'warmup.js',
            'types.js',
          ]);
          const file = normId.split('/').pop() ?? '';
          if (CORE_BASE_FILES.has(file) && normId.includes('/packages/core/')) {
            return 'core-base';
          }
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3870',
        changeOrigin: true,
      },
    },
  },
});
