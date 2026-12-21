import {
  BUILDINGS,
  type BuildingSpec,
  CITY_DEPTH,
  CITY_WIDTH,
  CROSSWALKS,
  CURB_HEIGHT,
  LANE_MARKS,
  PROPS,
  type PropSpec,
  SIDEWALK_WIDTH,
} from "@/game/city";
import { cssColor } from "@/game/three/materials";
import {
  BoxGeometry,
  CanvasTexture,
  type Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  SphereGeometry,
  type Texture,
} from "three";

export interface CityPalette {
  sky: Color;
  fog: Color;
  asphalt: Color;
  sidewalk: Color;
  laneMark: Color;
  building: Color;
  buildingDark: Color;
  windowCyan: Color;
  windowMagenta: Color;
  neonRim: Color;
  boundary: Color;
}

/**
 * Read the DESIGN.md city atmosphere tokens from CSS custom properties and
 * convert them to real sRGB colors. The authored fallbacks are deliberately
 * brighter than the raw tokens so the city reads as a lit night scene rather
 * than a black-on-black void.
 */
export function readCityPalette(): CityPalette {
  const style =
    typeof document !== "undefined"
      ? getComputedStyle(document.documentElement)
      : null;
  const read = (name: string, fallback: string): Color => {
    const raw = style?.getPropertyValue(name).trim() ?? "";
    return cssColor(raw.length > 0 ? `oklch(${raw})` : fallback);
  };
  return {
    sky: read("--city-sky", "oklch(0.28 0.06 272)"),
    fog: read("--city-fog", "oklch(0.3 0.055 272)"),
    asphalt: read("--city-asphalt", "oklch(0.34 0.03 266)"),
    sidewalk: read("--city-sidewalk", "oklch(0.52 0.02 264)"),
    laneMark: read("--city-lane-mark", "oklch(0.86 0.14 92)"),
    building: read("--city-building", "oklch(0.4 0.05 268)"),
    buildingDark: read("--city-building-dark", "oklch(0.3 0.04 270)"),
    windowCyan: read("--city-window-cyan", "oklch(0.86 0.16 198)"),
    windowMagenta: read("--city-window-magenta", "oklch(0.76 0.24 350)"),
    neonRim: read("--city-neon-rim", "oklch(0.84 0.17 198)"),
    boundary: read("--city-boundary", "oklch(0.74 0.26 350)"),
  };
}

/** Emissive window grid texture: lit cells on a dark facade. */
function makeWindowTexture(lit: Color, dark: Color): Texture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = `#${dark.getHexString()}`;
    ctx.fillRect(0, 0, size, size);
    const cols = 4;
    const rows = 4;
    const cell = size / cols;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const litCell = (r * 7 + c * 3) % 5 !== 0;
        ctx.fillStyle = litCell
          ? `#${lit.getHexString()}`
          : `#${dark.clone().offsetHSL(0, 0, 0.04).getHexString()}`;
        ctx.fillRect(c * cell + 4, r * cell + 5, cell - 8, cell - 12);
      }
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function makeBuilding(spec: BuildingSpec, palette: CityPalette): Group {
  const group = new Group();
  group.position.set(spec.x, 0, spec.z);

  const facade = new MeshStandardMaterial({
    color: palette.building,
    roughness: 0.85,
    metalness: 0.1,
  });
  const body = new Mesh(
    new BoxGeometry(spec.width, spec.height, spec.depth),
    facade,
  );
  body.position.y = spec.height / 2;
  group.add(body);

  // Emissive window strips on all four facades.
  const lit = spec.tint === "cyan" ? palette.windowCyan : palette.windowMagenta;
  const texture = makeWindowTexture(lit, palette.buildingDark);
  const windowMat = new MeshStandardMaterial({
    map: texture,
    emissive: lit,
    emissiveMap: texture,
    emissiveIntensity: 0.9,
    roughness: 0.6,
    metalness: 0.05,
  });
  const stripHeight = spec.height * 0.82;
  const stripY = spec.height * 0.5;
  const faces: { w: number; x: number; z: number; ry: number }[] = [
    { w: spec.width, x: 0, z: spec.depth / 2 + 0.02, ry: 0 },
    { w: spec.width, x: 0, z: -spec.depth / 2 - 0.02, ry: Math.PI },
    { w: spec.depth, x: spec.width / 2 + 0.02, z: 0, ry: Math.PI / 2 },
    { w: spec.depth, x: -spec.width / 2 - 0.02, z: 0, ry: -Math.PI / 2 },
  ];
  for (const face of faces) {
    const plane = new Mesh(
      new PlaneGeometry(face.w * 0.92, stripHeight),
      windowMat,
    );
    plane.position.set(face.x, stripY, face.z);
    plane.rotation.y = face.ry;
    group.add(plane);
  }

  // Rooftop silhouette variety.
  const roofMat = new MeshStandardMaterial({
    color: palette.buildingDark,
    roughness: 0.9,
    metalness: 0.15,
  });
  if (spec.roof === "hvac" || spec.roof === "both") {
    const hvac = new Mesh(
      new BoxGeometry(spec.width * 0.4, 1.6, spec.depth * 0.4),
      roofMat,
    );
    hvac.position.set(0, spec.height + 0.8, 0);
    group.add(hvac);
  }
  if (spec.roof === "antenna" || spec.roof === "both") {
    const mast = new Mesh(new CylinderGeometry(0.12, 0.18, 6, 6), roofMat);
    mast.position.set(spec.width * 0.2, spec.height + 3, 0);
    group.add(mast);
    const beacon = new Mesh(
      new SphereGeometry(0.35, 8, 8),
      new MeshStandardMaterial({
        color: palette.boundary,
        emissive: palette.boundary,
        emissiveIntensity: 1.4,
      }),
    );
    beacon.position.set(spec.width * 0.2, spec.height + 6.1, 0);
    group.add(beacon);
  }
  return group;
}

