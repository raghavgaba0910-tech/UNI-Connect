import Link from "next/link";
import { ArrowRight, ArrowUpRight, BriefcaseBusiness, Compass, GraduationCap, HeartHandshake, Megaphone, MessageCircle, PackageSearch, ShieldAlert, UsersRound } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { HomeNotices } from "@/components/home-notices";

const services = [
  { title: "Community connect", detail: "Find a study buddy or build something together.", href: "/community", icon: UsersRound, color: "#e5f2d7", ink: "#557637" },
  { title: "Safety & care", detail: "Raise a concern privately and track its progress.", href: "/safety", icon: ShieldAlert, color: "#ffe9e2", ink: "#bd5b43" },
  { title: "Lost & found", detail: "Help campus essentials find their way home.", href: "/lost-found", icon: PackageSearch, color: "#e5eff0", ink: "#467579" },
  { title: "Notice board", detail: "Keep up with dates, opportunities, and campus news.", href: "/notices", icon: Megaphone, color: "#fff1d1", ink: "#9b7326" },
  { title: "Student support", detail: "Get guidance for wellbeing and your next step.", href: "/support", icon: HeartHandshake, color: "#fff1d1", ink: "#9b7326" },
  { title: "CoLiving", detail: "Explore verified student housing and local recommendations.", href: "/accommodation", icon: Compass, color: "#e5eff0", ink: "#467579" },
  { title: "UniMarket", detail: "Find useful student-to-student items.", href: "/market", icon: BriefcaseBusiness, color: "#eee9f8", ink: "#7168b4" },
];

const campusJourney = [
  { step: "01", title: "Find your people", detail: "Meet collaborators, swap ideas, and get study help in Community Connect.", href: "/community", icon: UsersRound },
  { step: "02", title: "Stay in the loop", detail: "Catch important campus notices, dates, and opportunities before they pass.", href: "/notices", icon: Megaphone },
  { step: "03", title: "Get support", detail: "Share a concern privately or request wellbeing and career guidance.", href: "/support", icon: HeartHandshake },
  { step: "04", title: "Make life easier", detail: "Reconnect lost items, explore CoLiving, and pass useful finds along.", href: "/lost-found", icon: PackageSearch },
];

export default function HomePage() {
  const today = new Date();
  const currentDate = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    day: "2-digit",
    month: "long",
  }).format(today);
  const dateTime = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(today);

  return <AppShell><div className="page-content">
    <section className="welcome-row">
      <div><div className="eyebrow"><span className="live-dot" /> YOUR CAMPUS, IN SYNC</div><h1>Hey, campus crew</h1><p className="welcome-copy">Plans, people, updates, and help. Everything in one place.</p></div>
      <time className="date-pill" dateTime={dateTime}>{currentDate}</time>
    </section>

    <section className="hero-panel" aria-labelledby="hero-title">
      <div className="hero-copy"><div className="hero-kicker">A better campus starts with us</div><h2 id="hero-title">Find your people.<br />Make campus yours.</h2><p>Study together, share something useful, or get support. UniConnect keeps campus life moving.</p><Link className="primary-button" href="/community">Explore community <ArrowRight size={14} /></Link></div>
      <div className="hero-art" aria-hidden="true"><div className="art-circle" /><div className="art-square"><GraduationCap /></div><span className="art-star">✳</span><div className="art-note">good things grow together</div></div>
    </section>

    <section aria-labelledby="services-title">
      <div className="section-head"><div><h2 id="services-title">Your campus, sorted</h2><p>Pick up where you left off or try something new.</p></div><span className="module-count">7 CAMPUS SERVICES</span></div>
      <div className="service-grid">{services.map(({ title, detail, href, icon: Icon, color, ink }) => <Link className="service-card" href={href} key={title}>
        <ArrowUpRight className="service-arrow" /><div className="service-icon" style={{ background: color, color: ink }}><Icon /></div><h3>{title}</h3><p>{detail}</p>
      </Link>)}</div>
    </section>

    <section className="campus-journey" aria-labelledby="journey-title">
      <div className="campus-journey-heading">
        <div><div className="eyebrow"><span className="live-dot" /> THE UNICONNECT STORY</div><h2 id="journey-title">One campus. Every chapter.</h2><p>From your first question to your next opportunity, find your way around campus life.</p></div>
        <Link className="text-link" href="/notices">Explore campus <ArrowRight size={13} /></Link>
      </div>
      <div className="campus-journey-grid">{campusJourney.map(({ step, title, detail, href, icon: Icon }) => <Link className="campus-journey-card" href={href} key={step}>
        <span className="journey-step">{step}</span><div className="journey-icon"><Icon size={18} /></div><h3>{title}</h3><p>{detail}</p><ArrowRight className="journey-arrow" size={15} />
      </Link>)}</div>
    </section>

    <div className="home-columns">
      <HomeNotices />
      <section className="panel" aria-labelledby="quick-actions-heading"><div className="panel-head"><h2 id="quick-actions-heading">Make campus yours</h2><span>QUICK ACTIONS</span></div><div className="activity-list">
        <Link className="activity-row quick-action" href="/community/new"><div className="activity-mark"><MessageCircle /></div><div><p><strong>Start a conversation</strong></p><small>Find a study partner or collaborator</small></div><ArrowRight className="quick-action-arrow" size={15} /></Link>
        <Link className="activity-row quick-action" href="/lost-found/new"><div className="activity-mark"><PackageSearch /></div><div><p><strong>Post a lost or found item</strong></p><small>Help something find its way home</small></div><ArrowRight className="quick-action-arrow" size={15} /></Link>
        <Link className="activity-row quick-action" href="/safety/new"><div className="activity-mark"><ShieldAlert /></div><div><p><strong>Share a campus concern</strong></p><small>Private submission with status tracking</small></div><ArrowRight className="quick-action-arrow" size={15} /></Link>
      </div></section>
    </div>
  </div></AppShell>;
}
