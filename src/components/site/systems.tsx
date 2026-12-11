import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { systems, type System } from "./content";
import { Hologram } from "./hologram/hologram";

// Layout of the image grid: one tall tile, one wide tile, two squares, one full-width band.
const tileLayout: Record<System["id"], string> = {
  argus: "lg:row-span-2 aspect-[3/4] lg:aspect-auto",
  hive: "lg:col-span-2 aspect-[16/10] lg:aspect-[21/9]",
  nyx: "aspect-[4/3]",
  vector: "aspect-[4/3]",
  cortex: "lg:col-span-3 aspect-[4/3] sm:aspect-[21/9] lg:aspect-[3/1]",
};

function Tile({ system }: { system: System }) {
  return (
    <a
      href={`#${system.id}`}
      data-holo-host
      className={cn(
        "group relative isolate block overflow-hidden rounded-sm border border-border bg-[radial-gradient(ellipse_at_center,var(--color-card),var(--color-background))] transition-colors duration-500 hover:border-foreground/25",
        tileLayout[system.id],
      )}
    >
      <Hologram
        scene={system.id}
        label={system.alt}
        className="absolute inset-0 -z-10 size-full transition-transform duration-700 group-hover:scale-[1.03]"
      />
      <div className="absolute inset-0 -z-10 bg-linear-to-t from-background/85 via-transparent to-background/20" />
      <span className="label-mono absolute top-5 left-5 text-foreground/80">{system.code}</span>
      <ArrowUpRight className="absolute top-5 right-5 size-5 text-foreground/70 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      <div className="absolute inset-x-5 bottom-5">
        <h3 className="text-3xl font-medium tracking-tight">{system.name}</h3>
        <p className="mt-1 text-sm text-foreground/75">{system.kind}</p>
      </div>
    </a>
  );
}

export function Systems() {
  return (
    <section id="systems" aria-labelledby="systems-title" className="bg-grid">
      <div className="mx-auto max-w-[1600px] px-5 py-20 md:px-9 md:py-28">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="label-mono text-muted-foreground">// Systems</p>
            <h2
              id="systems-title"
              className="mt-4 font-mono text-3xl tracking-tight sm:text-5xl"
            >
              Five systems. <span className="text-muted-foreground">One mind.</span>
            </h2>
          </div>
          <div className="h-1 w-40 rounded-full bg-heat" aria-hidden="true" />
        </div>

        <div className="mt-12 grid gap-5 lg:grid-cols-3">
          {systems.map((s) => (
            <Tile key={s.id} system={s} />
          ))}
        </div>

        <ul className="mt-24 border-t border-border">
          {systems.map((s) => (
            <li
              key={s.id}
              id={s.id}
              className="grid gap-4 border-b border-border py-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-12 md:py-14"
            >
              <div>
                <h3 className="text-5xl font-medium tracking-tight sm:text-7xl">{s.name}</h3>
                <p className="label-mono mt-5 text-muted-foreground">{s.kind}</p>
              </div>
              <div className="flex flex-col justify-between gap-6">
                <p className="max-w-lg text-xl leading-snug font-light sm:text-2xl">{s.blurb}</p>
                <p className="label-mono text-heat-orange">{s.code}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
