"use client";

import { useState } from "react";
import { useTranslation } from "@/hooks/useTranslation";

/** The slider that takes a 3D model apart. */
export function PullApart({ onChange, className = "" }: { onChange: (v: number) => void; className?: string }) {
  const { t } = useTranslation();
  const [value, setValue] = useState(0);
  return (
    // the section it sits in turns a swipe into "next project"; a drag on the slider isn't one
    <label className={`pull block ${className}`} onTouchStart={(e) => e.stopPropagation()} onTouchEnd={(e) => e.stopPropagation()}>
      <span className="text-base font-semibold">{t("pullApart")}</span>
      <input
        type="range"
        min={0}
        max={100}
        value={value}
        aria-valuetext={`${value}%`}
        style={{ ["--at" as string]: `${value}%` }}
        onChange={(e) => {
          const v = Number(e.target.value);
          setValue(v);
          onChange(v / 100);
        }}
      />
    </label>
  );
}
