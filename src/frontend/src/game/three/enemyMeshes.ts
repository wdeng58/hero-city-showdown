import { FIGURE_SCALE, worldToScene } from "@/game/city";
import {
  ARMOR,
  ARMOR_DARK,
  DESTRUCTIVE,
  cssColor,
  glow,
  matte,
  tokenColor,
} from "@/game/three/materials";
import {
  createQuestMarker,
  isMarkerMesh,
  isQuestActive,
  syncQuestMarker,
} from "@/game/three/questMarkers";
import type { SceneRegistry } from "@/game/three/registry";
import type { Enemy, EnemyKind } from "@/game/types";
import {
  BoxGeometry,
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
} from "three";

/**
 * Enemy minions: squat dark-armor figures with red emissive eyes. Minions are
 * ground brawlers (wide shoulders, stubby legs); drones hover with a spinning
 * rotor ring and a glowing core. Meshes are pooled per kind and reused as the
 * engine spawns and kills enemies.
 *
 * Minions carry layered armor plates, a glowing visor, shoulder spikes and
 * articulated arms + legs; drones get a segmented shell, glowing eye, rotor
 * blades and a thruster fin so the two variants read distinctly.
 */

interface EnemyRig {
  kind: EnemyKind;
  legs: Group[];
  root: Group;
  body: Mesh;
  eye: Mesh;
  core: Mesh;
  rotor: Mesh | null;
  bodyMat: MeshStandardMaterial;
  eyeMat: MeshStandardMaterial;
  marker: Group;
  /** Minion role accents (null for non-minions). */
  roleAccent: Group | null;
  roleAccentMat: MeshStandardMaterial | null;
  crest: Group | null;
  emitter: Group | null;
  /** Brute frontal shield plate (null unless brute). */
  shieldPlate: Group | null;
  shieldMat: MeshStandardMaterial | null;
  /** Charger dash cue (null unless charger). */
  dashCue: Mesh | null;
  dashMat: MeshStandardMaterial | null;
}

function place(
  parent: Group,
  mesh: Mesh,
  x: number,
  y: number,
  z: number,
): Mesh {
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

/**
 * Build the role-specific accents for a minion. All three accents are created
 * once per pooled rig and toggled by visibility in `syncEnemy`, so switching
 * roles never allocates:
 * - charger: forward-leaning horn crest + a dash trail cue behind the body.
 * - blaster: a shoulder-mounted emitter barrel with a glowing muzzle.
 * - brute: a broad frontal shield plate that reads as blocking.
 */
function buildRoleAccents(): {
  roleAccent: Group;
  roleAccentMat: MeshStandardMaterial;
  crest: Group;
  emitter: Group;
  shieldPlate: Group;
  shieldMat: MeshStandardMaterial;
  dashCue: Mesh;
  dashMat: MeshStandardMaterial;
} {
  const roleAccent = new Group();
  roleAccent.name = "role-accent";
  const roleAccentMat = glow(DESTRUCTIVE, 1.6);

  // Charger crest: two swept-back horns leaning forward.
  const crest = new Group();
  crest.name = "charger-crest";
  for (const side of [-1, 1]) {
    const horn = new Mesh(new ConeGeometry(0.07, 0.34, 5), roleAccentMat);
    horn.position.set(side * 0.16, 1.66, 0.06);
    horn.rotation.x = -0.9;
    horn.rotation.z = side * 0.2;
    crest.add(horn);
  }
  roleAccent.add(crest);

  // Blaster emitter: a barrel over the right shoulder with a glowing muzzle.
  const emitter = new Group();
  emitter.name = "blaster-emitter";
  const barrel = new Mesh(
    new CylinderGeometry(0.07, 0.09, 0.5, 8),
    roleAccentMat,
  );
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0.34, 1.32, 0.28);
  emitter.add(barrel);
  const muzzle = new Mesh(new SphereGeometry(0.09, 10, 8), roleAccentMat);
  muzzle.position.set(0.34, 1.32, 0.54);
  emitter.add(muzzle);
  roleAccent.add(emitter);

  // Brute shield plate: a broad slab held in front of the torso.
  const shieldPlate = new Group();
  shieldPlate.name = "brute-shield";
  const shieldMat = glow("oklch(0.7 0.14 250)", 0.9);
  const slab = new Mesh(new BoxGeometry(0.72, 0.86, 0.1), shieldMat);
  slab.position.set(0, 1.0, 0.42);
  shieldPlate.add(slab);
  const rim = new Mesh(new BoxGeometry(0.8, 0.12, 0.14), roleAccentMat);
  rim.position.set(0, 1.42, 0.42);
  shieldPlate.add(rim);
  const boss = new Mesh(new SphereGeometry(0.12, 10, 8), roleAccentMat);
  boss.position.set(0, 1.0, 0.5);
  shieldPlate.add(boss);
  roleAccent.add(shieldPlate);

  // Dash cue: a stretched glow trail behind the charger while dashing.
  const dashMat = glow(DESTRUCTIVE, 2.2, 0.7);
  const dashCue = new Mesh(new BoxGeometry(0.5, 0.5, 1.1), dashMat);
  dashCue.position.set(0, 0.9, -0.7);
  dashCue.visible = false;

  return {
    roleAccent,
    roleAccentMat,
    crest,
    emitter,
    shieldPlate,
    shieldMat,
    dashCue,
    dashMat,
  };
}

