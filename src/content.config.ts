import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const text = z.object({ fr: z.string(), en: z.string() });
const json = (name: string) => glob({ pattern: '*.json', base: `./src/content/${name}` });

export const collections = {
  projects: defineCollection({
    loader: json('projects'),
    schema: z.object({
      order: z.number(),
      title: z.string(),
      titleEn: z.string().optional(),
      summary: text,
      tags: z.array(z.string()).max(4),
      image: z.string().optional(),
      github: z.string().optional(),
      pdf: z.string().optional(),
      pdfExpected: z.boolean().optional(),
    }),
  }),
  skills: defineCollection({
    loader: json('skills'),
    schema: z.object({ order: z.number(), title: z.string(), titleEn: z.string().optional(), items: z.array(z.string()) }),
  }),
  journey: defineCollection({
    loader: json('journey'),
    schema: z.object({ order: z.number(), period: text, place: z.string(), role: text, detail: text }),
  }),
};
