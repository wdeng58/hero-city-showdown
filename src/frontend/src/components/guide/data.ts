export type HeroAccent =
  | "speedster"
  | "tank"
  | "blaster"
  | "tech"
  | "frostbite"
  | "shade";

export interface HeroAbility {
  name: string;
  cooldown: string;
  description: string;
}

export interface Hero {
  id: HeroAccent;
  name: string;
  role: string;
  tagline: string;
  stats: { label: string; value: number }[];
  basicAttack: string;
  abilities: [HeroAbility, HeroAbility];
  ultimate: string;
}

export const HEROES: Hero[] = [
  {
    id: "speedster",
    name: "Speedster",
    role: "Duelist",
    tagline:
      "Strikes first, strikes again, and is gone before the dust settles.",
    stats: [
      { label: "Power", value: 62 },
      { label: "Speed", value: 98 },
      { label: "Durability", value: 48 },
      { label: "Tech", value: 55 },
    ],
    basicAttack: "Rapid Jab — a flurry of three quick strikes.",
    abilities: [
      {
        name: "Afterimage Dash",
        cooldown: "8s",
        description:
          "Blink through a target, leaving a decoy that taunts for two seconds.",
      },
      {
        name: "Kinetic Slip",
        cooldown: "14s",
        description:
          "Phase out of harm's way and gain a burst of movement speed.",
      },
    ],
    ultimate:
      "Overdrive — time slows around you while your attacks land at double rate.",
  },
  {
    id: "tank",
    name: "Tank",
    role: "Vanguard",
    tagline: "The wall the city leans on when everything else gives way.",
    stats: [
      { label: "Power", value: 78 },
      { label: "Speed", value: 38 },
      { label: "Durability", value: 97 },
      { label: "Tech", value: 42 },
    ],
    basicAttack: "Shock Gauntlet — a heavy armored punch that staggers.",
    abilities: [
      {
        name: "Bulwark Stance",
        cooldown: "12s",
        description:
          "Brace behind a riot shield, absorbing damage for nearby allies.",
      },
      {
        name: "Ground Slam",
        cooldown: "18s",
        description:
          "Shatter the pavement, knocking back every enemy in a wide ring.",
      },
    ],
    ultimate:
      "Fortress Protocol — become immovable and reflect a share of all incoming damage.",
  },
  {
    id: "blaster",
    name: "Blaster",
    role: "Artillery",
    tagline: "Long-range pressure that turns rooftops into firing lines.",
    stats: [
      { label: "Power", value: 94 },
      { label: "Speed", value: 58 },
      { label: "Durability", value: 44 },
      { label: "Tech", value: 66 },
    ],
    basicAttack: "Pulse Bolt — a charged energy shot that pierces one target.",
    abilities: [
      {
        name: "Solar Flare",
        cooldown: "10s",
        description:
          "Detonate a blinding burst that scorches and blinds a cluster of foes.",
      },
      {
        name: "Arc Lance",
        cooldown: "16s",
        description:
          "Fire a piercing beam that chains between up to three enemies.",
      },
    ],
    ultimate:
      "Orbital Barrage — call down a column of plasma strikes across the battlefield.",
  },
  {
    id: "tech",
    name: "Tech Hero",
    role: "Support",
    tagline: "Wins the fight before it starts by rewriting the battlefield.",
    stats: [
      { label: "Power", value: 58 },
      { label: "Speed", value: 64 },
      { label: "Durability", value: 52 },
      { label: "Tech", value: 96 },
    ],
    basicAttack: "Drone Taser — a hovering drone delivers a stunning shock.",
    abilities: [
      {
        name: "Deploy Turret",
        cooldown: "15s",
        description:
          "Drop an auto-targeting sentry that suppresses a lane for ten seconds.",
      },
      {
        name: "System Hack",
        cooldown: "20s",
        description:
          "Disable enemy shields and reveal every hostile in the area.",
      },
    ],
    ultimate:
      "Grid Override — seize control of city systems to heal allies and lock down foes.",
  },
  {
    id: "frostbite",
    name: "Frostbite",
    role: "Controller",
    tagline: "Turns the street to ice and the fight to slow motion.",
    stats: [
      { label: "Power", value: 66 },
      { label: "Speed", value: 60 },
      { label: "Durability", value: 58 },
      { label: "Tech", value: 62 },
    ],
    basicAttack: "Ice Shard — a frozen bolt that slows the enemy it hits.",
    abilities: [
      {
        name: "Frost Nova",
        cooldown: "11s",
        description:
          "Release a radial burst of frost that freezes nearby enemies in place.",
      },
      {
        name: "Glacier Dash",
        cooldown: "9s",
        description:
          "Slide forward on a sheet of ice, chilling every enemy at the landing point.",
      },
    ],
    ultimate:
      "Blizzard — summon a storm that slows and damages everything inside it over time.",
  },
  {
    id: "shade",
    name: "Shade",
    role: "Assassin",
    tagline: "Never seen coming, never seen leaving.",
    stats: [
      { label: "Power", value: 80 },
      { label: "Speed", value: 90 },
      { label: "Durability", value: 40 },
      { label: "Tech", value: 50 },
    ],
    basicAttack: "Shadow Dagger — fast slashes with bonus backstab damage.",
    abilities: [
      {
        name: "Shadow Step",
        cooldown: "7s",
        description:
          "Teleport behind the nearest enemy and open a backstab window.",
      },
      {
        name: "Vanish",
        cooldown: "13s",
        description:
          "Turn invisible so enemies lose track of you; your next hit strikes harder.",
      },
    ],
    ultimate:
      "Night Fall — chain shadow strikes through up to six enemies in an instant.",
  },
];

