export const DEDICATION = Object.freeze({
  themeId: 'pinkGold',
  greeting: 'Merry Christmas',
  blessing: Object.freeze({
    to: 'TO: 小程同学',
    lines: Object.freeze([
      '冬天总是很适合慢慢期待，不用许多么宏大的愿望，',
      '愿你往后的日子少一点疲惫，多一点惊喜，',
      '一直被善意和温柔包围。',
    ]),
    sender: '',
    fireworkText: '圣诞快乐',
  }),
  photos: Object.freeze(Array.from({ length: 16 }, (_, index) => {
    const id = `photo-${String(index + 1).padStart(2, '0')}`;
    return Object.freeze({ id, url: `${import.meta.env?.BASE_URL ?? './'}photos/${id}.webp` });
  })),
  music: `${import.meta.env?.BASE_URL ?? './'}audio/christmas-loop.mp3`,
});
