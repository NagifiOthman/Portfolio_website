import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/** `sample: true` marks placeholder content. It renders with a visible "Sample" label. */
const sample = z.boolean().default(false);

/**
 * One record per internship term: structured data for the homepage, the recruiter summary and
 * the terminal. The stories themselves are blog posts, linked by `story`.
 */
const internships = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/internships' }),
  schema: z.object({
    /** Official job title, exactly as on the resume. */
    role: z.string(),
    organization: z.string(),
    /** Team name as the owner writes it. Acronyms stay as they are. */
    team: z.string().optional(),
    /** The position's dates as the resume gives them (month precision). */
    start: z.coerce.date(),
    end: z.coerce.date().optional(),
    /** Names the term when the resume's dates cover more than one, e.g. "First four months". */
    term: z.string().optional(),
    /** Career order, oldest first. */
    order: z.number(),
    /** One line for the recruiter summary. */
    summary: z.string(),
    /** Slug of the blog post that tells this story. */
    story: z.string(),
    /** Shown as "strongest experience" in the recruiter summary. Defaults to the latest. */
    featured: z.boolean().default(false),
    sample,
  }),
});

export const CATEGORIES = ['Entrepreneurship', 'Automation', 'Software Engineering'] as const;

const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    /** When the post was written. Never an internship date. */
    date: z.coerce.date(),
    description: z.string(),
    category: z.enum(CATEGORIES),
    tags: z.array(z.string()).default([]),
    /** Breaks ties between posts written on the same day: lower comes first. */
    order: z.number().default(0),
    draft: z.boolean().default(false),
    sample,
  }),
});

/** Bug Graveyard articles. They live behind the puzzle, at /after-hours/<id>/. */
const bugs = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/bugs' }),
  schema: z.object({
    title: z.string(),
    /** One line under the title, e.g. the systems involved. */
    deck: z.string(),
    description: z.string(),
    /** The headstone: four short lines shown in the graveyard list. */
    causeOfDeath: z.string(),
    symptoms: z.string(),
    resurrection: z.string(),
    status: z.string(),
    order: z.number().default(0),
    sample,
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    status: z.string(),
    works: z.string(),
    hard: z.string(),
    links: z.array(z.object({ label: z.string(), href: z.url() })).default([]),
    order: z.number().default(0),
    sample,
  }),
});

export const collections = { internships, blog, bugs, projects };