export interface District {
  id: string;
  name: string;
  threat: string;
  description: string;
  accent: "primary" | "accent" | "success" | "warning" | "destructive";
}

export const DISTRICTS: District[] = [
  {
    id: "downtown",
    name: "Downtown",
    threat: "High",
    description:
      "Glass towers and neon billboards hide corporate crime behind polished lobbies. Rooftop chases and bank heists keep the skyline busy.",
    accent: "primary",
  },
  {
    id: "subway",
    name: "Subway",
    threat: "Medium",
    description:
      "A maze of tunnels beneath the city where smugglers move cargo in the dark. Trains run on a schedule — the gangs do not.",
    accent: "accent",
  },
  {
    id: "harbor",
    name: "Harbor",
    threat: "High",
    description:
      "Cargo cranes and container yards feed a black market on the waterfront. Most of Dr. Dread's weapons arrive here by night.",
    accent: "primary",
  },
  {
    id: "park",
    name: "Park",
    threat: "Low",
    description:
      "The city's green lung, where families gather and quiet deals go down. A rare calm that the villains keep trying to break.",
    accent: "success",
  },
  {
    id: "fortress",
    name: "Dr. Dread's Fortress",
    threat: "Extreme",
    description:
      "A fortified tower on the city's edge bristling with drones and energy shields. The final confrontation waits at its summit.",
    accent: "destructive",
  },
];

export interface Quest {
  id: string;
  location: string;
  objective: string;
  reward: string;
}

export const QUESTS: Quest[] = [
  {
    id: "bank-heist",
    location: "Downtown",
    objective: "Stop the bank heist at Meridian Trust.",
    reward: "Shield Upgrade",
  },
  {
    id: "track-search",
    location: "Subway",
    objective: "Clear the track search before the next train arrives.",
    reward: "Double Jump",
  },
  {
    id: "crane-rescue",
    location: "Harbor",
    objective: "Rescue the dockworkers trapped on the crane platform.",
    reward: "Grapple Line",
  },
  {
    id: "park-patrol",
    location: "Park",
    objective: "Patrol the park and disarm the planted drones.",
    reward: "Toxin Filter",
  },
  {
    id: "fortress-recon",
    location: "Fortress",
    objective: "Recon Dr. Dread's outer defenses and map the entry.",
    reward: "Armor Piercer",
  },
];

export interface BossPhase {
  id: string;
  name: string;
  behavior: string;
  counter: string;
}

export const BOSS_PHASES: BossPhase[] = [
  {
    id: "phase-1",
    name: "Phase 1 — Overcharge",
    behavior:
      "Dr. Dread opens with sweeping energy beams and summons drone escorts to pin you in place.",
    counter:
      "Break line of sight behind cover, clear the drones first, then punish the beam's recovery window.",
  },
  {
    id: "phase-2",
    name: "Phase 2 — Siege Mode",
    behavior:
      "He seals the arena and deploys turrets while charging a shockwave that cracks the floor.",
    counter:
      "Use the grapple to reach the upper catwalks, disable turrets with Tech Hero, and jump the shockwave.",
  },
  {
    id: "phase-3",
    name: "Phase 3 — Last Stand",
    behavior:
      "Armor plates shatter and he fights with reckless speed, chaining teleports into heavy strikes.",
    counter:
      "Bait the teleport, dodge on the second blink, and unload your ultimate during his exposed stagger.",
  },
];
