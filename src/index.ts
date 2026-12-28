import express, { NextFunction, Request, Response } from 'express';
import cron from 'node-cron';
import { config } from './config';
import { ingestManualJobs, runJdPipeline } from './jobRunner';
import { RawJob } from './types';

const app = express();
app.use(express.json({ limit: '1mb' }));

let isRunning = false;

function requireBotAuth(req: Request, res: Response, next: NextFunction): void {
  if (!config.botApiKey) {
    next();
    return;
  }
  const provided = req.header('x-bot-key') || req.query.key;
  if (provided !== config.botApiKey) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  next();
}

app.get('/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    isRunning,
    cronSchedule: config.cronSchedule,
    sheetId: config.googleSheetId,
  });
});

app.post('/run', requireBotAuth, (_req: Request, res: Response) => {
  if (isRunning) {
    res.status(409).json({ error: 'Pipeline is already running' });
    return;
  }
  isRunning = true;
  res.status(202).json({
    ok: true,
    status: 'accepted',
    message: 'JD Finder pipeline started in background.',
  });

  void runJdPipeline()
    .then((result) => {
      console.log('[API /run] Completed:', JSON.stringify(result));
    })
    .catch((err) => {
      console.error('[API /run] Background error:', err);
    })
    .finally(() => {
      isRunning = false;
    });
});

/**
 * Manual ingest endpoint for Facebook private group posts or pasted JD links.
 * Body: { title: string, url: string, snippet: string, source?: string } or array of items.
 */
app.post('/ingest', requireBotAuth, async (req: Request, res: Response) => {
  const payload = Array.isArray(req.body) ? req.body : [req.body];
  const items: RawJob[] = payload
    .filter((item) => item && typeof item.url === 'string' && typeof item.title === 'string')
    .map((item) => ({
      title: String(item.title),
      url: String(item.url),
      snippet: String(item.snippet || ''),
      source: String(item.source || 'Manual'),
      queryCategoryHint:
        item.category === 'Vibe Code' || item.category === 'BE' ? item.category : undefined,
    }));

  if (items.length === 0) {
    res.status(400).json({ error: 'Provide { title, url, snippet } or an array of such objects.' });
    return;
  }

  try {
    const result = await ingestManualJobs(items);
    res.json({ ok: true, result });
  } catch (err) {
    console.error('[API /ingest] Error:', err);
    res.status(500).json({ ok: false, error: (err as Error).message });
  }
});

app.listen(config.port, () => {
  console.log(`[Server] JD Finder Bot listening on port ${config.port}`);

  if (cron.validate(config.cronSchedule)) {
    cron.schedule(config.cronSchedule, async () => {
      if (isRunning) return;
      isRunning = true;
      try {
        console.log('[Cron] Running scheduled JD search...');
        const result = await runJdPipeline();
        console.log('[Cron] Done:', JSON.stringify(result));
      } catch (err) {
        console.error('[Cron] Error:', err);
      } finally {
        isRunning = false;
      }
    });
    console.log(`[Cron] Scheduled with "${config.cronSchedule}"`);
  } else {
    console.warn(`[Cron] Invalid CRON_SCHEDULE "${config.cronSchedule}", scheduler disabled.`);
  }

  if (config.runOnStartup) {
    void runJdPipeline()
      .then((res) => console.log('[Startup] Initial run:', JSON.stringify(res)))
      .catch((err) => console.error('[Startup] Initial run error:', err));
  }
});
