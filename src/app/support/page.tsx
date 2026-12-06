import Link from "next/link";
import { ArrowRight, BriefcaseBusiness, HeartHandshake, Hospital, LockKeyhole, Pill, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { CampusHospitalBanner } from "@/components/campus-hospital-banner";

const supportAreas = [
  {
    title: "Mental health & counselling",
    detail: "Talk privately about stress, anxiety, homesickness, or personal wellbeing with campus support staff.",
    icon: HeartHandshake,
    color: "#fff1d1",
    ink: "#9b7326",
  },
  {
    title: "Medicines request",
    detail: "Request urgent or routine medicines and share your hostel or campus location so the team can help.",
    icon: Pill,
    color: "#e5f2d7",
    ink: "#557637",
  },
  {
    title: "Hospital & medical help",
    detail: "Ask for campus infirmary assistance, doctor consultation, or hospital transport coordination.",
    icon: Hospital,
    color: "#ffe9e2",
    ink: "#bd5b43",
  },
  {
    title: "Career & mentoring",
    detail: "Get one-on-one guidance for internships, placements, academics, or your next step.",
    icon: BriefcaseBusiness,
    color: "#eee9f8",
    ink: "#7168b4",
  },
];

export default function SupportPage() {
  return (
    <AppShell>
      <div className="page-content module-page">
        <div className="eyebrow"><span className="live-dot" /> PRIVATE CAMPUS SUPPORT</div>
        <h1>You don&apos;t have to figure it all out alone</h1>
        <p className="welcome-copy">
          Support requests are never posted publicly. Your request and contact details go directly to the campus admin &amp; support team.
        </p>

        <CampusHospitalBanner />

        <section className="panel support-hub-cta">
          <div className="support-hub-cta-copy">
            <div className="support-hub-kicker"><LockKeyhole size={13} /> SENT DIRECTLY TO ADMIN PANEL</div>
            <h2>Need help, medicines, or someone to talk to?</h2>
            <p>Fill out the private request form with your contact number. Our team receives it immediately in the admin workspace and follows up with you.</p>
          </div>
          <Link className="primary-button" href="/support/new">
            Request support <ArrowRight size={14} />
          </Link>
        </section>

        <div className="service-grid support-areas-grid">
          {supportAreas.map(({ title, detail, icon: Icon, color, ink }) => (
            <article className="service-card support-area-card" key={title}>
              <div className="service-icon" style={{ background: color, color: ink }}><Icon /></div>
              <h3>{title}</h3>
              <p>{detail}</p>
            </article>
          ))}
        </div>

        <p className="module-note">
          <ShieldCheck size={12} /> Support requests stay strictly private between you and authorized campus administrators. You can check status updates anytime in <Link href="/profile">My profile <ArrowRight size={10} /></Link>
        </p>
      </div>
    </AppShell>
  );
}