function buildRig(kind: EnemyKind): EnemyRig {
  const root = new Group();
  root.scale.setScalar(FIGURE_SCALE);
  const bodyMat = matte(ARMOR);
  const darkMat = matte(ARMOR_DARK);
  const eyeMat = new MeshStandardMaterial({
    color: cssColor(DESTRUCTIVE),
    emissive: cssColor(DESTRUCTIVE),
    emissiveIntensity: 1.6,
    roughness: 0.4,
  });

  if (kind === "crab") {
    // Drone crab: flat wide carapace, glowing teal eye stalks, pincers and
    // six splayed legs that skitter sideways.
    const shellMat = matte("oklch(0.5 0.13 45)");
    const carapace = new Mesh(new SphereGeometry(0.5, 16, 10), shellMat);
    carapace.scale.set(1.3, 0.45, 0.9);
    place(root, carapace, 0, 0.45, 0);
    const plate = new Mesh(new BoxGeometry(0.7, 0.08, 0.5), darkMat);
    place(root, plate, 0, 0.66, 0);
    eyeMat.color.copy(cssColor("oklch(0.85 0.14 190)"));
    eyeMat.emissive.copy(cssColor("oklch(0.85 0.14 190)"));
    let eye: Mesh = plate;
    for (const side of [-1, 1]) {
      const stalk = new Mesh(new CylinderGeometry(0.03, 0.03, 0.3, 6), darkMat);
      place(root, stalk, side * 0.16, 0.8, 0.28);
      eye = new Mesh(new SphereGeometry(0.07, 8, 6), eyeMat);
      place(root, eye, side * 0.16, 0.96, 0.28);
      const claw = new Mesh(new BoxGeometry(0.22, 0.14, 0.34), shellMat);
      claw.rotation.y = side * 0.5;
      place(root, claw, side * 0.55, 0.45, 0.5);
    }
    const legs: Group[] = [];
    for (const side of [-1, 1]) {
      for (const z of [-0.25, 0, 0.25]) {
        const leg = new Group();
        const seg = new Mesh(new CapsuleGeometry(0.04, 0.4, 3, 6), darkMat);
        seg.rotation.z = side * 1.0;
        place(leg, seg, side * 0.15, -0.1, 0);
        leg.position.set(side * 0.55, 0.4, z);
        root.add(leg);
        legs.push(leg);
      }
    }
    root.scale.setScalar(FIGURE_SCALE * 0.9);
    const marker = createQuestMarker(1.4);
    marker.visible = false;
    root.add(marker);
    return {
      kind,
      legs,
      root,
      body: carapace,
      eye,
      core: eye,
      rotor: null,
      bodyMat: shellMat,
      eyeMat,
      marker,
      roleAccent: null,
      roleAccentMat: null,
      crest: null,
      emitter: null,
      shieldPlate: null,
      shieldMat: null,
      dashCue: null,
      dashMat: null,
    };
  }

  if (kind === "sparkbot") {
    // Spark bot: floating electric orb inside two spinning rings.
    const orbMat = new MeshStandardMaterial({
      color: cssColor("oklch(0.9 0.18 100)"),
      emissive: cssColor("oklch(0.9 0.18 100)"),
      emissiveIntensity: 1.8,
      roughness: 0.3,
    });
    const orb = new Mesh(new SphereGeometry(0.34, 16, 12), orbMat);
    place(root, orb, 0, 1.2, 0);
    const ringA = new Mesh(new TorusGeometry(0.55, 0.04, 6, 24), eyeMat);
    eyeMat.color.copy(cssColor("oklch(0.8 0.15 230)"));
    eyeMat.emissive.copy(cssColor("oklch(0.8 0.15 230)"));
    place(root, ringA, 0, 1.2, 0);
    const ringB = new Mesh(new TorusGeometry(0.55, 0.04, 6, 24), eyeMat);
    ringB.rotation.x = Math.PI / 2;
    place(root, ringB, 0, 1.2, 0);
    for (let i = 0; i < 4; i += 1) {
      const spike = new Mesh(new ConeGeometry(0.06, 0.3, 4), orbMat);
      const a = (i / 4) * Math.PI * 2;
      spike.position.set(Math.cos(a) * 0.4, 1.2, Math.sin(a) * 0.4);
      spike.rotation.z = (-Math.cos(a) * Math.PI) / 2;
      spike.rotation.x = (Math.sin(a) * Math.PI) / 2;
      root.add(spike);
    }
    const marker = createQuestMarker(2.0);
    marker.visible = false;
    root.add(marker);
    return {
      kind,
      legs: [],
      root,
      body: orb,
      eye: ringA,
      core: orb,
      rotor: ringA,
      bodyMat: orbMat,
      eyeMat,
      marker,
      roleAccent: null,
      roleAccentMat: null,
      crest: null,
      emitter: null,
      shieldPlate: null,
      shieldMat: null,
      dashCue: null,
      dashMat: null,
    };
  }

  if (kind === "drone") {
    // Segmented shell: main sphere + upper cap + lower ring.
    const shell = new Mesh(new SphereGeometry(0.42, 16, 12), bodyMat);
    place(root, shell, 0, 1.15, 0);
    const cap = new Mesh(new SphereGeometry(0.3, 14, 10), darkMat);
    cap.scale.set(1, 0.6, 1);
    place(root, cap, 0, 1.36, 0);
    const band = new Mesh(new CylinderGeometry(0.44, 0.44, 0.08, 16), darkMat);
    place(root, band, 0, 1.15, 0);
    // Glowing eye + core.
    const core = new Mesh(new SphereGeometry(0.2, 12, 10), eyeMat);
    place(root, core, 0, 1.15, 0.3);
    const eye = new Mesh(new SphereGeometry(0.09, 10, 8), eyeMat);
    place(root, eye, 0, 1.15, 0.44);
    // Rotor with blades.
    const rotor = new Mesh(new BoxGeometry(1.5, 0.05, 0.16), darkMat);
    place(root, rotor, 0, 1.5, 0);
    const blade = new Mesh(new BoxGeometry(0.16, 0.05, 1.5), darkMat);
    place(root, blade, 0, 1.5, 0);
    // Thruster fin.
    const fin = new Mesh(new ConeGeometry(0.16, 0.4, 6), bodyMat);
    fin.position.y = 0.72;
    fin.rotation.x = Math.PI;
    root.add(fin);
    const marker = createQuestMarker(2.0);
    root.add(marker);
    return {
      kind,
      legs: [],
      root,
      body: shell,
      eye,
      core,
      rotor,
      bodyMat,
      eyeMat,
      marker,
      roleAccent: null,
      roleAccentMat: null,
      crest: null,
      emitter: null,
      shieldPlate: null,
      shieldMat: null,
      dashCue: null,
      dashMat: null,
    };
  }

  // Minion: layered torso, armored head with visor, shoulder spikes,
  // articulated arms and legs.
  const torso = new Mesh(new CapsuleGeometry(0.34, 0.5, 6, 12), bodyMat);
  place(root, torso, 0, 0.95, 0);
  const chestPlate = new Mesh(new BoxGeometry(0.5, 0.34, 0.12), darkMat);
  place(root, chestPlate, 0, 1.02, 0.3);
  const head = new Mesh(new BoxGeometry(0.42, 0.34, 0.4), darkMat);
  place(root, head, 0, 1.5, 0);
  const eye = new Mesh(new BoxGeometry(0.3, 0.08, 0.06), eyeMat);
  place(root, eye, 0, 1.52, 0.21);
  const brow = new Mesh(new BoxGeometry(0.44, 0.06, 0.06), bodyMat);
  place(root, brow, 0, 1.6, 0.2);

  for (const side of [-1, 1]) {
    // Shoulder pad + spike.
    const shoulder = new Mesh(new BoxGeometry(0.26, 0.26, 0.34), bodyMat);
    place(root, shoulder, side * 0.42, 1.2, 0);
    const spike = new Mesh(new ConeGeometry(0.08, 0.22, 5), darkMat);
    place(root, spike, side * 0.42, 1.4, 0);
    // Articulated arm: upper + forearm + claw.
    const arm = new Group();
    const upper = new Mesh(new CapsuleGeometry(0.09, 0.24, 4, 8), bodyMat);
    place(arm, upper, 0, -0.16, 0);
    const fore = new Mesh(new CapsuleGeometry(0.08, 0.22, 4, 8), darkMat);
    place(arm, fore, 0, -0.42, 0.04);
    const claw = new Mesh(new ConeGeometry(0.07, 0.16, 5), bodyMat);
    claw.rotation.x = Math.PI;
    place(arm, claw, 0, -0.58, 0.06);
    arm.position.set(side * 0.44, 1.12, 0);
    arm.rotation.z = side * 0.18;
    root.add(arm);
    // Articulated leg: thigh + shin + foot.
    const leg = new Group();
    const thigh = new Mesh(new CapsuleGeometry(0.13, 0.2, 4, 8), darkMat);
    place(leg, thigh, 0, -0.12, 0);
    const shin = new Mesh(new CapsuleGeometry(0.11, 0.18, 4, 8), bodyMat);
    place(leg, shin, 0, -0.34, 0);
    const foot = new Mesh(new BoxGeometry(0.18, 0.1, 0.26), darkMat);
    place(leg, foot, 0, -0.48, 0.04);
    leg.position.set(side * 0.17, 0.5, 0);
    root.add(leg);
  }

  const marker = createQuestMarker(2.05);
  root.add(marker);

  const accents = buildRoleAccents();
  root.add(accents.roleAccent);
  root.add(accents.dashCue);

  return {
    kind,
    legs: [],
    root,
    body: torso,
    eye,
    core: eye,
    rotor: null,
    bodyMat,
    eyeMat,
    marker,
    roleAccent: accents.roleAccent,
    roleAccentMat: accents.roleAccentMat,
    crest: accents.crest,
    emitter: accents.emitter,
    shieldPlate: accents.shieldPlate,
    shieldMat: accents.shieldMat,
    dashCue: accents.dashCue,
    dashMat: accents.dashMat,
  };
}

