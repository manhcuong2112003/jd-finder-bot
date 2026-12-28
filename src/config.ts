import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT || 3000),
  cronSchedule: process.env.CRON_SCHEDULE || '0 */6 * * *',
  runOnStartup: process.env.RUN_ON_STARTUP === 'true',
  botApiKey: process.env.BOT_API_KEY || '',
  serperApiKey: process.env.SERPER_API_KEY || '',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  googleSheetId:
    process.env.GOOGLE_SHEET_ID || '1asU-LF-xFniIGfjf5NuL8Jp7bwZK28bo9HGND-oOILY',
  sheetVibeCode: process.env.SHEET_VIBE_CODE || 'Vibe Code',
  sheetBe: process.env.SHEET_BE || 'BE',
  googleServiceAccountJson: process.env.GOOGLE_SERVICE_ACCOUNT_JSON || '',
  appsScriptWebhookUrl: process.env.APPS_SCRIPT_WEBHOOK_URL || '',
};
