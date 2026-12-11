export const CONTACT_EMAIL = "harshalyadav2006@gmail.com";
export const BRIEFING_HREF = `mailto:${CONTACT_EMAIL}?subject=Briefing%20request`;

export const systems = [
  {
    id: "argus",
    code: "01 / WEARABLE",
    name: "Argus",
    kind: "Thermal imaging headset",
    blurb:
      "A featherweight visor that paints heat onto the world in front of you, so nothing warm stays hidden.",
    alt: "Holographic Argus headset on a ghost head, its visor sweeping with thermal colour",
  },
  {
    id: "hive",
    code: "02 / AIR",
    name: "Hive",
    kind: "Drone swarms",
    blurb:
      "Hundreds of aircraft that share one picture, split the work between them and regroup when one is lost.",
    alt: "A networked Hive drone swarm flying over a contour-line mountain ridge",
  },
  {
    id: "nyx",
    code: "03 / OPTICS",
    name: "Nyx",
    kind: "Night vision and thermal imaging",
    blurb:
      "Low-light and heat fused into a single image, sharp from zero lux to full sun without switching modes.",
    alt: "A night valley seen through the Nyx scope, with people, a vehicle and a fire glowing hot",
  },
  {
    id: "vector",
    code: "04 / GUIDANCE",
    name: "Vector",
    kind: "Missile guiding system",
    blurb:
      "A seeker and flight computer that keep tracking through smoke, weather and jamming, all the way in.",
    alt: "A Vector interceptor whose seeker cone locks onto a drone target",
  },
  {
    id: "cortex",
    code: "05 / COMPUTE",
    name: "Cortex",
    kind: "Nano-tech brain computing",
    blurb:
      "Nano-scale chips wired like neurons. They run every Militek system on-board, with no link to lose.",
    alt: "The Cortex chip with neuron branches firing and signals running out along its traces",
  },
] as const;

export type System = (typeof systems)[number];

export const stats = [
  { value: "500+", label: "Aircraft per operator" },
  { value: "< 40 ms", label: "Sensor to decision" },
  { value: "0 lux", label: "Light needed to see" },
] as const;