export function attachEnemies(registry: SceneRegistry): () => void {
  const pools: Record<EnemyKind, EnemyRig[]> = {
    minion: [],
    drone: [],
    crab: [],
    sparkbot: [],
  };
  const active = new Map<number, EnemyRig>();

  const acquire = (kind: EnemyKind): EnemyRig => {
    const pool = pools[kind];
    const rig = pool.pop() ?? buildRig(kind);
    rig.root.visible = true;
    registry.entities.add(rig.root);
    return rig;
  };

  const release = (kind: EnemyKind, rig: EnemyRig) => {
    registry.entities.remove(rig.root);
    rig.root.visible = false;
    pools[kind].push(rig);
  };

  const seen = new Set<number>();
  const detach = registry.addUpdater(({ world, time }) => {
    seen.clear();
    const minionQuest = isQuestActive(world, "bank-heist");
    const droneQuest = isQuestActive(world, "drones");
    for (const enemy of world.enemies) {
      seen.add(enemy.id);
      let rig = active.get(enemy.id);
      if (!rig) {
        rig = acquire(enemy.kind);
        active.set(enemy.id, rig);
      }
      syncEnemy(rig, enemy, time);
      if (enemy.kind === "minion" || enemy.kind === "drone") {
        syncQuestMarker(
          rig.marker,
          enemy.kind === "minion" ? minionQuest : droneQuest,
          time,
          enemy.id,
        );
      }
    }
    for (const [id, rig] of active) {
      if (seen.has(id)) continue;
      release(rig.kind, rig);
      active.delete(id);
    }
  });

  return () => {
    detach();
    for (const [id, rig] of active) {
      release(rig.kind, rig);
      active.delete(id);
    }
    for (const kind of ["minion", "drone", "crab", "sparkbot"] as const) {
      for (const rig of pools[kind]) {
        rig.root.traverse((object) => {
          const mesh = object as Mesh;
          if (mesh.geometry && !isMarkerMesh(mesh)) mesh.geometry.dispose();
        });
        rig.bodyMat.dispose();
        rig.eyeMat.dispose();
        rig.roleAccentMat?.dispose();
        rig.shieldMat?.dispose();
        rig.dashMat?.dispose();
      }
      pools[kind] = [];
    }
  };
}

