import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { IMAGES, PROPERTY_TYPES, PROPERTY_TYPE_LABEL } from '@srinivasa/shared';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { PropertyCard } from '../../components/PropertyCard';
import { MapEmbed } from '../../components/MapEmbed';
import { COMPANY } from '../../components/PublicLayout';
import { Alert, errorMessage, Field, Icon, SectionHeading, Spinner } from '../../components/ui';

const BUDGETS = [
  { label: 'Any Budget', value: '' },
  { label: 'Up to ₹5 Cr', value: '0-500' },
  { label: '₹5 – 10 Cr', value: '500-1000' },
  { label: '₹10 – 25 Cr', value: '1000-2500' },
  { label: '₹25 Cr +', value: '2500-' },
];

function HeroSearch() {
  const navigate = useNavigate();
  const { data: locations = [] } = useQuery({ queryKey: ['locations'], queryFn: api.properties.locations });
  const [location, setLocation] = useState('');
  const [type, setType] = useState('');
  const [budget, setBudget] = useState('');

  function submit(e: FormEvent) {
    e.preventDefault();
    const p = new URLSearchParams();
    if (location) p.set('location', location);
    if (type) p.set('type', type);
    if (budget) {
      const [min, max] = budget.split('-');
      if (min) p.set('minBudgetLakh', min);
      if (max) p.set('maxBudgetLakh', max);
    }
    navigate(`/properties?${p.toString()}`);
  }

  return (
    <form onSubmit={submit} className="mt-10 grid gap-3 rounded-2xl bg-white/95 p-4 shadow-float backdrop-blur md:grid-cols-[1fr_1fr_1fr_auto] md:items-end" aria-label="Search properties">
      <Field label="Location" htmlFor="h-loc">
        <select id="h-loc" className="input" value={location} onChange={(e) => setLocation(e.target.value)}>
          <option value="">All Mumbai Locations</option>
          {locations.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
      </Field>
      <Field label="Property Type" htmlFor="h-type">
        <select id="h-type" className="input" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All Property Types</option>
          {PROPERTY_TYPES.map((t) => (
            <option key={t} value={t}>
              {PROPERTY_TYPE_LABEL[t]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Budget Range" htmlFor="h-budget">
        <select id="h-budget" className="input" value={budget} onChange={(e) => setBudget(e.target.value)}>
          {BUDGETS.map((b) => (
            <option key={b.label} value={b.value}>
              {b.label}
            </option>
          ))}
        </select>
      </Field>
      <button className="btn-primary h-[46px] px-7">
        <Icon name="search" className="text-[18px]" /> Search Properties
      </button>
    </form>
  );
}

const TRUST = [
  { icon: 'workspace_premium', value: '15+ Years', label: 'Architectural Legacy' },
  { icon: 'family_restroom', value: '2,000+', label: 'Happy Families' },
  { icon: 'domain', value: '50+ Projects', label: 'Delivered & Ongoing' },
  { icon: 'verified_user', value: 'RERA', label: '100% Registered & Compliant' },
];

const PILLARS = [
  { icon: 'gavel', title: 'Legal Transparency', text: '100% MahaRERA-compliant developments with clear titles, escrowed funds and audited disclosures.' },
  { icon: 'location_city', title: 'Prime Locations', text: 'Residences on Worli Sea Face, Juhu, Bandra West, BKC and the Alibaug coast.' },
  { icon: 'event_available', title: 'On-Time Delivery', text: 'A 15-year track record of handing over keys on or ahead of committed possession dates.' },
  { icon: 'account_balance', title: 'Easy Financing', text: 'Pre-approved loans with leading private banks and structured payment plans.' },
];

const TESTIMONIALS = [
  { img: IMAGES.testimonial1, name: 'Rohan & Ananya Deshmukh', meta: 'Homeowners, Srinivasa Seaface', quote: 'Moving into Srinivasa Seaface Residences was effortless. Every legal document was transparent, and our home was handed over two months ahead of schedule.' },
  { img: IMAGES.testimonial2, name: 'Vikram Singhania', meta: 'Family Office Principal', quote: 'The advisory team understood exactly what a multi-generational family needs. The private site visit and paperwork were handled impeccably.' },
  { img: IMAGES.testimonial3, name: 'Priya Raghavan', meta: 'Architect & Homeowner, Pali Crest', quote: 'As an architect I notice details. The material quality and the restraint in the design at Pali Crest are genuinely world-class.' },
];

function Testimonials() {
  const [i, setI] = useState(0);
  const t = TESTIMONIALS[i];
  return (
    <section className="bg-navy py-20 text-white">
      <div className="container-page">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="label-caps text-gold">Resident Stories</p>
            <h2 className="mt-2 text-3xl text-white md:text-4xl">Words from Our Families</h2>
          </div>
          <div className="flex gap-2">
            {[-1, 1].map((d) => (
              <button
                key={d}
                aria-label={d < 0 ? 'Previous testimonial' : 'Next testimonial'}
                onClick={() => setI((i + d + TESTIMONIALS.length) % TESTIMONIALS.length)}
                className="grid h-10 w-10 place-items-center rounded-full border border-white/20 hover:bg-white/10"
              >
                <Icon name={d < 0 ? 'arrow_back' : 'arrow_forward'} />
              </button>
            ))}
          </div>
        </div>
        <figure className="mt-10 flex flex-col gap-8 rounded-2xl border border-white/10 bg-white/[0.04] p-8 md:flex-row md:items-center md:p-12">
          <img src={t.img} alt={t.name} className="h-28 w-28 shrink-0 rounded-full object-cover ring-2 ring-gold" />
          <div>
            <div className="flex gap-0.5 text-gold" aria-label="5 out of 5 stars">
              {Array.from({ length: 5 }).map((_, k) => (
                <Icon key={k} name="star" fill className="text-[18px]" />
              ))}
            </div>
            <blockquote className="mt-3 font-display text-xl leading-relaxed md:text-2xl">“{t.quote}”</blockquote>
            <figcaption className="mt-4 text-sm">
              <span className="font-semibold text-gold">{t.name}</span> <span className="text-white/60">· {t.meta}</span>
            </figcaption>
          </div>
        </figure>
      </div>
    </section>
  );
}

function ContactForm() {
  const [form, setForm] = useState({ name: '', phone: '', email: '', message: '', consent: false });
  const m = useMutation({
    mutationFn: () => api.enquiries.contact({ name: form.name, phone: form.phone, email: form.email, message: form.message, consentContact: form.consent as true }),
    onSuccess: () => setForm({ name: '', phone: '', email: '', message: '', consent: false }),
  });
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  return (
    <form
      className="card mx-auto grid max-w-3xl gap-4 p-8 md:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        m.mutate();
      }}
    >
      <Field label="Full Name" htmlFor="c-name">
        <input id="c-name" className="input" required minLength={2} value={form.name} onChange={set('name')} placeholder="Your full name" />
      </Field>
      <Field label="Phone Number" htmlFor="c-phone">
        <input id="c-phone" className="input" required inputMode="tel" value={form.phone} onChange={set('phone')} placeholder="10-digit mobile" />
      </Field>
      <div className="md:col-span-2">
        <Field label="Email Address (optional)" htmlFor="c-email">
          <input id="c-email" type="email" className="input" value={form.email} onChange={set('email')} placeholder="name@example.com" />
        </Field>
      </div>
      <div className="md:col-span-2">
        <Field label="Message / Preferred Property" htmlFor="c-msg">
          <textarea id="c-msg" className="input min-h-[110px]" required minLength={5} value={form.message} onChange={set('message')} placeholder="Tell us about your preferred location, configuration or budget" />
        </Field>
      </div>
      <label className="flex items-start gap-2 text-sm text-slate-brand md:col-span-2">
        <input type="checkbox" className="mt-0.5 accent-navy" checked={form.consent} onChange={(e) => setForm((f) => ({ ...f, consent: e.target.checked }))} required />
        I agree to be contacted via phone / WhatsApp about my enquiry.
      </label>
      <div className="space-y-3 md:col-span-2">
        {m.isError && <Alert>{errorMessage(m.error)}</Alert>}
        {m.isSuccess && <Alert kind="success">Thank you — a relationship manager will contact you within 24 hours.</Alert>}
        <button className="btn-primary w-full" disabled={m.isPending}>
          {m.isPending ? 'Sending…' : 'Submit Inquiry'}
        </button>
      </div>
    </form>
  );
}

export default function Home() {
  const { user } = useAuth();
  const featured = useQuery({ queryKey: ['public-properties', 'featured'], queryFn: () => api.properties.publicList({ pageSize: 6 }) });

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-navy-deep">
        <img src={IMAGES.hero} alt="" className="absolute inset-0 h-full w-full object-cover opacity-60" />
        <div className="absolute inset-0 bg-gradient-to-r from-navy-deep via-navy-deep/80 to-navy-deep/20" />
        <div className="container-page relative py-24 md:py-32">
          <span className="badge-gold border-gold/60 bg-navy/40 text-gold">
            <Icon name="location_on" className="text-[12px]" /> Mumbai · Bespoke Residences
          </span>
          <h1 className="mt-5 max-w-3xl text-4xl font-semibold leading-tight text-white md:text-6xl md:leading-[1.1]">
            Find Your Dream Property with Srinivasa Properties
          </h1>
          <p className="mt-5 max-w-xl text-lg text-white/80">
            Architectural permanence, institutional trust, and understated luxury across Mumbai&apos;s most coveted addresses.
          </p>
          <HeroSearch />
        </div>
      </section>

      {/* Trust strip */}
      <section className="container-page -mt-px py-10">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST.map((t) => (
            <div key={t.label} className="card flex items-center gap-4 p-5">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-gold/10 text-gold-deep">
                <Icon name={t.icon} />
              </span>
              <div>
                <p className="font-display text-2xl text-navy">{t.value}</p>
                <p className="text-xs text-slate-brand">{t.label}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Featured */}
      <section className="container-page py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeading eyebrow="Curated Portfolio" title="Featured Properties">
            Explore our signature residential and commercial developments across Mumbai&apos;s premier neighbourhoods.
          </SectionHeading>
          <a href="/properties" className="text-sm font-semibold text-navy hover:text-gold-deep">
            View All Developments →
          </a>
        </div>
        {featured.isLoading ? (
          <Spinner />
        ) : featured.isError ? (
          <Alert>{errorMessage(featured.error)}</Alert>
        ) : (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featured.data!.items.map((p) => (
              <PropertyCard key={p.id} property={p} locked={!user} />
            ))}
          </div>
        )}
      </section>

      {/* Heritage */}
      <section id="about" className="scroll-mt-24 bg-surface-low py-20">
        <div className="container-page grid gap-12 lg:grid-cols-2">
          <div>
            <p className="label-caps text-gold-deep">Our Heritage</p>
            <h2 className="mt-2 text-3xl md:text-4xl">Crafting Landmarks of Enduring Value</h2>
            <p className="mt-4 text-slate-brand">
              Founded in 2010, Srinivasa Properties has shaped Mumbai&apos;s skyline with over 50 landmark residential and commercial developments.
              We believe that luxury lies in thoughtful proportions, natural light and uncompromising structural integrity.
            </p>
            <figure className="card mt-8 p-6">
              <blockquote className="font-display text-lg italic text-navy">
                “Every Srinivasa residence is conceived as a generational asset — built with institutional transparency, timeless materials, and deep
                respect for the families who call it home.”
              </blockquote>
              <figcaption className="mt-4 flex items-center gap-3">
                <img src={IMAGES.chairman} alt="Vikramaditya Mehta" className="h-12 w-12 rounded-full object-cover" />
                <span>
                  <span className="block font-semibold text-navy">Vikramaditya Mehta</span>
                  <span className="text-xs text-slate-brand">Founder &amp; Chairman, Srinivasa Properties</span>
                </span>
              </figcaption>
            </figure>
          </div>
          <div className="grid content-center gap-4">
            {[
              { icon: 'flag', title: 'Our Mission', text: 'To deliver architecturally significant, transparent homes that create lasting value for every family.' },
              { icon: 'visibility', title: 'Our Vision', text: 'To be India’s most trusted luxury real estate institution, defined by integrity and design excellence.' },
              { icon: 'diamond', title: 'Core Values', text: 'Integrity in every deal, precision in every detail, and lifelong relationships with our 2,000+ families.' },
            ].map((v) => (
              <div key={v.title} className="card flex gap-4 p-6">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-navy text-gold">
                  <Icon name={v.icon} />
                </span>
                <div>
                  <h3 className="text-lg">{v.title}</h3>
                  <p className="mt-1 text-sm text-slate-brand">{v.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why choose us */}
      <section className="container-page py-20">
        <SectionHeading eyebrow="The Srinivasa Advantage" title="Why Choose Us" center>
          Four pillars of institutional trust that define every Srinivasa acquisition.
        </SectionHeading>
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {PILLARS.map((p) => (
            <div key={p.title} className="card p-6">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-gold/10 text-gold-deep">
                <Icon name={p.icon} />
              </span>
              <h3 className="mt-5 text-xl">{p.title}</h3>
              <p className="mt-2 text-sm text-slate-brand">{p.text}</p>
            </div>
          ))}
        </div>
      </section>

      <Testimonials />

      {/* Head office + map */}
      <section className="container-page grid gap-8 py-20 lg:grid-cols-[1.4fr_1fr]">
        <MapEmbed lat={COMPANY.lat} lng={COMPANY.lng} query={COMPANY.address} title="Srinivasa Properties head office map" className="h-full" />
        <div className="card p-8">
          <p className="label-caps text-gold-deep">Visit Us</p>
          <h2 className="mt-2 text-3xl">Head Office — Mumbai</h2>
          <p className="mt-2 text-sm text-slate-brand">Schedule a private consultation with our senior real estate advisors at our BKC flagship gallery.</p>
          <dl className="mt-6 space-y-4 text-sm">
            {[
              ['location_on', 'Address', COMPANY.address],
              ['call', 'Phone', COMPANY.phone],
              ['mail', 'Email', COMPANY.email],
              ['schedule', 'Office Hours', COMPANY.hours],
            ].map(([icon, k, v]) => (
              <div key={k} className="flex gap-3">
                <Icon name={icon} className="text-gold-deep" />
                <div>
                  <dt className="text-xs text-slate-brand">{k}</dt>
                  <dd className="text-navy">{v}</dd>
                </div>
              </div>
            ))}
          </dl>
          <a
            className="btn-primary mt-6"
            target="_blank"
            rel="noreferrer"
            href={`https://www.google.com/maps/dir/?api=1&destination=${COMPANY.lat},${COMPANY.lng}`}
          >
            <Icon name="directions" className="text-[18px]" /> Get Directions
          </a>
        </div>
      </section>

      {/* Contact */}
      <section id="contact" className="scroll-mt-24 bg-surface-low py-20">
        <div className="container-page">
          <SectionHeading eyebrow="Private Inquiry" title="Connect with Our Advisory" center>
            Leave your details and a dedicated relationship manager will reach out within 24 hours.
          </SectionHeading>
          <div className="mt-10">
            <ContactForm />
          </div>
        </div>
      </section>
    </>
  );
}
