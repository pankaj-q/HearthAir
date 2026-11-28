import type { HackCostTier, HackRoomFocus, IndoorHack } from "./types.js";

export const INDOOR_HACKS: IndoorHack[] = [
  {
    id: "corsi-rosenthal-box",
    title: "DIY Corsi-Rosenthal Box Filter",
    summary: "Tape 4× MERV-13 furnace filters into a cube with a standard 20-inch box fan.",
    costTier: "low_cost",
    costLabel: "~$45–$65 DIY",
    room: "bedroom",
    estimatedReductionPct: 48,
    steps: [
      "Arrange four 20×20 MERV-13 filters in a square with airflow arrows pointing inward.",
      "Seal all vertical seams with duct or painter's tape so air cannot bypass the filter media.",
      "Tape a piece of cardboard to the bottom, and tape a modern box fan on top blowing upward.",
      "Run on low or medium speed in the main living room by day and hallway/bedroom at night.",
    ],
    scienceNote:
      "Peer-reviewed aerosol tests show CR boxes deliver CADR comparable to commercial $300+ HEPA units.",
  },
  {
    id: "bedroom-sanctuary-zone",
    title: "Single-Room Clean-Air Sanctuary",
    summary: "Close one bedroom door and seal the bottom gap so filtration works 3x faster.",
    costTier: "zero_cost",
    costLabel: "Free",
    room: "bedroom",
    estimatedReductionPct: 28,
    steps: [
      "Pick the bedroom used by kids or asthma-sensitive family members.",
      "Keep the door closed during evening smog peaks and lay a rolled towel along the bottom gap.",
      "Run any HEPA purifier or DIY box fan inside that closed room 60 minutes before sleep.",
    ],
    scienceNote:
      "Cutting room volume by 70% raises air changes per hour (ACH) dramatically without buying extra units.",
  },
  {
    id: "kitchen-capture-zone",
    title: "Back-Burner + Range Hood Capture",
    summary: "Shift sizzling pans to rear burners where exhaust hoods capture ~2x more smoke.",
    costTier: "zero_cost",
    costLabel: "Free",
    room: "kitchen",
    estimatedReductionPct: 22,
    steps: [
      "Turn on your vented range hood 2 minutes before lighting the stove.",
      "Use back burners for frying, searing, or boiling; cover pots with lids.",
      "Leave the hood running 10 minutes after cooking finishes to clear residual ultrafine particles.",
    ],
    scienceNote:
      "Gas and oil frying can push kitchen PM2.5 past 200 µg/m³—exceeding heavy outdoor smog.",
  },
  {
    id: "damp-mop-protocol",
    title: "Damp Microfiber Mop Instead of Dry Sweeping",
    summary: "Bind settled winter soot with damp cloths so brooms don't kick particles airborne.",
    costTier: "zero_cost",
    costLabel: "Free",
    room: "entryway",
    estimatedReductionPct: 14,
    steps: [
      "Place a washable entryway mat and adopt a strict shoes-off bench by the front door.",
      "Replace dry brooms and feather dusters with a slightly damp microfiber mop or cloth.",
      "Wipe windowsills and kids' play mats twice a week during high-AQI weeks.",
    ],
    scienceNote:
      "Dry sweeping resuspends settled coarse and fine dust back into the 0–1m child breathing zone.",
  },
  {
    id: "draft-rope-window-seal",
    title: "V-Seal Foam & Towel Draft Blocking",
    summary: "Block leaky sash gaps on north-facing windows where cold smoggy air infiltrates.",
    costTier: "low_cost",
    costLabel: "~$12 tape",
    room: "bedroom",
    estimatedReductionPct: 18,
    steps: [
      "Run a hand around closed window frames on a windy evening to locate cold drafts.",
      "Apply peel-and-stick EPDM foam weatherstripping along sash meeting rails.",
      "Verify exterior doors latch snugly against their frame seal—saves heating energy too.",
    ],
    scienceNote:
      "Reducing uncontrolled infiltration cuts indoor-to-outdoor PM2.5 penetration and lowers heating bills.",
  },
  {
    id: "cabin-recirculate-commute",
    title: "Car Cabin Recirculation + Clean Cabin Filter",
    summary: "Keep cabin air on Recirculate in tunnels and intersections; flush briefly on open roads.",
    costTier: "low_cost",
    costLabel: "~$18 filter",
    room: "commute",
    estimatedReductionPct: 30,
    steps: [
      "Toggle cabin HVAC to Recirculate before entering congested school zones or intersections.",
      "Every 15–20 minutes on clearer stretches, switch to Fresh Air for 30 seconds to prevent CO₂ drowsiness.",
      "Replace the glovebox cabin air filter before winter with an activated-carbon particulate filter.",
    ],
    scienceNote:
      "Note: indoor houseplants do NOT meaningfully filter smog—mechanical filtration and source control do.",
  },
];

export function filterIndoorHacks(
  hacks: IndoorHack[],
  filters: { costTier?: HackCostTier | "all"; room?: HackRoomFocus }
): IndoorHack[] {
  return hacks.filter((hack) => {
    const matchesCost =
      !filters.costTier || filters.costTier === "all" || hack.costTier === filters.costTier;
    const matchesRoom = !filters.room || filters.room === "all" || hack.room === filters.room;
    return matchesCost && matchesRoom;
  });
}
