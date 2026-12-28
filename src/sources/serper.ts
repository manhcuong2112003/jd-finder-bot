import { config } from '../config';
import { RawJob } from '../types';

interface SearchQuerySpec {
  query: string;
  hint: 'Vibe Code' | 'BE';
}

const HANOI_FILTER = '("Hà Nội" OR "Hanoi" OR "Cầu Giấy" OR "Nam Từ Liêm" OR "Thanh Xuân" OR "Đống Đa")';
const EXCLUDE_NOISE = '-"gia sư" -"giáo viên" -"giảng viên" -"trợ giảng" -"tuyển sinh" -"bán hàng" -"telesale" -"TP.HCM" -"Hồ Chí Minh"';

const DEFAULT_QUERIES: SearchQuerySpec[] = [
  // Vibe Code / AI-assisted dev / Automation IT at Hanoi
  {
    query: `site:facebook.com/groups ("vibe code" OR "vibe coding" OR "cursor" OR "ai developer") ("tuyển" OR "hiring") ${HANOI_FILTER} ${EXCLUDE_NOISE}`,
    hint: 'Vibe Code',
  },
  {
    query: `site:topcv.vn ("AI" OR "automation" OR "low-code" OR "n8n") ("developer" OR "lập trình viên" OR "software") ${HANOI_FILTER} ${EXCLUDE_NOISE}`,
    hint: 'Vibe Code',
  },
  {
    query: `site:linkedin.com/jobs ("AI Engineer" OR "Automation Engineer" OR "Fullstack") ("Hanoi" OR "Hà Nội") ${EXCLUDE_NOISE}`,
    hint: 'Vibe Code',
  },
  // Back-End (Node.js / NestJS / Java Spring Boot / Python, 10-15M, Junior/Fresher+) at Hanoi
  {
    query: `site:topcv.vn ("Backend" OR "Back-end") ("NodeJS" OR "NestJS" OR "Java" OR "Python") ("10" OR "12" OR "15") ${HANOI_FILTER} ${EXCLUDE_NOISE}`,
    hint: 'BE',
  },
  {
    query: `site:itviec.com ("Backend" OR "Back-end") ("NodeJS" OR "NestJS" OR "Spring Boot" OR "Python") ("Hanoi" OR "Hà Nội") ${EXCLUDE_NOISE}`,
    hint: 'BE',
  },
  {
    query: `site:linkedin.com/jobs ("Backend Developer" OR "Back-End Developer") ("Node.js" OR "NestJS" OR "Java" OR "Python") ("Hanoi" OR "Hà Nội") ${EXCLUDE_NOISE}`,
    hint: 'BE',
  },
  {
    query: `site:facebook.com/groups ("tuyển backend" OR "tuyển back-end" OR "tuyển nodejs" OR "tuyển java" OR "tuyển python") ${HANOI_FILTER} ${EXCLUDE_NOISE}`,
    hint: 'BE',
  },
];

function detectSource(url: string): string {
  const lower = url.toLowerCase();
  if (lower.includes('facebook.com')) return 'Facebook';
  if (lower.includes('topcv.vn')) return 'TopCV';
  if (lower.includes('itviec.com')) return 'ITviec';
  if (lower.includes('linkedin.com')) return 'LinkedIn';
  return 'Web';
}

interface SerperOrganicResult {
  title?: string;
  link?: string;
  snippet?: string;
  date?: string;
}

interface SerperResponse {
  organic?: SerperOrganicResult[];
}

export async function fetchJobsFromSerper(): Promise<RawJob[]> {
  if (!config.serperApiKey) {
    console.warn('[Serper] SERPER_API_KEY is not set; skipping automated search.');
    return [];
  }

  const seenUrls = new Set<string>();
  const results: RawJob[] = [];

  for (const spec of DEFAULT_QUERIES) {
    try {
      const response = await fetch('https://google.serper.dev/search', {
        method: 'POST',
        headers: {
          'X-API-KEY': config.serperApiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          q: spec.query,
          gl: 'vn',
          hl: 'vi',
          num: 10,
          tbs: 'qdr:w', // past week
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        console.error(`[Serper] HTTP ${response.status} for query "${spec.query}": ${errText}`);
        continue;
      }

      const data = (await response.json()) as SerperResponse;
      for (const item of data.organic ?? []) {
        if (!item.link || !item.title || seenUrls.has(item.link)) continue;
        seenUrls.add(item.link);
        results.push({
          title: item.title,
          url: item.link,
          snippet: item.snippet || '',
          source: detectSource(item.link),
          queryCategoryHint: spec.hint,
          publishedHint: item.date,
        });
      }
    } catch (err) {
      console.error(`[Serper] Failed query "${spec.query}":`, err);
    }
  }

  return results;
}
