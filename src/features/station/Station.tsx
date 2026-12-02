import { BackgroundWord } from "@/components/ui/BackgroundWord";
import { IndexLabel, Label } from "@/components/ui/Label";
import { MaskText } from "@/components/ui/MaskText";
import { RevealWords } from "@/components/ui/RevealWords";
import { Rule } from "@/components/ui/Rule";

const specs = [
  { label: "Suites", value: "6" },
  { label: "Guests per flight", value: "4" },
  { label: "Window area", value: "38 m²" },
  { label: "Crew to guest", value: "1 : 1" },
] as const;

export function Station() {
  return (
    <section
      id="station"
      aria-labelledby="station-title"
      className="relative isolate overflow-clip py-32 md:py-48"
    >
      <BackgroundWord className="top-0 -right-[0.1em]">Veyra</BackgroundWord>

      <div className="container-page flex flex-col gap-20">
        <div className="flex flex-col gap-6">
          <IndexLabel index={3} />
          <MaskText
            id="station-title"
            lines={["The quietest room", "you will ever sleep in"]}
            className="text-display-lg font-medium"
          />
        </div>

        <RevealWords
          text="Every surface was drawn for a body that floats. Light follows the sun outside, not a clock. The only sound is your own breath and, sometimes, the hum of a planet turning beneath you."
          className="max-w-4xl text-display-md font-medium"
        />

        <blockquote className="max-w-3xl border-l border-accent pl-6">
          <p className="font-serif text-quote italic">
            “You don’t look at the Earth from here. You keep it company.”
          </p>
          <footer className="mt-4">
            <Label>Station commander, crew 01</Label>
          </footer>
        </blockquote>

        <div>
          <Rule />
          <dl className="grid grid-cols-2 lg:grid-cols-4">
            {specs.map((spec) => (
              <div key={spec.label} className="flex flex-col gap-3 border-b border-hairline py-8 pr-6">
                <dt>
                  <Label>{spec.label}</Label>
                </dt>
                <dd className="text-display-md font-medium tabular-nums">{spec.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
