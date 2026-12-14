import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  ChevronDown,
  Clock,
  HeartHandshake,
  MapPin,
  Navigation,
  PhoneCall,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react';
import PublicNavbar from '../components/PublicNavbar.jsx';
import PublicFooter from '../components/PublicFooter.jsx';
import RickshawIllustration from '../components/RickshawIllustration.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../context/I18nContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api, getApiErrorMessage } from '../services/api.js';

const DEFAULT_LOCATIONS = [
  'Panaji',
  'Mapusa',
  'Margao',
  'Vasco da Gama',
  'Porvorim',
  'Moira',
  'Calangute',
  'Candolim',
  'Bicholim',
  'Ponda',
  'Pernem',
];

const DEMO_TESTIMONIALS = [
  {
    name: 'Ananya Deshmukh (Demo)',
    area: 'Panaji',
    quote: 'Booked a PinkRide from Miramar to Panaji KTC Stand late evening. Felt completely safe with live tracking and OTP verification.',
  },
  {
    name: 'Sunita Naik (Demo Driver)',
    area: 'Mapusa',
    quote: 'Driving with PinkRide Goa gave me steady daily income, verified passengers, and complete flexibility around my family schedule.',
  },
  {
    name: 'Rhea Fernandes (Demo)',
    area: 'Calangute',
    quote: 'Transparent fare upfront with UPI payment and instant digital receipt. No haggling over meter rates!',
  },
];

const FAQS = [
  {
    q: 'How do I know my PinkRide Goa driver is verified?',
    a: 'Every woman auto-rickshaw driver submits her driving licence, vehicle RC, permit, insurance, and photos. Admins manually verify all documents before she can go online.',
  },
  {
    q: 'How does the ride-start OTP work?',
    a: 'Once a driver accepts and arrives at your pickup point, your app displays a 4-digit OTP. The ride only starts after the driver enters your OTP.',
  },
  {
    q: 'Are the fares shown official Goa government rates?',
    a: 'Fares are dynamically calculated using configurable platform rates (base fare, per-km, per-minute, and minimum fare) managed by the admin, shown transparently before booking.',
  },
  {
    q: 'How can women auto-rickshaw drivers join PinkRide Goa?',
    a: 'Click "Become a Driver", complete the registration form, and upload your licence and vehicle documents. Once approved by our Goa team, you can go online immediately.',
  },
];

