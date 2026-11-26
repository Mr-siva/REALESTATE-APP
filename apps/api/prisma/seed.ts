/* Seed data for local development. Refuses to run in production. */
import { PrismaClient, type EnquiryStage, type PropertyStatus, type PropertyType } from '@prisma/client';
import { IMAGES, slugify } from '@srinivasa/shared';

const prisma = new PrismaClient();

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to seed a production database.');
  process.exit(1);
}

const AMENITIES = ['Infinity Pool', 'Private Sky Deck', 'Concierge', 'Spa & Wellness', 'Gymnasium', 'Valet Parking', 'EV Charging', 'Clubhouse', 'Smart Home', '24x7 Security', 'Landscaped Gardens', 'Private Lift Lobby'];

interface SeedProperty {
  title: string;
  type: PropertyType;
  status: PropertyStatus;
  location: string;
  address: string;
  lat: number;
  lng: number;
  price: [number, number];
  size: [number, number];
  bhk: number;
  baths: number;
  floor: string;
  facing: string;
  parking: number;
  featured?: boolean;
  views: number;
  desc: string;
}

const PROPS: SeedProperty[] = [
  { title: 'Srinivasa Seaface Residences', type: 'APARTMENT', status: 'READY_TO_MOVE', location: 'Worli', address: 'Worli Sea Face Road, Worli, Mumbai 400018', lat: 19.0176, lng: 72.8162, price: [1250, 1800], size: [3400, 4800], bhk: 4, baths: 5, floor: '28th – 52nd', facing: 'West (Sea)', parking: 3, featured: true, views: 412, desc: 'Super-prime 4 & 5 BHK sea-facing residences along the Worli seafront with private dual elevators, 12.5 ft glass heights and uninterrupted Arabian Sea horizons.' },
  { title: 'The Juhu Pavilion Villas', type: 'VILLA', status: 'UNDER_CONSTRUCTION', location: 'Juhu', address: 'Juhu Tara Road, Juhu, Mumbai 400049', lat: 19.1075, lng: 72.8263, price: [2400, 3200], size: [5200, 6800], bhk: 5, baths: 6, floor: 'G + 3', facing: 'West', parking: 4, featured: true, views: 356, desc: 'Contemporary beachfront villas in travertine and teak with cantilevered terraces, private plunge pools and landscaped courtyards steps from Juhu beach.' },
  { title: 'Srinivasa Pali Crest', type: 'APARTMENT', status: 'READY_TO_MOVE', location: 'Bandra West', address: 'Pali Hill, Bandra West, Mumbai 400050', lat: 19.068, lng: 72.827, price: [950, 1400], size: [2600, 3500], bhk: 3, baths: 4, floor: '6th – 18th', facing: 'North-West', parking: 2, featured: true, views: 298, desc: 'Boutique residences on Pali Hill with sandstone facades, cantilevered sky gardens and only two homes per floor.' },
  { title: 'Srinivasa One BKC', type: 'COMMERCIAL', status: 'NEW_LAUNCH', location: 'Bandra Kurla Complex', address: 'G Block, Bandra Kurla Complex, Mumbai 400051', lat: 19.066, lng: 72.8687, price: [1800, 4500], size: [3000, 12000], bhk: 0, baths: 2, floor: '4th – 36th', facing: 'East', parking: 6, featured: true, views: 267, desc: 'Grade-A LEED Platinum office tower in the BKC financial district with double-height lobbies and floor plates from 3,000 to 12,000 sq.ft.' },
  { title: 'Srinivasa Coastal Estates', type: 'PLOT', status: 'NEW_LAUNCH', location: 'Alibaug', address: 'Awas Beach Road, Alibaug, Raigad 402201', lat: 18.6414, lng: 72.8722, price: [600, 1200], size: [6000, 12000], bhk: 0, baths: 0, floor: 'Plot', facing: 'West (Sea)', parking: 0, featured: true, views: 221, desc: 'Gated coastal estate plots in Alibaug with stone boundary walls, coconut groves and a private jetty, 15 minutes from the Mandwa ferry.' },
  { title: 'Srinivasa Imperial Crown', type: 'PENTHOUSE', status: 'UNDER_CONSTRUCTION', location: 'Lower Parel', address: 'Senapati Bapat Marg, Lower Parel, Mumbai 400013', lat: 19.0, lng: 72.83, price: [2800, 4200], size: [6200, 8400], bhk: 5, baths: 6, floor: '60th – 72nd', facing: 'West', parking: 4, featured: true, views: 389, desc: 'Sky penthouses in an iconic supertall with an illuminated crown, private sky decks and 270° city and sea views.' },
  { title: 'Srinivasa Marine Vista', type: 'APARTMENT', status: 'READY_TO_MOVE', location: 'Marine Drive', address: 'Netaji Subhash Chandra Bose Road, Marine Drive, Mumbai 400020', lat: 18.944, lng: 72.8235, price: [1500, 2100], size: [3200, 4200], bhk: 4, baths: 4, floor: '12th – 30th', facing: 'West (Queen’s Necklace)', parking: 2, views: 176, desc: 'Art-deco inspired residences overlooking the Queen’s Necklace with heritage detailing and modern smart-home systems.' },
  { title: 'Srinivasa Twin Towers Worli', type: 'APARTMENT', status: 'UNDER_CONSTRUCTION', location: 'Worli', address: 'Dr Annie Besant Road, Worli, Mumbai 400018', lat: 19.0096, lng: 72.8175, price: [800, 1300], size: [2200, 3100], bhk: 3, baths: 3, floor: '10th – 45th', facing: 'South-West', parking: 2, views: 143, desc: 'Twin sculpted towers with a sky bridge clubhouse, overlooking the Arabian Sea and the Bandra–Worli Sea Link.' },
  { title: 'Srinivasa Garden Court', type: 'APARTMENT', status: 'READY_TO_MOVE', location: 'Bandra West', address: 'Carter Road, Bandra West, Mumbai 400050', lat: 19.0656, lng: 72.8226, price: [520, 780], size: [1450, 2100], bhk: 2, baths: 2, floor: '2nd – 14th', facing: 'West', parking: 1, views: 118, desc: 'Refined 2 & 3 BHK homes on Carter Road surrounded by tropical landscaping with a private deck garden.' },
  { title: 'Srinivasa Prabhadevi Heights', type: 'APARTMENT', status: 'NEW_LAUNCH', location: 'Prabhadevi', address: 'Veer Savarkar Marg, Prabhadevi, Mumbai 400025', lat: 19.0166, lng: 72.8295, price: [700, 1100], size: [1900, 2800], bhk: 3, baths: 3, floor: '15th – 48th', facing: 'West', parking: 2, views: 97, desc: 'Sea-view residences above Prabhadevi with a 60th-floor sky lounge, infinity pool and dedicated concierge.' },
  { title: 'The Srinivasa Sky Residences', type: 'PENTHOUSE', status: 'UNDER_CONSTRUCTION', location: 'Worli', address: 'Worli Sea Face, Worli, Mumbai 400030', lat: 19.0208, lng: 72.8148, price: [3200, 5000], size: [7000, 9500], bhk: 6, baths: 7, floor: '55th – 68th', facing: 'West (Sea)', parking: 5, featured: true, views: 445, desc: 'The flagship: 180° sea panorama, 12.5 ft glass heights, private sky decks and LEED Platinum certification.' },
  { title: 'Srinivasa Lumina Villas', type: 'VILLA', status: 'NEW_LAUNCH', location: 'Alibaug', address: 'Kihim Beach Road, Alibaug, Raigad 402208', lat: 18.6977, lng: 72.8737, price: [900, 1500], size: [4200, 5600], bhk: 4, baths: 5, floor: 'G + 2', facing: 'South', parking: 3, views: 132, desc: 'Botanical villa sanctuary in the Alibaug hills with private pools, courtyards and coastal mist views.' },
];

