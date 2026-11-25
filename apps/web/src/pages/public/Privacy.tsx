import { Link } from 'react-router-dom';

export default function Privacy() {
  return (
    <div className="container-page max-w-3xl py-16">
      <p className="label-caps text-gold-deep">Legal</p>
      <h1 className="mt-2 text-4xl">Privacy Policy</h1>
      <div className="mt-6 rounded-xl border border-gold/40 bg-gold-wash p-4 text-sm text-gold-deep">
        Draft placeholder — the final privacy policy must be written and approved by the client&apos;s legal team before launch.
      </div>
      <div className="mt-8 space-y-5 leading-relaxed text-ink-soft">
        <p>We collect your name, mobile number and/or email address, city, and the properties you view, save or enquire about, so we can provide the client portal and respond to your enquiries.</p>
        <p>We record each sign-in (time, method and IP address) for security and to produce internal activity reports.</p>
        <p>We send WhatsApp messages only if you have opted in. You can withdraw consent at any time by contacting our advisory team.</p>
        <p>Job applicants&apos; resumes are stored privately and are only accessible to our talent team.</p>
        <p>To request a copy or deletion of your data, contact the advisory team using the details on our <Link to="/#contact" className="underline">contact section</Link>.</p>
      </div>
    </div>
  );
}

export function NotFound() {
  return (
    <div className="container-page py-24 text-center">
      <p className="label-caps text-gold-deep">404</p>
      <h1 className="mt-2 text-4xl">This page could not be found</h1>
      <Link to="/" className="btn-primary mt-8">
        Return home
      </Link>
    </div>
  );
}
