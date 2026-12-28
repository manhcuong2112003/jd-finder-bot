import { GoogleGenAI } from '@google/genai';
import { config } from '../config';
import { ClassifiedJob, JobCategory, RawJob } from '../types';

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
const EXCLUDE_KEYWORDS = [
  'gia sư',
  'giáo viên',
  'giảng viên',
  'trợ giảng',
  'dạy học',
  'tuyển sinh',
  'telesale',
  'bán hàng',
  'nhân viên kinh doanh',
  'cskh',
  'hồ chí minh',
  'tp.hcm',
  'tp hcm',
  'sài gòn',
  'đà nẵng',
  'bình dương',
  'cần thơ',
];

const VIBE_KEYWORDS = [
  'vibe code',
  'vibe coding',
  'cursor',
  'ai agent',
  'ai developer',
  'ai engineer',
  'automation',
  'n8n',
  'make.com',
  'low-code',
  'no-code',
  'prompt engineer',
  'ai coder',
];
const BE_KEYWORDS = [
  'backend',
  'back-end',
  'lập trình viên',
  'software engineer',
  'software developer',
  'node.js',
  'nodejs',
  'nestjs',
  'express',
  'java',
  'spring boot',
  'python',
  'fastapi',
  'django',
  'postgresql',
  'mysql',
  'rest api',
];

function extractEmail(text: string): string {
  const match = text.match(EMAIL_REGEX);
  return match ? match[0] : '';
}

function classifyFallback(job: RawJob): ClassifiedJob {
  const combined = `${job.title} ${job.snippet}`.toLowerCase();

  if (EXCLUDE_KEYWORDS.some((kw) => combined.includes(kw))) {
    return {
      category: 'SKIP',
      title: job.title,
      company: '',
      salary: '',
      location: '',
      techStack: '',
      hrEmail: '',
      source: job.source,
      url: job.url,
      fitScore: 0,
      summary: '',
      collectedAt: new Date().toISOString(),
    };
  }

  const isVibe = VIBE_KEYWORDS.some((kw) => combined.includes(kw));
  const isBe = BE_KEYWORDS.some((kw) => combined.includes(kw));

  let category: JobCategory = 'SKIP';
  if (isVibe && (isBe || combined.includes('developer') || combined.includes('lập trình') || combined.includes('engineer') || combined.includes('code'))) {
    category = 'Vibe Code';
  } else if (isBe) {
    category = 'BE';
  }

  return {
    category,
    title: job.title,
    company: '',
    salary: '10-15M (chưa rõ)',
    location: 'Hà Nội',
    techStack: '',
    hrEmail: extractEmail(`${job.title} ${job.snippet}`),
    source: job.source,
    url: job.url,
    fitScore: category === 'SKIP' ? 0 : 6,
    summary: job.snippet.slice(0, 240),
    collectedAt: new Date().toISOString(),
  };
}

interface GeminiClassification {
  category: JobCategory;
  title: string;
  company: string;
  salary: string;
  location: string;
  techStack: string;
  hrEmail: string;
  fitScore: number;
  summary: string;
}

export async function classifyJobs(jobs: RawJob[]): Promise<ClassifiedJob[]> {
  if (jobs.length === 0) return [];

  if (!config.geminiApiKey) {
    console.warn('[Classifier] GEMINI_API_KEY is not set; using keyword fallback.');
    return jobs.map(classifyFallback).filter((j) => j.category !== 'SKIP');
  }

  const ai = new GoogleGenAI({ apiKey: config.geminiApiKey });
  const classified: ClassifiedJob[] = [];

  // Process in batches of 10 to stay well within free-tier rate limits
  const batchSize = 10;
  for (let i = 0; i < jobs.length; i += batchSize) {
    const batch = jobs.slice(i, i + batchSize);
    const prompt = `Bạn là trợ lý lọc JD cho ứng viên IT tại HÀ NỘI:
- Điểm mạnh: Vibe Code (lập trình viên dùng AI/Cursor, Automation, Cloudflare Workers, Webhook), Back-End (Node.js/NestJS, Java Spring Boot, Python, PostgreSQL/MySQL, Docker).
- Điều kiện BẮT BUỘC:
  1. CHỈ NHẬN công việc Lập trình / Phát triển phần mềm / IT Kỹ thuật.
  2. CHỈ NHẬN địa điểm tại HÀ NỘI (loại bỏ TP.HCM, Đà Nẵng, hoặc tỉnh khác).
  3. Mức lương mục tiêu: 10-15 triệu VND (Junior/Fresher+). Nếu yêu cầu Senior >25M hoặc >=3-5 năm kinh nghiệm bắt buộc thì đánh dấu SKIP.
  4. LOẠI BỎ NGAY (SKIP): gia sư, giáo viên, giảng viên, trợ giảng, tuyển sinh, sales, marketing, content, CSKH, design thuần, hoặc tin không phải tuyển lập trình viên.
- Phân loại mỗi job vào đúng 1 trong 3 giá trị:
  + "Vibe Code": Job lập trình với AI, Vibe Coding, Automation Developer, Low-code/No-code Developer, AI Engineer.
  + "BE": Job Back-End Developer (Node.js, NestJS, Java, Python, SQL, API).
  + "SKIP": Không đạt điều kiện trên.

Trả về JSON array có đúng ${batch.length} phần tử theo thứ tự đầu vào, mỗi phần tử gồm:
{
  "category": "Vibe Code" | "BE" | "SKIP",
  "title": "tên vị trí ngắn gọn",
  "company": "tên công ty nếu có, không có để trống",
  "salary": "mức lương trích xuất được hoặc 'Thỏa thuận'",
  "location": "địa điểm hoặc 'Remote'",
  "techStack": "các công nghệ chính ngăn cách bởi dấu phẩy",
  "hrEmail": "email liên hệ nếu có trong text, không có để trống",
  "fitScore": 1-10,
  "summary": "tóm tắt 1-2 câu tiếng Việt"
}

Danh sách đầu vào:
${JSON.stringify(
  batch.map((j, idx) => ({
    index: idx,
    source: j.source,
    hint: j.queryCategoryHint || '',
    title: j.title,
    snippet: j.snippet,
    url: j.url,
  })),
  null,
  2
)}`;

    try {
      const response = await ai.models.generateContent({
        model: config.geminiModel,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        },
      });

      const rawText = response.text || '[]';
      const parsed = JSON.parse(rawText) as GeminiClassification[];

      batch.forEach((rawJob, idx) => {
        const item = parsed[idx];
        if (!item) {
          const fb = classifyFallback(rawJob);
          if (fb.category !== 'SKIP') classified.push(fb);
          return;
        }
        if (item.category === 'SKIP') return;

        classified.push({
          category: item.category === 'Vibe Code' ? 'Vibe Code' : 'BE',
          title: item.title || rawJob.title,
          company: item.company || '',
          salary: item.salary || 'Thỏa thuận',
          location: item.location || '',
          techStack: item.techStack || '',
          hrEmail: item.hrEmail || extractEmail(`${rawJob.title} ${rawJob.snippet}`),
          source: rawJob.source,
          url: rawJob.url,
          fitScore: Number(item.fitScore) || 7,
          summary: item.summary || rawJob.snippet.slice(0, 240),
          collectedAt: new Date().toISOString(),
        });
      });
    } catch (err) {
      console.error('[Classifier] Gemini batch failed, falling back to rules:', err);
      for (const rawJob of batch) {
        const fb = classifyFallback(rawJob);
        if (fb.category !== 'SKIP') classified.push(fb);
      }
    }
  }

  return classified;
}
