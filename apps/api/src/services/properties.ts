import type { Prisma, Property as DbProperty, PropertyImage } from '@prisma/client';
import { propertyFilterSchema } from '@srinivasa/shared';
import type { z } from 'zod';

type Filter = z.output<typeof propertyFilterSchema>;
type WithImages = DbProperty & { images: PropertyImage[] };

export function buildPropertyWhere(f: Filter, extra: Prisma.PropertyWhereInput = {}): Prisma.PropertyWhereInput {
  const and: Prisma.PropertyWhereInput[] = [extra];
  if (f.location) and.push({ location: { contains: f.location, mode: 'insensitive' } });
  if (f.type) and.push({ type: f.type });
  if (f.status) and.push({ status: f.status });
  if (f.bhk) and.push({ bhk: f.bhk });
  // Range overlap: a property matches a budget if any of its price range falls inside it.
  if (f.minBudgetLakh !== undefined) and.push({ priceMaxLakh: { gte: f.minBudgetLakh } });
  if (f.maxBudgetLakh !== undefined) and.push({ priceMinLakh: { lte: f.maxBudgetLakh } });
  if (f.minSize !== undefined) and.push({ sizeMaxSqft: { gte: f.minSize } });
  if (f.maxSize !== undefined) and.push({ sizeMinSqft: { lte: f.maxSize } });
  if (f.q) {
    and.push({
      OR: [
        { title: { contains: f.q, mode: 'insensitive' } },
        { location: { contains: f.q, mode: 'insensitive' } },
        { reraNumber: { contains: f.q, mode: 'insensitive' } },
      ],
    });
  }
  return { AND: and };
}

export const imagesInclude = { images: { orderBy: { sortOrder: 'asc' as const } } };

export function toPublicProperty(p: WithImages) {
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    type: p.type,
    status: p.status,
    location: p.location,
    priceMinLakh: p.priceMinLakh,
    priceMaxLakh: p.priceMaxLakh,
    sizeMinSqft: p.sizeMinSqft,
    sizeMaxSqft: p.sizeMaxSqft,
    reraNumber: p.reraNumber,
    coverImage: p.images[0]?.url ?? null,
    featured: p.featured,
  };
}

export function toProperty(p: WithImages, shortlisted?: boolean) {
  return {
    ...toPublicProperty(p),
    address: p.address,
    latitude: p.latitude,
    longitude: p.longitude,
    bhk: p.bhk,
    bathrooms: p.bathrooms,
    floor: p.floor,
    facing: p.facing,
    parking: p.parking,
    amenities: p.amenities,
    description: p.description,
    images: p.images.map((i) => ({ id: i.id, url: i.url, sortOrder: i.sortOrder })),
    published: p.published,
    viewCount: p.viewCount,
    ...(shortlisted === undefined ? {} : { shortlisted }),
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}
