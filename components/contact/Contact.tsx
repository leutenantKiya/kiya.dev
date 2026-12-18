"use client";

import { useState } from "react";
import { CV_FILE, profile } from "@/lib/profile";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { useTranslation } from "@/hooks/useTranslation";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { ContactSnowman } from "@/components/seasonal/Seasonal3D";

/** The last window onto the sky: five jets break apart over the clouds (components/flight/LandingAct). */
export function Contact() {
  const [copied, setCopied] = useState(false);
  const { lang } = useLanguage();
  const { t } = useTranslation();
  const id = lang === "id";

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(profile.email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section id="contact" data-act="landing" className="relative z-10 h-[118vh] min-h-[820px]">
      <div className="mx-auto flex max-w-[1440px] flex-col items-center px-5 pt-28 text-center text-white sm:px-8 lg:px-12 lg:pt-28">
        <SectionTitle sectionId="contact" className="!text-white" />
        <p className="hint !text-white [text-wrap:balance]">{t("contactLooking")}</p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <a href={`mailto:${profile.email}`} className="btn btn-sun cut cut-sm max-sm:px-5">{profile.email}</a>
          <button type="button" onClick={copyEmail} aria-live="polite" className="btn btn-paper cut cut-sm">
            {copied ? (id ? "Tersalin" : "Copied") : id ? "Salin alamat" : "Copy address"}
          </button>
          {profile.resume && <a href={profile.resume} download={CV_FILE} className="btn btn-paper cut cut-sm">{t("ctaCv")}</a>}
        </div>
        <ul className="mt-6 flex flex-wrap justify-center gap-x-7 gap-y-2 text-lg font-medium lg:text-xl">
          {profile.socials.map((s) => (
            <li key={s.platform}>
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="underline decoration-1 underline-offset-[6px] hover:decoration-2">{s.platform}</a>
            </li>
          ))}
        </ul>
      </div>
      {/* in holiday mode, on the clouds and clear of the links */}
      <div className="absolute bottom-3 right-1 origin-bottom-right scale-[0.6] sm:bottom-6 sm:right-[9%] sm:scale-100"><ContactSnowman /></div>
    </section>
  );
}
