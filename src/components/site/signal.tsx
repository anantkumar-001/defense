import { AsciiField } from "./ascii-field";

export function Signal() {
  return (
    <section aria-labelledby="signal-title" className="relative border-y border-border">
      <div className="relative h-[420px] overflow-hidden sm:h-[560px]">
        <AsciiField className="absolute inset-0 size-full" />
        <div className="pointer-events-none absolute inset-0 bg-radial from-transparent from-40% to-background" />
        <div className="absolute inset-x-0 top-0 mx-auto flex max-w-[1600px] justify-between px-5 pt-6 text-muted-foreground md:px-9">
          <span className="label-mono">Hive / swarm picture</span>
          <span className="label-mono text-right">
            Autonomy core
            <br />
            512 nodes linked
          </span>
        </div>
      </div>
      <div className="mx-auto max-w-[1600px] px-5 pt-10 pb-20 md:px-9 md:pb-28">
        <p className="label-mono text-muted-foreground">
          // Detect <span className="text-heat-orange">·</span> Decide{" "}
          <span className="text-heat-orange">·</span> Defend
        </p>
        <h2
          id="signal-title"
          className="mt-6 text-5xl leading-[1.02] font-light tracking-tight sm:text-7xl"
        >
          Seen in the dark.
          <br />
          <span className="text-muted-foreground">Answered in seconds.</span>
        </h2>
        <p className="mt-7 max-w-xl text-lg leading-relaxed text-muted-foreground">
          Every Militek sensor feeds one shared picture. The swarm reads it, agrees on a plan and
          acts, while your operators stay in command of the decision that matters.
        </p>
      </div>
    </section>
  );
}