function makeProp(spec: PropSpec, palette: CityPalette): Group {
  const group = new Group();
  group.position.set(spec.x, 0, spec.z);
  group.rotation.y = spec.rotation;
  const metal = new MeshStandardMaterial({
    color: palette.buildingDark,
    roughness: 0.6,
    metalness: 0.5,
  });

  if (spec.kind === "lamp") {
    const pole = new Mesh(new CylinderGeometry(0.08, 0.1, 4.2, 6), metal);
    pole.position.y = 2.1;
    group.add(pole);
    const arm = new Mesh(new BoxGeometry(1.1, 0.1, 0.1), metal);
    arm.position.set(0.5, 4.1, 0);
    group.add(arm);
    const bulb = new Mesh(
      new SphereGeometry(0.22, 8, 8),
      new MeshStandardMaterial({
        color: palette.laneMark,
        emissive: palette.laneMark,
        emissiveIntensity: 1.6,
      }),
    );
    bulb.position.set(1, 4.05, 0);
    group.add(bulb);
  } else if (spec.kind === "hydrant") {
    const body = new Mesh(
      new CylinderGeometry(0.16, 0.2, 0.6, 8),
      new MeshStandardMaterial({ color: palette.boundary, roughness: 0.7 }),
    );
    body.position.y = 0.3;
    group.add(body);
    const cap = new Mesh(new SphereGeometry(0.16, 8, 8), metal);
    cap.position.y = 0.62;
    group.add(cap);
  } else if (spec.kind === "planter") {
    const box = new Mesh(
      new BoxGeometry(1.2, 0.5, 1.2),
      new MeshStandardMaterial({ color: palette.sidewalk, roughness: 0.9 }),
    );
    box.position.y = 0.25;
    group.add(box);
    const shrub = new Mesh(
      new SphereGeometry(0.5, 8, 8),
      new MeshStandardMaterial({ color: palette.buildingDark, roughness: 1 }),
    );
    shrub.position.y = 0.75;
    group.add(shrub);
  } else if (spec.kind === "car") {
    const body = new Mesh(
      new BoxGeometry(3.4, 0.7, 1.5),
      new MeshStandardMaterial({
        color: palette.building,
        roughness: 0.4,
        metalness: 0.6,
      }),
    );
    body.position.y = 0.55;
    group.add(body);
    const cabin = new Mesh(
      new BoxGeometry(1.7, 0.6, 1.3),
      new MeshStandardMaterial({
        color: palette.windowCyan,
        emissive: palette.windowCyan,
        emissiveIntensity: 0.25,
        roughness: 0.3,
      }),
    );
    cabin.position.set(-0.2, 1.1, 0);
    group.add(cabin);
    const tail = new Mesh(
      new BoxGeometry(0.1, 0.2, 1.2),
      new MeshStandardMaterial({
        color: palette.boundary,
        emissive: palette.boundary,
        emissiveIntensity: 1.2,
      }),
    );
    tail.position.set(-1.72, 0.6, 0);
    group.add(tail);
  } else {
    const post = new Mesh(new CylinderGeometry(0.12, 0.14, 0.9, 6), metal);
    post.position.y = 0.45;
    group.add(post);
  }
  return group;
}

