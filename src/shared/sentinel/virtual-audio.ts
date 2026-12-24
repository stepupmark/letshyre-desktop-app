const VIRTUAL_AUDIO_KEYWORDS = [
  "vb-cable",
  "vb-audio",
  "voicemeeter",
  "virtual cable",
  "blackhole",
  "soundflower",
  "loopback audio",
  "virtual audio",
  "cable input",
  "cable output",
];

// Apart from the other deep rules, so the interview page can use it without the blocklists.
export const isVirtualAudio = (label: string): boolean => {
  const name = label.toLowerCase();
  return VIRTUAL_AUDIO_KEYWORDS.some((keyword) => name.includes(keyword));
};
