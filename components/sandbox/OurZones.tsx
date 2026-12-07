"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { GEOMETRY_KEYS, type Tuning } from "@/lib/our-zones/config";
import { setLenisDuration } from "@/lib/our-zones/lenisBridge";
import { OurZonesController } from "@/lib/our-zones/ourZonesController";
import "@/lib/our-zones/our-zones.css";
import { CTA, HEADING, ZONES } from "./content";
import { tuningStore } from "./tuningStore";

/**
 * Markup is a 1:1 port of the live `our-zones` module template, including the
 * data-attribute contract the controller relies on. Theme spacing tokens are
 * inlined as arbitrary values: pt-xl → pt-[120px], pt-lg / gap-y-lg → 64px.
 */

const EASE = "ease-[cubic-bezier(0.16,1,0.3,1)]";

export default function OurZones() {
  const rootRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<OurZonesController | null>(null);
  const appliedRef = useRef<Tuning | null>(null);
  const tuning = useSyncExternalStore(
    tuningStore.subscribe,
    tuningStore.get,
    tuningStore.getServer,
  );

  useEffect(() => {
    if (!rootRef.current) return;
    const initial = tuningStore.get();
    const controller = new OurZonesController(rootRef.current, initial);
    controller.init();
    controllerRef.current = controller;
    appliedRef.current = initial;
    return () => {
      controller.destroy();
      controllerRef.current = null;
    };
  }, []);

  // Push live tuning changes from the sandbox panel into the controller.
  useEffect(() => {
    const prev = appliedRef.current;
    // Skip the hydration pass (server defaults) — the store value follows right after.
    if (!controllerRef.current || !prev || prev === tuning || tuning !== tuningStore.get()) return;
    const geometryChanged = GEOMETRY_KEYS.some((key) => prev[key] !== tuning[key]);
    controllerRef.current.setTuning(tuning, geometryChanged);
    setLenisDuration(tuning.lenisDuration);
    appliedRef.current = tuning;
  }, [tuning]);

  return (
    <section data-module="our-zones">
      <div ref={rootRef} className="relative block text-white">
        <div data-stage className="relative h-screen overflow-hidden">
          <div
            data-frame
            className="absolute inset-0 origin-left overflow-hidden will-change-[opacity,transform,clip-path]"
          >
            <div data-images className="absolute inset-0 will-change-[transform,filter]">
              {ZONES.map((zone, i) => (
                <div
                  key={zone.color}
                  className="absolute inset-0 overflow-hidden"
                  style={{ transform: `translateY(${i * 100}%)` }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- mirrors live <picture> */}
                  <img
                    src={zone.image}
                    alt=""
                    width={1920}
                    height={1200}
                    className="absolute inset-0 h-full w-full object-cover"
                    style={zone.objectPosition ? { objectPosition: zone.objectPosition } : undefined}
                    loading="lazy"
                    decoding="async"
                  />
                </div>
              ))}
            </div>

            <div className="pointer-events-none absolute inset-0 bg-linear-to-b from-black/30 to-transparent to-60%" />
            <div className="pointer-events-none absolute inset-0 bg-linear-to-r from-transparent from-0% to-[#04102c]/45 lg:from-35%" />
          </div>

          <div className="container relative flex h-full flex-col">
            <div className="grid-layout gap-y-12 pt-[120px] md:gap-y-16 md:pt-[172px] lg:gap-y-0 lg:pt-[180px]">
              <h2 className="ts-heading-2 col-span-2 text-balance lg:col-span-5 xl:col-span-4">
                {HEADING}
              </h2>

              <div className="relative col-span-4 lg:col-span-7 lg:col-start-6 2xl:col-span-8 2xl:col-start-5">
                <span
                  data-marker
                  aria-hidden="true"
                  className={`absolute top-0 left-0 h-5 w-[3px] overflow-hidden bg-white/20 transition-[transform,height] duration-600 ${EASE} md:h-9`}
                >
                  <span
                    data-fill
                    className="absolute inset-0 origin-bottom transition-[background-color] duration-300"
                    style={{ backgroundColor: `var(--color-zone-${ZONES[0].color}, #fff)` }}
                  />
                </span>

                <ul className="flex flex-col gap-5 pl-[19px]">
                  {ZONES.map((zone, i) => (
                    <li
                      key={zone.color}
                      data-zone-name
                      data-color={zone.color}
                      data-active={i === 0 ? "true" : "false"}
                      className={`relative w-fit opacity-30 transition-opacity duration-600 ${EASE} data-[active=true]:opacity-80`}
                    >
                      <h3 className="ts-zone-name">{zone.name}</h3>
                      <button
                        type="button"
                        data-zone-jump
                        aria-label={zone.name}
                        className="absolute inset-0 cursor-pointer"
                      />
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="grid-layout mt-auto gap-y-12 pt-[64px] pb-[min(160px,10vh)] lg:gap-y-[64px]">
              <div className="col-span-full grid max-w-[550px] min-[400px]:col-span-3 min-[400px]:col-start-2 lg:col-span-6 lg:col-start-6 lg:ml-[19px] 2xl:col-start-5">
                {ZONES.map((zone, i) => (
                  <p
                    key={zone.color}
                    data-zone-desc
                    data-active={i === 0 ? "true" : "false"}
                    className={`ts-body-lg col-start-1 row-start-1 translate-y-4 self-end opacity-0 blur-[6px] transition-[opacity,filter,translate] duration-700 ${EASE} max-sm:line-clamp-6 max-sm:pb-1.5 data-[active=true]:translate-y-0 data-[active=true]:opacity-100 data-[active=true]:blur-none`}
                  >
                    {zone.description}
                  </p>
                ))}
              </div>

              <div className="col-span-4 justify-self-end lg:col-start-6 lg:ml-[19px] lg:justify-self-start 2xl:col-start-5">
                <LinkButton href={CTA.href} label={CTA.label} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

interface LinkButtonProps {
  href: string;
  label: string;
}

function LinkButton({ href, label }: LinkButtonProps) {
  return (
    <a
      href={href}
      title={label}
      className="ts-cta group inline-flex h-[50px] min-w-[120px] cursor-pointer items-center justify-between gap-6 rounded-full border border-current pr-[9px] pl-5"
    >
      {label}
      <span className="relative flex h-8 w-8 shrink-0 items-center">
        <span
          aria-hidden="true"
          className="absolute top-0 left-0 h-8 w-8 origin-left rounded-full bg-current/20 transition-[scale,background-color] duration-300 ease-out group-hover:scale-[1.1] group-hover:bg-current/30"
        />
        <svg
          className="relative ml-[9px] overflow-visible"
          width="14"
          height="11"
          viewBox="0 0 14 11"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            className="transition-transform duration-300 ease-out [transform-box:fill-box] group-hover:translate-x-[5px]"
            d="M13.4746 4.46191C13.6245 4.61185 13.7089 4.81536 13.709 5.02734C13.709 5.23952 13.6246 5.44372 13.4746 5.59375L9.01172 10.0557L7.88086 8.92383L11.7764 5.02734L7.88086 1.13086L9.01172 0L13.4746 4.46191Z"
            fill="currentColor"
          />
          <path
            className="origin-left transition-transform duration-300 ease-out [transform-box:fill-box] group-hover:scale-x-[1.40]"
            d="M12.375 4.22754V5.82715H0V4.22754H12.375Z"
            fill="currentColor"
          />
        </svg>
      </span>
    </a>
  );
}
