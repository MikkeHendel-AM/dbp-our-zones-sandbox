import SandboxShell from "@/components/sandbox/SandboxShell";
import OurZones from "@/components/sandbox/OurZones";
import TuningPanel from "@/components/sandbox/TuningPanel";

/**
 * Sandbox for the our-zones module. The spacers above/below give the enter
 * animation and the pinned section room to play.
 */
export default function ZonesSandboxPage() {
  return (
    <SandboxShell>
      <section className="container flex h-[90vh] flex-col justify-end pb-16">
        <p className="ts-body-lg opacity-60">Sandbox · our-zones module</p>
        <p className="ts-heading-2 mt-6 max-w-[14ch]">Scroll ned for at se modulet</p>
      </section>

      <OurZones />

      <section className="container flex h-screen items-center">
        <p className="ts-body-lg opacity-60">Efterfølgende indhold</p>
      </section>

      <TuningPanel />
    </SandboxShell>
  );
}
