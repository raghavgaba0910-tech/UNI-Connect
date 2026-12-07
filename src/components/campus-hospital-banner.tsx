import { PhoneCall, Stethoscope } from "lucide-react";

const primaryHospitalPhone = process.env.NEXT_PUBLIC_CAMPUS_HOSPITAL_PHONE?.trim() || "99xxxxxx";
const isDialablePhone = !/[xX]/.test(primaryHospitalPhone) && /\d{6,}/.test(primaryHospitalPhone);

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
        {isDialablePhone ? (
          <a className="primary-button hospital-call-button" href={toTelHref(primaryHospitalPhone)}>
            <PhoneCall size={14} /> Call {primaryHospitalPhone}
          </a>
        ) : (
          <span className="primary-button hospital-call-button" aria-label={`Campus hospital helpline placeholder ${primaryHospitalPhone}`}>
            <PhoneCall size={14} /> {primaryHospitalPhone}
          </span>
        )}
        <div className="hospital-helpline-alt">
          <span>National emergency: <a href="tel:112">112</a></span>
        </div>
      </div>
    </aside>
  );
}
