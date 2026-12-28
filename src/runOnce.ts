import { runJdPipeline } from './jobRunner';

async function main(): Promise<void> {
  console.log('[RunOnce] Starting JD Finder pipeline...');
  const result = await runJdPipeline();
  console.log('[RunOnce] Completed:', JSON.stringify(result, null, 2));
}

main().catch((err) => {
  console.error('[RunOnce] Fatal error:', err);
  process.exit(1);
});
