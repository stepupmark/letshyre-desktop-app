// A guide for the candidate. Nothing is cut and nothing waits for a shorter answer.
export const WORD_GUIDE = 100;

// Splitting on spaces would count a whole Japanese sentence as one word.
const splitter = new Intl.Segmenter(undefined, { granularity: "word" });

export const countWords = (text: string): number =>
  [...splitter.segment(text)].filter(({ isWordLike }) => isWordLike).length;
