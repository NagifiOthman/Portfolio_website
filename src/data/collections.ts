import { getCollection, type CollectionEntry } from 'astro:content';
import { readingMinutes } from './reading';

export type Internship = CollectionEntry<'internships'>;
export type Post = CollectionEntry<'blog'>;
export type Bug = CollectionEntry<'bugs'>;

/** Newest first, in career order (terms of one position share their dates). */
export async function getInternships(): Promise<Internship[]> {
  const entries = await getCollection('internships');
  return entries.toSorted((a, b) => b.data.order - a.data.order);
}

/** Published posts, newest first; posts from the same day keep their `order`. Drafts only in dev. */
export async function getPublishedPosts(): Promise<Post[]> {
  const entries = await getCollection('blog', ({ data }) => import.meta.env.DEV || !data.draft);
  return entries.toSorted(
    (a, b) => b.data.date.getTime() - a.data.date.getTime() || a.data.order - b.data.order,
  );
}

export const postMinutes = (post: Post | Bug): number => readingMinutes(post.body ?? '');

export async function getBugs(): Promise<Bug[]> {
  const entries = await getCollection('bugs');
  return entries.toSorted((a, b) => a.data.order - b.data.order);
}

export const bugPath = (bug: Bug): string => `/after-hours/${bug.id}/`;

/** Every page of the hidden section. A pending destination must be one of these. */
export async function getNightRoutes(): Promise<string[]> {
  return ['/after-hours/', ...(await getBugs()).map(bugPath)];
}

export async function getProjects() {
  const entries = await getCollection('projects');
  return entries.toSorted((a, b) => a.data.order - b.data.order);
}

const monthYear = new Intl.DateTimeFormat('en', {
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const fullDate = new Intl.DateTimeFormat('en', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

export const formatMonth = (date: Date) => monthYear.format(date);
export const formatDate = (date: Date) => fullDate.format(date);

export function formatRange(start: Date, end?: Date): string {
  return `${formatMonth(start)} – ${end ? formatMonth(end) : 'present'}`;
}
