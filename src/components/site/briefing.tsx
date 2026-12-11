import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BRIEFING_HREF, CONTACT_EMAIL, systems } from "./content";
import { Logo } from "./logo";

export function Briefing() {
  return (
    <section id="briefing" aria-labelledby="briefing-title" className="border-t border-border">
      <div className="mx-auto max-w-[1600px] px-5 py-24 md:px-9 md:py-36">
        <p className="label-mono text-muted-foreground">// Briefing</p>
        <h2
          id="briefing-title"
          className="mt-6 max-w-4xl text-5xl leading-[1.02] font-light tracking-tight sm:text-7xl"
        >
          See it fly. <span className="text-muted-foreground">Then decide.</span>
        </h2>
        <p className="mt-7 max-w-xl text-lg leading-relaxed text-muted-foreground">
          We brief government and defense teams in person. Tell us who you are and which system
          you want to see, and we will arrange a demonstration.
        </p>
        <div className="mt-10 flex flex-wrap items-center gap-5">
          <Button asChild size="lg" className="h-12 rounded-full px-7 text-base">
            <a href={BRIEFING_HREF}>
              Request a briefing <ArrowUpRight />
            </a>
          </Button>
          <a
            href={BRIEFING_HREF}
            className="font-mono text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            {CONTACT_EMAIL}
          </a>
        </div>
      </div>
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-10 px-5 py-12 md:flex-row md:items-start md:justify-between md:px-9">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm text-muted-foreground">
            Autonomous systems for the people who stand watch.
          </p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-12 gap-y-2 text-sm sm:grid-cols-3">
          {systems.map((s) => (
            <a key={s.id} href={`#${s.id}`} className="text-muted-foreground hover:text-foreground">
              {s.name}
            </a>
          ))}
          <a href={BRIEFING_HREF} className="text-muted-foreground hover:text-foreground">
            Contact
          </a>
        </nav>
      </div>
      <div className="mx-auto flex max-w-[1600px] justify-between border-t border-border px-5 py-5 text-muted-foreground md:px-9">
        <span className="label-mono">© 2026 Militek</span>
        <span className="label-mono">Detect · Decide · Defend</span>
      </div>
    </footer>
  );
}
