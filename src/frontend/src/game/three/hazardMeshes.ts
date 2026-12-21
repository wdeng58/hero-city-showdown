import { worldToScene } from "@/game/city";
import {
  ARMOR_DARK,
  CYAN,
  DESTRUCTIVE,
  WARNING,
  cssColor,
  glow,
  matte,
} from "@/game/three/materials";
import type { SceneRegistry } from "@/game/three/registry";
import type { Hazard } from "@/game/types";
import {
  BoxGeometry,
  CircleGeometry,
  Group,
  Mesh,
  type MeshStandardMaterial,
  RingGeometry,
} from "three";

/**
 * Environmental hazard meshes: an exploding car (box), a falling-debris slab
 * and a glowing electrified puddle disc. Each hazard kind gets its own pooled
 * rig; the updater syncs position and armed state every frame so a car glows
 * red as its fuse burns and a debris slab hovers before it slams down.
 *
 * Colors come from the shared material helpers so they follow the CSS tokens.
 */

interface HazardRig {
  root: Group;
  body: Mesh;
  bodyMat: MeshStandardMaterial;
  accent: Mesh;
  accentMat: MeshStandardMaterial;
  /** Debris slab only: the falling block that drops when armed. */
  slab: Mesh | null;
}

function buildCarRig(): HazardRig {
  const root = new Group();
  const bodyMat = matte(DESTRUCTIVE, 0.5);
  const body = new Mesh(new BoxGeometry(1.6, 0.7, 0.9), bodyMat);
  body.position.y = 0.45;
  root.add(body);
  const accentMat = glow(WARNING, 1.4, 0.9);
  const accent = new Mesh(new BoxGeometry(1.2, 0.18, 0.7), accentMat);
  accent.position.y = 0.92;
  root.add(accent);
  return { root, body, bodyMat, accent, accentMat, slab: null };
}

function buildDebrisRig(): HazardRig {
  const root = new Group();
  const bodyMat = matte(ARMOR_DARK, 0.8);
  const body = new Mesh(new BoxGeometry(1.4, 0.12, 1.4), bodyMat);
  body.position.y = 0.06;
  root.add(body);
  const accentMat = glow(WARNING, 1.2, 0.8);
  const accent = new Mesh(new RingGeometry(0.7, 0.95, 24), accentMat);
  accent.rotation.x = -Math.PI / 2;
  accent.position.y = 0.08;
  root.add(accent);
  const slab = new Mesh(new BoxGeometry(1.1, 0.5, 1.1), matte(ARMOR_DARK, 0.9));
  slab.position.y = 3;
  root.add(slab);
  return { root, body, bodyMat, accent, accentMat, slab };
}

function buildPuddleRig(): HazardRig {
  const root = new Group();
  const bodyMat = glow(CYAN, 0.6, 0.55);
  const body = new Mesh(new CircleGeometry(0.9, 28), bodyMat);
  body.rotation.x = -Math.PI / 2;
  body.position.y = 0.04;
  root.add(body);
  const accentMat = glow(CYAN, 1.8, 0.9);
  const accent = new Mesh(new RingGeometry(0.5, 0.62, 24), accentMat);
  accent.rotation.x = -Math.PI / 2;
  accent.position.y = 0.06;
  root.add(accent);
  return { root, body, bodyMat, accent, accentMat, slab: null };
}

function buildRig(kind: Hazard["kind"]): HazardRig {
  if (kind === "car") return buildCarRig();
  if (kind === "debris") return buildDebrisRig();
  return buildPuddleRig();
}

export function attachHazardMeshes(registry: SceneRegistry): () => void {
  const pool: Record<Hazard["kind"], HazardRig[]> = {
    car: [],
    debris: [],
    puddle: [],
  };
  const active = new Map<number, { rig: HazardRig; kind: Hazard["kind"] }>();

  const acquire = (kind: Hazard["kind"]): HazardRig => {
    const rig = pool[kind].pop() ?? buildRig(kind);
    rig.root.visible = true;
    registry.entities.add(rig.root);
    return rig;
  };

  const detach = registry.addUpdater(({ world, time }) => {
    const seen = new Set<number>();
    for (const hazard of world.hazards) {
      seen.add(hazard.id);
      let entry = active.get(hazard.id);
      if (!entry) {
        entry = { rig: acquire(hazard.kind), kind: hazard.kind };
        active.set(hazard.id, entry);
      }
      syncHazard(entry.rig, hazard, time);
    }
    for (const [id, entry] of active) {
      if (seen.has(id)) continue;
      registry.entities.remove(entry.rig.root);
      entry.rig.root.visible = false;
      pool[entry.kind].push(entry.rig);
      active.delete(id);
    }
  });

  return () => {
    detach();
    for (const entry of active.values()) disposeRig(entry.rig);
    for (const kind of ["car", "debris", "puddle"] as const) {
      for (const rig of pool[kind]) disposeRig(rig);
      pool[kind].length = 0;
    }
    active.clear();
  };
}

function disposeRig(rig: HazardRig): void {
  rig.root.traverse((object) => {
    const mesh = object as Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
  });
  rig.bodyMat.dispose();
  rig.accentMat.dispose();
}

function syncHazard(rig: HazardRig, hazard: Hazard, time: number): void {
  const pos = worldToScene(hazard.x, hazard.y);
  rig.root.position.set(pos.x, 0, pos.z);

  const pulse = 0.6 + Math.sin(time * 6 + hazard.id) * 0.4;
  const armed = hazard.armed;

  if (hazard.kind === "car") {
    // Fuse burning: the accent glows brighter and the body shakes.
    rig.accentMat.emissiveIntensity = armed ? 2.4 + pulse : 0.8;
    rig.accentMat.opacity = armed ? 1 : 0.6;
    rig.root.position.x += armed ? Math.sin(time * 40) * 0.04 : 0;
    return;
  }

  if (hazard.kind === "debris") {
    // Armed: the slab drops from above toward the ground.
    if (rig.slab) {
      const fall = armed ? Math.max(0.3, hazard.timer * 2.4) : 3;
      rig.slab.position.y = fall;
      rig.slab.rotation.y = time * (armed ? 3 : 0.4);
    }
    rig.accentMat.emissiveIntensity = armed ? 2.2 + pulse : 0.7;
    rig.accentMat.opacity = armed ? 0.95 : 0.5;
    return;
  }

  // Puddle: a steady electric shimmer, brighter while charged.
  rig.bodyMat.emissiveIntensity = armed ? 1.1 + pulse * 0.6 : 0.3;
  rig.accentMat.emissiveIntensity = armed ? 2 + pulse : 0.5;
  rig.accent.scale.setScalar(1 + (armed ? pulse * 0.12 : 0));
  rig.bodyMat.color.copy(cssColor(CYAN));
}
