"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { hasWebGL } from "@/components/seasonal/Seasonal3D";
import { useTranslation } from "@/hooks/useTranslation";
import { PullApart } from "./PullApart";

const ModelCanvas = dynamic(() => import("./ModelCanvas"), { ssr: false });

/** The project's 3D model on a stand: turn it, or pull it apart. The picture stays where there is no WebGL. */
export function ModelViewer({ url, still, alt }: { url: string; still: string; alt: string }) {
  const { t } = useTranslation();
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const apart = useRef(0);
  const wake = useRef<(() => void) | null>(null);
  useEffect(() => setWebgl(hasWebGL()), []);

  if (webgl === false) return <img src={still} alt={alt} width={1600} height={1000} className="cut w-full bg-surface" style={{ ["--cut" as string]: "34px" }} />;
  return (
    <div className="cut stand text-white" style={{ ["--cut" as string]: "34px" }}>
      <div role="img" aria-label={alt} className="h-[62vw] max-h-[560px] min-h-[300px]">
        {webgl && <ModelCanvas url={url} apart={apart} wake={wake} />}
      </div>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-3 px-7 pb-7 sm:px-10 sm:pb-9">
        <PullApart className="w-full max-w-[420px]" onChange={(v) => { apart.current = v; wake.current?.(); }} />
        <p className="text-base">{t("droneHint")}</p>
      </div>
    </div>
  );
}
