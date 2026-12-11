import { ArrowDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BRIEFING_HREF, stats } from "./content";
import { Hologram } from "./hologram/hologram";

export function Hero() {
  return (
    <section id="top" className="relative isolate flex min-h-[min(100svh,960px)] flex-col overflow-hidden">
      <div className="absolute inset-0 -z-20 opacity-45 lg:right-[14%] lg:left-[28%] lg:opacity-100">
        <Hologram scene="hero" className="size-full" />
      </div>
      <div className="absolute inset-0 -z-10 bg-linear-to-r from-background via-background/70 to-transparent lg:hidden" />
      <div className="absolute inset-0 -z-10 hidden bg-linear-to-r from-background from-20% to-transparent to-38% lg:block" />
      <div className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-linear-to-t from-background to-transparent" />

      <div className="mx-auto grid w-full max-w-[1600px] flex-1 items-center gap-12 px-5 pt-28 pb-16 md:px-9 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div className="max-w-xl">
          <p className="inline-flex items-center gap-2 rounded-full border border-border bg-background/50 py-1 pr-3 pl-1 text-xs text-muted-foreground backdrop-blur-sm">
            <span className="rounded-full bg-primary px-2 py-0.5 font-medium text-primary-foreground">
              New
            </span>
            Hive OS 2.0 is flying
          </p>
          <h1 className="mt-6 font-mono text-4xl leading-[1.08] font-normal tracking-tight text-balance sm:text-5xl lg:text-6xl">
            Built Where Machines <span className="text-muted-foreground">Meet</span> The Mission.
          </h1>
          <p className="mt-6 max-w-md text-base leading-relaxed text-muted-foreground">
            Militek builds autonomous systems that see in the dark, think at the edge and move
            as one.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button asChild size="lg" className="rounded-full px-6">
              <a href={BRIEFING_HREF}>Request a briefing</a>
            </Button>
            <Button asChild size="lg" variant="ghost" className="rounded-full px-5">
              <a href="#systems">
                Explore systems <ArrowDown />
              </a>
            </Button>
          </div>
        </div>

        <dl className="grid grid-cols-3 gap-6 lg:grid-cols-1 lg:gap-9 lg:text-left">
          {stats.map((s) => (
            <div key={s.label}>
              <dd className="font-mono text-2xl sm:text-3xl">{s.value}</dd>
              <dt className="mt-1 text-xs text-muted-foreground sm:text-sm">{s.label}</dt>
            </div>
          ))}
        </dl>
      </div>

      <div className="mx-auto flex w-full max-w-[1600px] items-center justify-between px-5 pb-6 text-muted-foreground md:px-9">
        <span className="label-mono">Air · Optics · Guidance · Compute</span>
        <span className="label-mono hidden sm:inline">All nodes online</span>
      </div>
    </section>
  );
}
