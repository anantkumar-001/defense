import { Button } from "@/components/ui/button";
import { BRIEFING_HREF, systems } from "./content";
import { Logo } from "./logo";

export function SiteHeader() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-border bg-background/60 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-6 px-5 md:px-9">
        <a href="#top" aria-label="Militek home">
          <Logo />
        </a>
        <nav aria-label="Systems" className="hidden items-center gap-1 lg:flex">
          {systems.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className="rounded-full px-3.5 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              {s.name}
            </a>
          ))}
        </nav>
        <Button asChild size="sm" className="rounded-full px-4">
          <a href={BRIEFING_HREF}>Request a briefing</a>
        </Button>
      </div>
    </header>
  );
}