const PATRONS = [
  ['Rohan Malhotra', 'Mumbai'], ['Ananya Deshmukh', 'Mumbai'], ['Vikram Singhania', 'Mumbai'], ['Priya Raghavan', 'Bengaluru'], ['Arjun Kapoor', 'Delhi'],
  ['Meera Iyer', 'Chennai'], ['Kabir Mehta', 'Mumbai'], ['Ishita Bansal', 'Pune'], ['Aditya Rao', 'Hyderabad'], ['Sanya Gill', 'Delhi'],
  ['Nikhil Shah', 'Mumbai'], ['Tara Menon', 'Bengaluru'], ['Dev Khanna', 'Mumbai'], ['Riya Joshi', 'Pune'], ['Karan Oberoi', 'Delhi'],
  ['Neha Pillai', 'Mumbai'], ['Sameer Gupta', 'Ahmedabad'], ['Aisha Qureshi', 'Mumbai'], ['Varun Reddy', 'Hyderabad'], ['Pooja Nair', 'Kochi'],
  ['Rahul Bajaj', 'Mumbai'], ['Simran Kaur', 'Chandigarh'], ['Manav Agarwal', 'Kolkata'], ['Lavanya Krishnan', 'Chennai'], ['Yash Thakkar', 'Mumbai'],
] as const;