export default function LandingPage() {
  const { publicConfig } = useAuth();
  const { t } = useI18n();
  const toast = useToast();
  const [openFaq, setOpenFaq] = useState(0);
  const [contact, setContact] = useState({ name: '', email: '', phone: '', message: '' });
  const [sending, setSending] = useState(false);

  const locations =
    publicConfig?.serviceAreas?.length > 0
      ? publicConfig.serviceAreas.map((a) => a.name)
      : DEFAULT_LOCATIONS;

  const submitContact = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      await api.post('/public/contact', contact);
      toast.success('Thank you! Your message has been sent to the PinkRide Goa team.');
      setContact({ name: '', email: '', phone: '', message: '' });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not send message'));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF7FC] text-[#1F2937]">
      <PublicNavbar />

      {/* Hero Section */}
      <section id="home" className="relative overflow-hidden py-12 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 grid items-center gap-10 lg:grid-cols-2">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-pink-100 px-3.5 py-1.5 text-xs font-semibold text-pinkride-pink">
              <Sparkles className="h-3.5 w-3.5" /> {t('hero.badge')}
            </span>
            <h1 className="mt-5 text-3xl sm:text-5xl font-extrabold tracking-tight text-gray-900 leading-tight">
              {t('hero.title')}
            </h1>
            <p className="mt-4 text-base sm:text-lg text-gray-600 max-w-xl">
              {t('hero.subtitle')}
            </p>
            <div className="mt-8 flex flex-wrap gap-3.5">
              <Link
                to="/register/customer"
                className="rounded-2xl pinkride-gradient px-6 py-3.5 text-sm font-semibold text-white shadow-glow transition hover:opacity-95"
              >
                {t('hero.bookRide')}
              </Link>
              <Link
                to="/register/driver"
                className="rounded-2xl border-2 border-pinkride-violet bg-white px-6 py-3.5 text-sm font-semibold text-pinkride-violet transition hover:bg-violet-50"
              >
                {t('hero.becomeDriver')}
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-6 text-xs font-medium text-gray-600">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-pinkride-pink" /> 100% Verified Women Drivers
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Navigation className="h-4 w-4 text-pinkride-violet" /> Live GPS & OTP Start
              </span>
              <span className="inline-flex items-center gap-1.5">
                <PhoneCall className="h-4 w-4 text-rose-600" /> 112 Emergency SOS
              </span>
            </div>
          </div>

          <div className="flex justify-center">
            <RickshawIllustration className="w-full max-w-lg drop-shadow-xl" />
          </div>
        </div>
      </section>

      {/* About & Benefits */}
      <section id="about" className="py-16 bg-white border-y border-pink-100">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-xs font-bold uppercase tracking-wider text-pinkride-pink">Why PinkRide Goa</p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-gray-900">
              Built for Goa&apos;s Commuters, Tourists & Women Drivers
            </h2>
            <p className="mt-3 text-sm text-gray-600">
              Safe, dignified, and transparent auto-rickshaw mobility powered by verified women drivers across Goa.
            </p>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: ShieldCheck,
                title: 'Verified Safety',
                desc: 'Admin-verified driving licences, permits, insurance, and OTP-protected ride starts.',
              },
              {
                icon: Clock,
                title: 'Transparent Fares',
                desc: 'Upfront distance & duration estimates in INR (₹) with UPI, Cash, or Online payment.',
              },
              {
                icon: HeartHandshake,
                title: 'Women Empowerment',
                desc: 'Financial independence and flexible working hours for women auto-rickshaw drivers in Goa.',
              },
              {
                icon: Award,
                title: 'Live Trip Sharing',
                desc: 'Share expiring live-tracking links with family and trigger 112 SOS anytime.',
              },
            ].map((b) => (
              <div key={b.title} className="rounded-2xl border border-pink-100 bg-[#FFF7FC] p-6 shadow-card">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl pinkride-gradient text-white">
                  <b.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-gray-900">{b.title}</h3>
                <p className="mt-2 text-sm text-gray-600">{b.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="text-center max-w-xl mx-auto">
            <p className="text-xs font-bold uppercase tracking-wider text-pinkride-violet">Simple 4-Step Flow</p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-gray-900">How PinkRide Goa Works</h2>
          </div>
          <div className="mt-10 grid gap-6 md:grid-cols-4">
            {[
              { step: '01', title: 'Set Pickup & Drop', desc: 'Use GPS or tap anywhere on the Goa map to choose your route.' },
              { step: '02', title: 'View Fare Estimate', desc: 'Check road distance, travel time, and transparent INR fare before booking.' },
              { step: '03', title: 'Verify Ride OTP', desc: 'Nearby women drivers accept in real time. Share your 4-digit OTP to begin.' },
              { step: '04', title: 'Pay & Rate', desc: 'Pay via UPI, Online, or Cash, download your receipt, and rate your driver.' },
            ].map((item) => (
              <div key={item.step} className="rounded-2xl bg-white p-6 border border-pink-100 shadow-card">
                <span className="text-2xl font-extrabold text-pinkride-pink">{item.step}</span>
                <h3 className="mt-2 text-base font-bold text-gray-900">{item.title}</h3>
                <p className="mt-1.5 text-sm text-gray-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Women Empowerment & Safety */}
      <section id="safety" className="py-16 pinkride-gradient text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 grid gap-10 lg:grid-cols-2 items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-pink-200">Empowerment & Protection</p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold">
              Empowering Goa&apos;s Women Drivers with Safety-First Technology
            </h2>
            <p className="mt-3 text-sm text-pink-100">
              Every ride is backed by real-time Socket.IO tracking, expiring family trip-sharing links, document expiry monitoring, and direct 112 emergency helpline access.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3 text-sm">
              {[
                'Admin-approved driver KYC',
                '4-digit ride-start OTP',
                'Expiring trip-sharing links',
                'Direct 112 SOS button',
              ].map((pt) => (
                <div key={pt} className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-pink-200 shrink-0" />
                  <span>{pt}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl bg-white/10 p-6 sm:p-8 backdrop-blur-md border border-white/20">
            <h3 className="text-lg font-bold">Service Locations in Goa</h3>
            <p className="mt-1 text-xs text-pink-100">Active across major North & South Goa hubs (configurable by Admin)</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {locations.map((loc) => (
                <span
                  key={loc}
                  className="inline-flex items-center gap-1 rounded-full bg-white/20 px-3 py-1.5 text-xs font-medium text-white"
                >
                  <MapPin className="h-3 w-3" /> {loc}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Demo Testimonials */}
      <section className="py-16 bg-white border-b border-pink-100">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="text-center max-w-xl mx-auto">
            <span className="inline-block rounded-full bg-violet-100 px-3 py-1 text-xs font-semibold text-pinkride-violet">
              Demo Content — Sample Testimonials
            </span>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-gray-900">Stories from Goa</h2>
          </div>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {DEMO_TESTIMONIALS.map((item) => (
              <div key={item.name} className="rounded-2xl border border-pink-100 bg-[#FFF7FC] p-6 shadow-card">
                <div className="flex gap-1 text-amber-400">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-current" />
                  ))}
                </div>
                <p className="mt-3 text-sm text-gray-700">&ldquo;{item.quote}&rdquo;</p>
                <div className="mt-4 pt-3 border-t border-pink-100">
                  <p className="text-sm font-bold text-gray-900">{item.name}</p>
                  <p className="text-xs text-pinkride-pink">{item.area}, Goa</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ & Contact */}
      <section id="contact" className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 grid gap-10 lg:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Frequently Asked Questions</h2>
            <div className="mt-6 space-y-3">
              {FAQS.map((faq, idx) => (
                <div key={faq.q} className="rounded-2xl border border-pink-100 bg-white overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                    className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-semibold text-gray-900"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown className={`h-4 w-4 transition ${openFaq === idx ? 'rotate-180 text-pinkride-pink' : ''}`} />
                  </button>
                  {openFaq === idx && <p className="px-5 pb-4 text-sm text-gray-600">{faq.a}</p>}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-pink-100 bg-white p-6 sm:p-8 shadow-card">
            <h2 className="text-2xl font-bold text-gray-900">Contact PinkRide Goa</h2>
            <p className="mt-1 text-sm text-gray-500">Questions, partnerships, or driver onboarding support?</p>
            <form onSubmit={submitContact} className="mt-5 space-y-4">
              <input
                type="text"
                required
                placeholder="Full Name"
                value={contact.name}
                onChange={(e) => setContact({ ...contact, name: e.target.value })}
                className="w-full rounded-xl border border-pink-200 px-4 py-2.5 text-sm outline-none focus:border-pinkride-pink"
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <input
                  type="email"
                  required
                  placeholder="Email Address"
                  value={contact.email}
                  onChange={(e) => setContact({ ...contact, email: e.target.value })}
                  className="w-full rounded-xl border border-pink-200 px-4 py-2.5 text-sm outline-none focus:border-pinkride-pink"
                />
                <input
                  type="tel"
                  placeholder="Mobile Number"
                  value={contact.phone}
                  onChange={(e) => setContact({ ...contact, phone: e.target.value })}
                  className="w-full rounded-xl border border-pink-200 px-4 py-2.5 text-sm outline-none focus:border-pinkride-pink"
                />
              </div>
              <textarea
                rows={4}
                required
                placeholder="How can we help?"
                value={contact.message}
                onChange={(e) => setContact({ ...contact, message: e.target.value })}
                className="w-full rounded-xl border border-pink-200 px-4 py-2.5 text-sm outline-none focus:border-pinkride-pink"
              />
              <button
                type="submit"
                disabled={sending}
                className="w-full rounded-xl pinkride-gradient py-3 text-sm font-semibold text-white shadow-glow hover:opacity-95 disabled:opacity-60"
              >
                {sending ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
