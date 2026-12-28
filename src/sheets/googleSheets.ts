import { google, sheets_v4 } from 'googleapis';
import { config } from '../config';
import { ClassifiedJob } from '../types';

const HEADERS = [
  'Ngày thu thập',
  'Vị trí',
  'Công ty',
  'Lương',
  'Địa điểm',
  'Tech Stack',
  'Email HR',
  'Nguồn',
  'Link JD',
  'Fit Score',
  'Tóm tắt',
  'Trạng thái',
];

function parseServiceAccountCredentials(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  if (trimmed.startsWith('{')) {
    return JSON.parse(trimmed) as Record<string, unknown>;
  }
  const decoded = Buffer.from(trimmed, 'base64').toString('utf8');
  return JSON.parse(decoded) as Record<string, unknown>;
}

async function getSheetsClient(): Promise<sheets_v4.Sheets> {
  if (!config.googleServiceAccountJson) {
    throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON is not configured.');
  }
  const credentials = parseServiceAccountCredentials(config.googleServiceAccountJson);
  const auth = new google.auth.GoogleAuth({
    credentials,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });
  return google.sheets({ version: 'v4', auth });
}

async function ensureSheetTab(
  sheets: sheets_v4.Sheets,
  spreadsheetId: string,
  title: string,
  existingTitles: Set<string>
): Promise<void> {
  if (!existingTitles.has(title)) {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: {
        requests: [{ addSheet: { properties: { title } } }],
      },
    });
    existingTitles.add(title);
  }

  const headerRange = `'${title}'!A1:L1`;
  const existingHeader = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: headerRange,
  });

  if (!existingHeader.data.values || existingHeader.data.values.length === 0) {
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: headerRange,
      valueInputOption: 'RAW',
      requestBody: { values: [HEADERS] },
    });
  }
}

async function getExistingUrls(
  sheets: sheets_v4.Sheets,
  spreadsheetId: string,
  title: string
): Promise<Set<string>> {
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `'${title}'!I2:I`,
  });
  const urls = new Set<string>();
  for (const row of res.data.values ?? []) {
    if (row[0]) urls.add(String(row[0]).trim());
  }
  return urls;
}

function toRow(job: ClassifiedJob): (string | number)[] {
  return [
    job.collectedAt.slice(0, 10),
    job.title,
    job.company,
    job.salary,
    job.location,
    job.techStack,
    job.hrEmail,
    job.source,
    job.url,
    job.fitScore,
    job.summary,
    'NEW',
  ];
}

export interface SheetWriteSummary {
  vibeCodeAdded: number;
  beAdded: number;
  skippedDuplicates: number;
}

async function appendViaAppsScript(jobs: ClassifiedJob[]): Promise<SheetWriteSummary> {
  const response = await fetch(config.appsScriptWebhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sheetVibeCode: config.sheetVibeCode,
      sheetBe: config.sheetBe,
      jobs: jobs.map((job) => ({
        category: job.category,
        row: toRow(job),
        url: job.url.trim(),
      })),
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Apps Script HTTP ${response.status}: ${errText}`);
  }

  return (await response.json()) as SheetWriteSummary;
}

export async function appendJobsToSheets(jobs: ClassifiedJob[]): Promise<SheetWriteSummary> {
  const summary: SheetWriteSummary = {
    vibeCodeAdded: 0,
    beAdded: 0,
    skippedDuplicates: 0,
  };

  if (jobs.length === 0) return summary;

  if (config.appsScriptWebhookUrl) {
    return appendViaAppsScript(jobs);
  }

  const sheets = await getSheetsClient();
  const spreadsheetId = config.googleSheetId;

  const meta = await sheets.spreadsheets.get({ spreadsheetId });
  const existingTitles = new Set<string>(
    (meta.data.sheets ?? []).map((s) => s.properties?.title || '').filter(Boolean)
  );

  await ensureSheetTab(sheets, spreadsheetId, config.sheetVibeCode, existingTitles);
  await ensureSheetTab(sheets, spreadsheetId, config.sheetBe, existingTitles);

  const [vibeUrls, beUrls] = await Promise.all([
    getExistingUrls(sheets, spreadsheetId, config.sheetVibeCode),
    getExistingUrls(sheets, spreadsheetId, config.sheetBe),
  ]);

  const vibeRows: (string | number)[][] = [];
  const beRows: (string | number)[][] = [];

  for (const job of jobs) {
    if (job.category === 'Vibe Code') {
      if (vibeUrls.has(job.url.trim())) {
        summary.skippedDuplicates++;
        continue;
      }
      vibeUrls.add(job.url.trim());
      vibeRows.push(toRow(job));
    } else if (job.category === 'BE') {
      if (beUrls.has(job.url.trim())) {
        summary.skippedDuplicates++;
        continue;
      }
      beUrls.add(job.url.trim());
      beRows.push(toRow(job));
    }
  }

  if (vibeRows.length > 0) {
    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: `'${config.sheetVibeCode}'!A:L`,
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: vibeRows },
    });
    summary.vibeCodeAdded = vibeRows.length;
  }

  if (beRows.length > 0) {
    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: `'${config.sheetBe}'!A:L`,
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: beRows },
    });
    summary.beAdded = beRows.length;
  }

  return summary;
}
