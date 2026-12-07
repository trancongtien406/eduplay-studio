export async function generateQuestions(topic: string, count: number): Promise<unknown> {
  const provider = (process.env.AI_PROVIDER || 'openai').trim().toLowerCase();
  const key = (process.env.AI_API_KEY || '').trim();
  if (!key || provider === 'none' || provider === 'off') {
    throw new Error('Chưa cấu hình AI_API_KEY');
  }
  if (provider !== 'openai') {
    throw new Error(
      'AI_PROVIDER chưa được hỗ trợ. Dùng openai (hoặc endpoint tương thích qua AI_BASE_URL).',
    );
  }
  const base = (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const model = process.env.AI_MODEL || 'gpt-4o-mini';
  const response = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      model,
      temperature: 0.4,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            'You write classroom questions for a Vietnamese teacher. Return JSON only, shape {"items":[{"type":"MULTIPLE_CHOICE"|"TRUE_FALSE"|"SHORT_ANSWER"|"ORDERING","prompt":"string","options":["string"],"answer":"string","explanation":"string","difficulty":1}]}. MULTIPLE_CHOICE answer must equal one option. ORDERING options are already in the correct order and answer repeats the first option. TRUE_FALSE answer is true or false. SHORT_ANSWER omits options and answer is the accepted phrase. No markdown.',
        },
        { role: 'user', content: `Chủ đề: ${topic}. Số câu: ${count}. Ngôn ngữ: tiếng Việt.` },
      ],
    }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`Nhà cung cấp AI trả về ${response.status}`);
  const body = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  const content = body.choices?.[0]?.message?.content ?? '';
  return JSON.parse(content) as unknown;
}
