import { createFileRoute } from "@tanstack/react-router";
import { Briefing, SiteFooter } from "@/components/site/briefing";
import { SiteHeader } from "@/components/site/header";
import { Hero } from "@/components/site/hero";
import { Signal } from "@/components/site/signal";
import { Systems } from "@/components/site/systems";

const title = "Militek — Drone swarms, thermal vision and guidance systems";
const description =
  "Militek builds autonomous defense systems: drone swarms, thermal imaging headsets, night vision, missile guidance and nano-scale neural computing.";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "/" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "/" }],
  }),
});

function Index() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <main>
        <Hero />
        <Signal />
        <Systems />
        <Briefing />
      </main>
      <SiteFooter />
    </div>
  );
}