function syncEnemy(rig: EnemyRig, enemy: Enemy, time: number): void {
  const pos = worldToScene(enemy.x, enemy.y);
  const bob =
    enemy.kind === "drone" ? Math.sin(time * 3 + enemy.wobble) * 0.12 : 0;
  rig.root.position.set(pos.x, 0.1 + bob, pos.z);
  rig.root.rotation.y = -enemy.facing + Math.PI / 2;

  const flash = enemy.hitFlash > 0;
  if (flash) rig.bodyMat.emissive.copy(cssColor(DESTRUCTIVE));
  else rig.bodyMat.emissive.setHex(0x000000);
  rig.bodyMat.emissiveIntensity = flash ? 1.4 : 0;
  rig.eyeMat.emissiveIntensity = flash ? 3 : 1.6;
  // Frozen / slowed enemies glow icy blue.
  if (!flash && (enemy.frozen > 0 || enemy.slow > 0)) {
    rig.bodyMat.emissive.copy(cssColor("oklch(0.86 0.1 225)"));
    rig.bodyMat.emissiveIntensity = enemy.frozen > 0 ? 1.6 : 0.6;
  } else if (!flash && enemy.kind === "sparkbot") {
    rig.bodyMat.emissive.copy(cssColor("oklch(0.9 0.18 100)"));
    rig.bodyMat.emissiveIntensity = 1.6 + Math.sin(time * 20) * 0.6;
  }

  if (enemy.kind === "crab") {
    rig.root.position.y = 0.05;
    for (const [i, leg] of rig.legs.entries()) {
      leg.rotation.x = Math.sin(time * 18 + i * 1.3) * 0.5;
    }
    // Body stays sideways to the hero while it scuttles.
    rig.root.rotation.y = -enemy.facing;
  } else if (enemy.kind === "sparkbot") {
    rig.root.position.y = 0.4 + Math.sin(time * 6 + enemy.wobble) * 0.18;
    if (rig.rotor) rig.rotor.rotation.y = time * 9;
    rig.body.scale.setScalar(1 + Math.sin(time * 14 + enemy.wobble) * 0.12);
  } else if (enemy.kind === "drone") {
    rig.root.position.y = 0.55 + bob;
    if (rig.rotor) rig.rotor.rotation.y = time * 14;
    rig.root.rotation.z = Math.sin(time * 2 + enemy.wobble) * 0.12;
  } else {
    const lunge = enemy.attackAnim
      ? 1 - enemy.attackAnim.t / enemy.attackAnim.dur
      : 0;
    rig.root.position.y = 0.1 + Math.sin(lunge * Math.PI) * 0.12;
    rig.root.rotation.z = 0;
    syncMinionRole(rig, enemy, time);
  }
}