/** Build the whole city block: ground, streets, sidewalks, buildings, props. */
export function buildCity(palette: CityPalette): Group {
  const city = new Group();
  city.name = "city";

  const asphaltMat = new MeshStandardMaterial({
    color: palette.asphalt,
    roughness: 0.85,
    metalness: 0.1,
  });
  const ground = new Mesh(
    new PlaneGeometry(CITY_WIDTH + 40, CITY_DEPTH + 40),
    asphaltMat,
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  city.add(ground);

  // Sidewalk ring around the playable block.
  const sidewalkMat = new MeshStandardMaterial({
    color: palette.sidewalk,
    roughness: 0.9,
    metalness: 0.05,
  });
  const innerW = CITY_WIDTH - SIDEWALK_WIDTH * 2;
  const innerD = CITY_DEPTH - SIDEWALK_WIDTH * 2;
  const ringSegments: { w: number; d: number; x: number; z: number }[] = [
    {
      w: CITY_WIDTH,
      d: SIDEWALK_WIDTH,
      x: 0,
      z: -CITY_DEPTH / 2 + SIDEWALK_WIDTH / 2,
    },
    {
      w: CITY_WIDTH,
      d: SIDEWALK_WIDTH,
      x: 0,
      z: CITY_DEPTH / 2 - SIDEWALK_WIDTH / 2,
    },
    {
      w: SIDEWALK_WIDTH,
      d: innerD,
      x: -CITY_WIDTH / 2 + SIDEWALK_WIDTH / 2,
      z: 0,
    },
    {
      w: SIDEWALK_WIDTH,
      d: innerD,
      x: CITY_WIDTH / 2 - SIDEWALK_WIDTH / 2,
      z: 0,
    },
  ];
  for (const seg of ringSegments) {
    const slab = new Mesh(
      new BoxGeometry(seg.w, CURB_HEIGHT, seg.d),
      sidewalkMat,
    );
    slab.position.set(seg.x, CURB_HEIGHT / 2, seg.z);
    city.add(slab);
  }

  // Lane markings down the central avenue.
  const markMat = new MeshStandardMaterial({
    color: palette.laneMark,
    roughness: 0.7,
    emissive: palette.laneMark,
    emissiveIntensity: 0.5,
  });
  for (const mark of LANE_MARKS) {
    const dash = new Mesh(new PlaneGeometry(0.35, 2.2), markMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(mark.x, 0.02, mark.z);
    city.add(dash);
  }
  for (const stripe of CROSSWALKS) {
    const bar = new Mesh(new PlaneGeometry(0.5, 2.4), markMat);
    bar.rotation.x = -Math.PI / 2;
    bar.position.set(stripe.x, 0.02, stripe.z);
    city.add(bar);
  }

  // Glowing magenta boundary strip marking the block limit.
  const boundaryMat = new MeshStandardMaterial({
    color: palette.boundary,
    emissive: palette.boundary,
    emissiveIntensity: 1.1,
    roughness: 0.5,
  });
  const edge = 0.18;
  const boundarySegments: { w: number; d: number; x: number; z: number }[] = [
    { w: innerW, d: edge, x: 0, z: -innerD / 2 },
    { w: innerW, d: edge, x: 0, z: innerD / 2 },
    { w: edge, d: innerD, x: -innerW / 2, z: 0 },
    { w: edge, d: innerD, x: innerW / 2, z: 0 },
  ];
  for (const seg of boundarySegments) {
    const strip = new Mesh(new BoxGeometry(seg.w, 0.06, seg.d), boundaryMat);
    strip.position.set(seg.x, 0.03, seg.z);
    city.add(strip);
  }

  for (const spec of BUILDINGS) city.add(makeBuilding(spec, palette));
  for (const spec of PROPS) city.add(makeProp(spec, palette));

  return city;
}
