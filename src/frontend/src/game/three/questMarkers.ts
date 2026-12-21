import { SIDE_QUESTS } from "@/game/heroes";
import { DESTRUCTIVE, glow } from "@/game/three/materials";
import type { World } from "@/game/types";
import {
  CylinderGeometry,
  Group,
  Mesh,
  type MeshStandardMaterial,
  SphereGeometry,
} from "three";

/**
 * Side-quest target markers: two big red emissive exclamation marks that
 * float above an active quest target. One shared material and geometry set
 * keeps every marker in the city identical and cheap.
 */

let sharedMat: MeshStandardMaterial | null = null;
const barGeo = new CylinderGeometry(0.11, 0.06, 0.62, 8);
const dotGeo = new SphereGeometry(0.1, 10, 8);

function markerMat(): MeshStandardMaterial {
  if (!sharedMat) sharedMat = glow(DESTRUCTIVE, 2.2);
  return sharedMat;
}

/** Build a pair of "!" marks; add to a figure root at local height `y`. */
export function createQuestMarker(y: number): Group {
  const marker = new Group();
  marker.name = "quest-marker";
  for (const side of [-1, 1]) {
    const bang = new Group();
    const bar = new Mesh(barGeo, markerMat());
    bar.position.y = 0.42;
    bang.add(bar);
    const dot = new Mesh(dotGeo, markerMat());
    bang.add(dot);
    bang.position.x = side * 0.2;
    marker.add(bang);
  }
  marker.position.y = y;
  marker.userData.baseY = y;
  marker.visible = false;
  return marker;
}

/** Show/hide and animate a marker (bob + slow spin). */
export function syncQuestMarker(
  marker: Group,
  active: boolean,
  time: number,
  phase: number,
): void {
  if (marker.visible !== active) marker.visible = active;
  if (!active) return;
  const baseY = marker.userData.baseY as number;
  marker.position.y = baseY + Math.sin(time * 3 + phase) * 0.08;
  marker.rotation.y = time * 1.5 + phase;
}

const QUEST_TARGETS = new Map<string, number>(
  SIDE_QUESTS.map((quest) => [quest.id, quest.target]),
);

/** True while the side quest with `id` has not reached its target. */
export function isQuestActive(world: World, id: string): boolean {
  const target = QUEST_TARGETS.get(id);
  if (target === undefined) return false;
  return (world.questProgress[id] ?? 0) < target;
}

/** Markers are skipped from per-rig geometry disposal (shared resources). */
export function isMarkerMesh(mesh: Mesh): boolean {
  return mesh.geometry === barGeo || mesh.geometry === dotGeo;
}
