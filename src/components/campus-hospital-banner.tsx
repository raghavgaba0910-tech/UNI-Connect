import { PhoneCall, Stethoscope } from "lucide-react";

const primaryHospitalPhone = process.env.NEXT_PUBLIC_CAMPUS_HOSPITAL_PHONE?.trim() || "+91 90279 16050";
const secondaryHospitalPhone = "+91 90279 16051";
const campusHelplinePhone = "+91 80705 00600";

function toTelHref(phone: string): string {
  return `tel:${phone.replace(/[^+\d]/g, "")}`;
}

export function CampusHospitalBanner() {
  return (
    <aside className="panel hospital-helpline-card" aria-label="24/7 Campus Hospital Helpline">
      <div className="hospital-helpline-main">
        <div className="hospital-helpline-icon" aria-hidden="true">
          <Stethoscope size={20} />
        </div>
        <div>
          <div className="hospital-helpline-kicker">24/7 ACTIVE CAMPUS HOSPITAL NUMBER</div>
          <h2>COER Campus Hospital &amp; Medical Help</h2>
          <p>
            Always active for medicines, doctor consultation, ambulance, and hospital support.
            For life-threatening emergencies also dial <strong>112</strong>.
          </p>
        </div>
      </div>
      <div className="hospital-helpline-actions">
        <a className="primary-button hospital-call-button" href={toTelHref(primaryHospitalPhone)}>
          <PhoneCall size={14} /> Call {primaryHospitalPhone}
        </a>
        <div className="hospital-helpline-alt">
          <span>Alt desk: <a href={toTelHref(secondaryHospitalPhone)}>{secondaryHospitalPhone}</a></span>
          <span>Campus helpline: <a href={toTelHref(campusHelplinePhone)}>{campusHelplinePhone}</a></span>
        </div>
      </div>
    </aside>
  );
}

