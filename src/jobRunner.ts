import { classifyJobs } from './classifier/gemini';
import { appendJobsToSheets, SheetWriteSummary } from './sheets/googleSheets';
import { fetchJobsFromSerper } from './sources/serper';
import { RawJob } from './types';

export interface RunResult {
  fetchedCount: number;
  classifiedCount: number;
  sheetSummary: SheetWriteSummary;
}

export async function runJdPipeline(): Promise<RunResult> {
  const rawJobs = await fetchJobsFromSerper();
  const classifiedJobs = await classifyJobs(rawJobs);
  const sheetSummary = await appendJobsToSheets(classifiedJobs);

  return {
    fetchedCount: rawJobs.length,
    classifiedCount: classifiedJobs.length,
    sheetSummary,
  };
}

export async function ingestManualJobs(items: RawJob[]): Promise<RunResult> {
  const classifiedJobs = await classifyJobs(items);
  const sheetSummary = await appendJobsToSheets(classifiedJobs);

  return {
    fetchedCount: items.length,
    classifiedCount: classifiedJobs.length,
    sheetSummary,
  };
}
