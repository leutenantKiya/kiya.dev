"use client";

import { useEffect, useState } from "react";
import { useTranslation } from "@/hooks/useTranslation";

/** The slider under a project in the flight: it goes through the screens on its card. */
export function ScreenPicker({ names, onChange, className = "" }: { names: string[]; onChange: (i: number) => void; className?: string }) {
  const { t } = useTranslation();
  const [at, setAt] = useState(0);
  // the scene outlives this page, so it starts from the first screen again
  useEffect(() => onChange(0), []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    // the section it sits in turns a swipe into "next project"; a drag on the slider isn't one
    <label className={`pull block ${className}`} onTouchStart={(e) => e.stopPropagation()} onTouchEnd={(e) => e.stopPropagation()}>
      <span className="text-base"><strong className="font-semibold">{t("screenPick")}:</strong> {names[at]}</span>
      <input
        type="range"
        min={0}
        max={names.length - 1}
        value={at}
        aria-valuetext={names[at]}
        style={{ ["--at" as string]: `${(at / (names.length - 1)) * 100}%` }}
        onChange={(e) => {
          const i = Number(e.target.value);
          setAt(i);
          onChange(i);
        }}
      />
    </label>
  );
}
