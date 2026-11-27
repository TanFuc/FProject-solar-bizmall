import { generateHashtags, removeVietnameseDiacritics } from './hashtagPipeline';

type KeywordInput = { topic: string; context: string; seeds: string };

self.addEventListener('message', (event: MessageEvent<KeywordInput>) => {
  const { topic, context, seeds } = event.data;
  const phrases = seeds.split(/[\n,]/).map(value => value.trim()).filter(Boolean);
  const candidates = [topic, ...phrases, ...context.split(/[\n;.!?]/).map(value => value.trim()).filter(value => value.length >= 8 && value.length <= 70)];
  const seen = new Set<string>();
  const keywords = candidates.filter(value => {
    const key = removeVietnameseDiacritics(value).toLowerCase().replace(/\s+/g, ' ');
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 12);
  self.postMessage({ keywords, hashtags: generateHashtags(topic, context, keywords, 12) });
});
