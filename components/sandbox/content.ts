/**
 * Sandbox content — mirrors the live our-zones module on new.denblaaplanet.dk.
 * In WordPress this comes from the module's fields; it is only hardcoded here.
 */

export interface Zone {
  /** Matches the live `data-color` slug → `--color-zone-<slug>` */
  color: "nordlige-soer" | "tropiske-soer" | "oceanet" | "udeomradet";
  name: string;
  description: string;
  image: string;
  /** CSS object-position for the background image */
  objectPosition?: string;
}

export const HEADING = "Zoner i Den Blå Planet";

export const CTA = {
  label: "Gå til vores zoner",
  href: "https://new.denblaaplanet.dk/oplevelser/vores-zoner/",
};

export const ZONES: readonly Zone[] = [
  {
    color: "nordlige-soer",
    name: "Nordlige søer og have",
    description:
      "Ved Nordpolen møder du havets hårdføre beboere. Dyk ned i det iskolde vand og se rødspætter, søstjerner og krabber i Det Kolde Rørebassin, hvor du kan komme helt tæt på.",
    image: "/zones/NordligeSer.webp",
    objectPosition: "47% 38%",
  },
  {
    color: "tropiske-soer",
    name: "Tropiske søer og floder",
    description:
      "Fra Amazonas til Sydøstasien snor floderne sig gennem den varme regnskov. Mød arapaimaen – en af verdens største ferskvandsfisk – og de farvestrålende stimer omkring den.",
    image: "/zones/Tropiske.webp",
  },
  {
    color: "oceanet",
    name: "Oceanets verden",
    description:
      "I det fire millioner liter store oceantank glider hajer, rokker og en havskildpadde forbi ruden. Stå i akryltunnelen og lad havet omslutte dig fra alle sider.",
    image: "/zones/OceanetsVerden.webp",
  },
  {
    color: "udeomradet",
    name: "Udeområde",
    description:
      "Udenfor venter friske oplevelser hele året. Besøg havoddernes anlæg, mærk vinden og tag en pause i det grønne med udsigt over Øresund.",
    image: "/zones/Gopler-low-res-web-3-1-1920x1200.jpg",
  },
];
