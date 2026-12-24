export const WORD_LIMIT = 100;

export const countWords = (text: string): number => text.match(/\S+/g)?.length ?? 0;

export const wordsOver = (text: string): number => Math.max(0, countWords(text) - WORD_LIMIT);
