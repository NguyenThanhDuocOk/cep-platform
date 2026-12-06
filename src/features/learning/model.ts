export const tracks = ['hsk', 'hskk', 'csca', 'ielts'] as const;
export type Track = typeof tracks[number];
export function isTrack(value: string): value is Track {
  return tracks.some(track => track === value);
}

export const mediaTypes = {
  pdf: { name: 'document.pdf', mime: 'application/pdf' },
  video: { name: 'lesson.mp4', mime: 'video/mp4' },
  audio: { name: 'audio.mp3', mime: 'audio/mpeg' },
} as const;
export type Media = keyof typeof mediaTypes;
export const mediaKinds = Object.keys(mediaTypes) as Media[];

export type Lesson = {
  id: string; track: Track; chapter: string; title: string; language: string;
  objective: string; body: string; source: string; status: string;
  pdf: string | null; video: string | null; audio: string | null;
};
export const lessonFields = 'id,track,chapter,title,language,objective,body,source,status,pdf,video,audio';
export const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
