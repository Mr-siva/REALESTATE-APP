/** Prices are stored in lakhs (1 Cr = 100 lakh). */
export function formatLakh(lakh: number): string {
  if (lakh >= 100) {
    const cr = lakh / 100;
    return `₹${Number.isInteger(cr) ? cr : cr.toFixed(cr >= 10 ? 1 : 2)} Cr`;
  }
  return `₹${lakh} L`;
}

export function formatPriceRange(minLakh: number, maxLakh: number): string {
  if (minLakh === maxLakh) return formatLakh(minLakh);
  return `${formatLakh(minLakh)} – ${formatLakh(maxLakh)}`;
}

export function formatSqftRange(min: number, max: number): string {
  const f = (n: number) => n.toLocaleString('en-IN');
  return min === max ? `${f(min)} sq.ft` : `${f(min)} – ${f(max)} sq.ft`;
}

export const PROPERTY_TYPE_LABEL: Record<string, string> = {
  APARTMENT: 'Apartment',
  VILLA: 'Villa',
  PENTHOUSE: 'Penthouse',
  PLOT: 'Plot',
  COMMERCIAL: 'Commercial',
};

export const PROPERTY_STATUS_LABEL: Record<string, string> = {
  NEW_LAUNCH: 'New Launch',
  UNDER_CONSTRUCTION: 'Under Construction',
  READY_TO_MOVE: 'Ready to Move',
  SOLD_OUT: 'Sold Out',
};

export const ENQUIRY_STAGE_LABEL: Record<string, string> = {
  NEW: 'New Enquiries',
  CONTACTED: 'Contacted & Vetted',
  SITE_VISIT: 'Site Visit Booked',
  NEGOTIATION: 'Negotiation',
  CLOSED: 'Closed & Booked',
};

export const DEPARTMENT_LABEL: Record<string, string> = {
  ARCHITECTURE_DESIGN: 'Architecture & Design',
  PROJECT_MANAGEMENT: 'Project Management',
  ADVISORY_SALES: 'Advisory & Sales',
  CORPORATE: 'Corporate',
};

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}