const STAGES: EnquiryStage[] = ['NEW', 'NEW', 'CONTACTED', 'SITE_VISIT', 'NEGOTIATION', 'CLOSED'];
const SOURCES = ['PROPERTY_PAGE', 'CONTACT_FORM', 'WHATSAPP', 'REFERRAL', 'PROPERTY_PAGE', 'SITE_VISIT'];
const ADVISORS = ['Rajiv Menon (Senior VP)', 'Anjali Sethi (VP Advisory)', 'Farhan Ali (Associate)'];

// Deterministic pseudo-random so the seed is reproducible.
let s = 42;
const rnd = () => ((s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const pick = <T>(a: readonly T[]) => a[Math.floor(rnd() * a.length)];

async function main() {
  console.log('Seeding…');
  await prisma.$transaction([
    prisma.loginEvent.deleteMany(),
    prisma.consent.deleteMany(),
    prisma.refreshToken.deleteMany(),
    prisma.otpCode.deleteMany(),
    prisma.shortlist.deleteMany(),
    prisma.siteVisit.deleteMany(),
    prisma.enquiry.deleteMany(),
    prisma.propertyImage.deleteMany(),
    prisma.property.deleteMany(),
    prisma.jobApplication.deleteMany(),
    prisma.job.deleteMany(),
    prisma.user.deleteMany(),
  ]);

  const admin = await prisma.user.create({
    data: {
      name: 'Srinivasa Admin',
      email: (process.env.SEED_ADMIN_EMAIL ?? 'admin@srinivasa.local').toLowerCase(),
      phone: process.env.SEED_ADMIN_PHONE ?? '9000000001',
      city: 'Mumbai',
      role: 'ADMIN',
      whatsappConsent: false,
      consents: { create: [{ type: 'PRIVACY_POLICY', granted: true }] },
    },
  });

  const properties = [];
  for (const [i, p] of PROPS.entries()) {
    properties.push(
      await prisma.property.create({
        data: {
          slug: slugify(p.title),
          title: p.title,
          type: p.type,
          status: p.status,
          location: p.location,
          address: p.address,
          latitude: p.lat,
          longitude: p.lng,
          priceMinLakh: p.price[0],
          priceMaxLakh: p.price[1],
          sizeMinSqft: p.size[0],
          sizeMaxSqft: p.size[1],
          bhk: p.bhk,
          bathrooms: p.baths,
          floor: p.floor,
          facing: p.facing,
          parking: p.parking,
          amenities: AMENITIES.filter((_, k) => (k + i) % 3 !== 0).slice(0, 8),
          description: p.desc,
          reraNumber: `P5180004${String(5210 + i * 37).padStart(4, '0')}`,
          published: true,
          featured: !!p.featured,
          viewCount: p.views,
          images: { create: IMAGES.properties[i].map((url, k) => ({ url, sortOrder: k })) },
        },
      }),
    );
  }

  const jobs = await Promise.all([
    prisma.job.create({
      data: {
        title: 'Senior Principal Architect',
        department: 'ARCHITECTURE_DESIGN',
        location: 'Mumbai',
        experience: '12+ years',
        description: 'Lead design for our flagship high-rise residential portfolio from concept through delivery, working with international consultants.',
        requirements: ['B.Arch / M.Arch, COA registered', '12+ years on high-rise residential', 'Portfolio of delivered luxury projects'],
      },
    }),
    prisma.job.create({
      data: {
        title: 'Project Manager — Luxury Residential',
        department: 'PROJECT_MANAGEMENT',
        location: 'Mumbai',
        experience: '8+ years',
        description: 'Own schedule, cost and quality on a 60-storey residential tower under construction in Worli.',
        requirements: ['B.E. Civil + PMP preferred', 'High-rise execution experience', 'Contractor and consultant management'],
      },
    }),
    prisma.job.create({
      data: {
        title: 'Private Wealth Advisor',
        department: 'ADVISORY_SALES',
        location: 'Bengaluru',
        experience: '5+ years',
        description: 'Advise UHNW families and family offices on residential acquisitions across our Mumbai and Alibaug portfolio.',
        requirements: ['Luxury real estate or private banking background', 'Strong HNI network', 'Fluent English and Hindi'],
      },
    }),
  ]);

  // Demo patrons with login history over the last 30 days.
  const now = Date.now();
  const users = [];
  for (const [i, [name, city]] of PATRONS.entries()) {
    const createdAt = new Date(now - (i < 3 ? i * 3600_000 + 1800_000 : (3 + rnd() * 60) * 86400_000));
    const whatsapp = rnd() > 0.35;
    users.push(
      await prisma.user.create({
        data: {
          name,
          city,
          phone: `98${String(20000000 + i * 137531).slice(0, 8)}`,
          email: `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@example.com`,
          whatsappConsent: whatsapp,
          tier: i % 5 === 0 ? 'Srinivasa Privé · Black Tier' : i % 3 === 0 ? 'Srinivasa Privé' : null,
          createdAt,
          consents: { create: [{ type: 'PRIVACY_POLICY', granted: true, createdAt }, { type: 'WHATSAPP_UPDATES', granted: whatsapp, createdAt }] },
        },
      }),
    );
  }

  const events = [];
  for (let day = 29; day >= 0; day--) {
    const weekend = new Date(now - day * 86400_000).getDay() % 6 === 0;
    const count = Math.round(6 + (29 - day) * 0.35 + rnd() * 5 + (weekend ? 4 : 0));
    const shuffled = [...users].sort(() => rnd() - 0.5).slice(0, Math.min(users.length, count));
    for (const u of shuffled) {
      // Today's events stay in the past so "logged in today" is accurate.
      const at = new Date(now - day * 86400_000 - rnd() * (day === 0 ? 6 : 14) * 3600_000);
      if (at < u.createdAt) continue;
      events.push({ userId: u.id, method: rnd() > 0.35 ? 'PHONE_OTP' : 'EMAIL_OTP', createdAt: at, ip: '127.0.0.1' });
    }
  }
  await prisma.loginEvent.createMany({ data: events });

  for (let i = 0; i < 22; i++) {
    const u = users[i % users.length];
    const p = pick(properties);
    await prisma.enquiry.create({
      data: {
        userId: u.id,
        propertyId: p.id,
        name: u.name,
        phone: u.phone,
        email: u.email,
        message: pick([
          `Interested in a ${p.bhk || 'premium'} unit at ${p.title}. Please share the price sheet and floor plans.`,
          `Would like to understand payment plans and possession timelines for ${p.title}.`,
          `Looking for a sea-facing unit on a high floor at ${p.title}.`,
          `Please arrange a private presentation of ${p.title} for my family office.`,
        ]),
        source: SOURCES[i % SOURCES.length],
        stage: STAGES[i % STAGES.length],
        intentScore: 45 + Math.floor(rnd() * 54),
        assignedTo: i % 4 === 0 ? null : pick(ADVISORS),
        createdAt: new Date(now - rnd() * 20 * 86400_000),
      },
    });
  }
  await prisma.enquiry.create({
    data: { name: 'Sunil Verma', phone: '9811122233', email: 'sunil.verma@example.com', message: 'Please call me about NRI investment options.', source: 'CONTACT_FORM', intentScore: 40 },
  });

  const slots = ['10:00', '11:30', '13:00', '15:00', '16:30'];
  for (let i = 0; i < 10; i++) {
    const offset = i - 3; // a few past, most upcoming
    const d = new Date(now + offset * 86400_000);
    await prisma.siteVisit.create({
      data: {
        userId: users[(i * 3) % users.length].id,
        propertyId: properties[i % properties.length].id,
        date: new Date(`${d.toISOString().slice(0, 10)}T00:00:00Z`),
        timeSlot: slots[i % slots.length],
        chauffeur: i % 2 === 0,
        notes: i % 2 === 0 ? 'Chauffeur pickup requested from residence.' : null,
        status: offset < 0 ? 'COMPLETED' : i % 3 === 0 ? 'CONFIRMED' : 'PENDING',
      },
    });
  }

  for (const [i, u] of users.slice(0, 6).entries()) {
    await prisma.shortlist.create({ data: { userId: u.id, propertyId: properties[(i * 2) % properties.length].id } });
  }

  console.log(
    `Done: admin=${admin.email}, ${properties.length} properties, ${jobs.length} jobs, ${users.length} patrons, ${events.length} login events.`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