/**
 * Show the accent that matches the minion's role and reflect live state:
 * - charger: crest shown; while dashing the body leans forward and the dash
 *   trail cue appears.
 * - blaster: emitter shown; the muzzle pulses while it is ready to fire.
 * - brute: shield plate shown while `shielded`; dimmed/broken when the shield
 *   is down so a flanked brute reads as vulnerable.
 * Missing `minionRole` renders as a plain minion (no accents).
 */
function syncMinionRole(rig: EnemyRig, enemy: Enemy, time: number): void {
  const crest = rig.crest;
  const emitter = rig.emitter;
  const shield = rig.shieldPlate;
  if (!crest && !emitter && !shield) return;
  const role = enemy.minionRole;

  if (crest) crest.visible = role === "charger";
  if (emitter) emitter.visible = role === "blaster";
  if (shield) shield.visible = role === "brute";

  // Charger dash cue + forward lean.
  const dashing = (enemy.dashTimer ?? 0) > 0;
  if (rig.dashCue) rig.dashCue.visible = role === "charger" && dashing;
  if (role === "charger" && dashing) {
    rig.root.rotation.x = 0.28;
    if (rig.dashMat) rig.dashMat.opacity = 0.5 + Math.sin(time * 30) * 0.2;
  } else {
    rig.root.rotation.x = 0;
  }

  // Blaster muzzle pulse while ready to fire.
  if (role === "blaster" && rig.roleAccentMat) {
    const ready = (enemy.attackCooldown ?? 0) <= 0;
    rig.roleAccentMat.emissiveIntensity = ready
      ? 1.6 + Math.sin(time * 10) * 0.6
      : 0.8;
  }

  // Brute shield: bright while up, dim + tilted when broken.
  if (role === "brute" && shield && rig.shieldMat) {
    const up = enemy.shielded !== false;
    rig.shieldMat.emissiveIntensity = up ? 1.1 : 0.15;
    rig.shieldMat.opacity = up ? 1 : 0.4;
    rig.shieldMat.transparent = !up;
    shield.rotation.z = up ? 0 : 0.5;
    shield.position.y = up ? 0 : -0.12;
  }
}

/** Identity color used by the enemy eye glow (kept for future per-wave tints). */
export const ENEMY_EYE = tokenColor("--destructive", DESTRUCTIVE);
