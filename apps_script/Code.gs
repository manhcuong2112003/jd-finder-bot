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

function getOrCreateSheet(ss, name) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
  }
  return sheet;
}

function getExistingUrls(sheet) {
  const lastRow = sheet.getLastRow();
  const urls = new Set();
  if (lastRow < 2) return urls;
  const values = sheet.getRange(2, 9, lastRow - 1, 1).getValues();
  for (let i = 0; i < values.length; i++) {
    const val = String(values[i][0] || '').trim();
    if (val) urls.add(val);
  }
  return urls;
}

function doPost(e) {
  const payload = JSON.parse(e.postData.contents || '{}');
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const vibeSheet = getOrCreateSheet(ss, payload.sheetVibeCode || 'Vibe Code');
  const beSheet = getOrCreateSheet(ss, payload.sheetBe || 'BE');

  const vibeUrls = getExistingUrls(vibeSheet);
  const beUrls = getExistingUrls(beSheet);

  let vibeCodeAdded = 0;
  let beAdded = 0;
  let skippedDuplicates = 0;

  const jobs = payload.jobs || [];
  for (let i = 0; i < jobs.length; i++) {
    const job = jobs[i];
    const url = String(job.url || '').trim();
    if (job.category === 'Vibe Code') {
      if (vibeUrls.has(url)) {
        skippedDuplicates++;
        continue;
      }
      vibeUrls.add(url);
      vibeSheet.appendRow(job.row);
      vibeCodeAdded++;
    } else if (job.category === 'BE') {
      if (beUrls.has(url)) {
        skippedDuplicates++;
        continue;
      }
      beUrls.add(url);
      beSheet.appendRow(job.row);
      beAdded++;
    }
  }

  return ContentService.createTextOutput(
    JSON.stringify({ vibeCodeAdded, beAdded, skippedDuplicates })
  ).setMimeType(ContentService.MimeType.JSON);
}
