"use client";

import Link from "next/link";
import { CV_FILE, getProfile } from "@/lib/profile";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { useTranslation } from "@/hooks/useTranslation";

/** The close: the links that exist, then the name across the whole width, cropped by the page's edge. */
export function Footer() {
  const { lang } = useLanguage();
  const { t } = useTranslation();
  const profile = getProfile(lang);
  const link = "underline-offset-4 hover:underline focus-visible:underline";

  return (
    <footer className="relative z-10 overflow-hidden bg-[#0e1a3a] text-white">
      <div className="mx-auto max-w-[1440px] px-5 pt-20 sm:px-8 lg:px-12 lg:pt-28">
        <div className="grid gap-10 text-lg font-semibold sm:grid-cols-3">
          <div>
            <p className="max-w-[22ch] text-2xl font-bold leading-tight">{t("footerLine")}</p>
            <a href={`mailto:${profile.email}`} className="btn btn-paper cut cut-sm mt-6">{t("ctaEmail")}</a>
          </div>
          <nav aria-label={t("footerExplore")}>
            <ul className="grid grid-cols-2 gap-x-6 gap-y-2">
              {profile.sections.map((s) => (
                <li key={s.id}><Link href={`/#${s.id}`} className={link}>{s.label}</Link></li>
              ))}
            </ul>
          </nav>
          <ul className="flex flex-col gap-2 sm:items-end" aria-label={t("footerConnect")}>
            {profile.socials.map((s) => (
              <li key={s.platform}><a href={s.url} target="_blank" rel="noopener noreferrer" className={link}>{s.platform}</a></li>
            ))}
            {profile.resume && <li><a href={profile.resume} download={CV_FILE} className={link}>{t("ctaCv")}</a></li>}
          </ul>
        </div>
        <p className="mt-16 text-[15px] text-[#a9b7d9]">© {new Date().getFullYear()} {profile.full_name}</p>
      </div>
      <p aria-hidden className="wide mt-2 select-none whitespace-nowrap font-extrabold [font-stretch:122%] text-center text-[33vw] leading-[0.74] tracking-[-0.05em] text-[#1c2d5e]">KIYA</p>
    </footer>
  );
}
