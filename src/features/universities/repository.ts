import { universitySamples } from '@/data/mocks/universities';

export function listUniversities() {
  return universitySamples;
}

export function findUniversity(slug: string) {
  return universitySamples.find((university) => university.slug === slug);
}
