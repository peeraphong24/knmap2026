import * as THREE from 'three';
import { CampusMaterialLibrary } from './materials';

export interface AnimatedCampusHandles {
  flags: THREE.Mesh[];
  vehicles: Array<{
    mesh: THREE.Group;
    axis: 'x' | 'z';
    dir: 1 | -1;
    min: number;
    max: number;
    speed: number;
  }>;
  nightLights: THREE.PointLight[];
  interactiveTargets: THREE.Object3D[];
}

function tagInteractive(obj: THREE.Object3D, locationId: string) {
  obj.userData.locationId = locationId;
  obj.traverse((child) => {
    child.userData.locationId = locationId;
  });
}

function createHipRoofGeometry(width: number, depth: number, height: number): THREE.BufferGeometry {
  const hw = width / 2;
  const hd = depth / 2;
  const ridgeHalf = Math.max(0.2, (width - depth * 0.72) / 2);

  // 4 corners at base (y = 0), 2 ridge vertices at top (y = height)
  const positions = new Float32Array([
    // South slope (front, +Z)
    -hw, 0, hd,
    hw, 0, hd,
    ridgeHalf, height, 0,

    -hw, 0, hd,
    ridgeHalf, height, 0,
    -ridgeHalf, height, 0,

    // North slope (back, -Z)
    hw, 0, -hd,
    -hw, 0, -hd,
    -ridgeHalf, height, 0,

    hw, 0, -hd,
    -ridgeHalf, height, 0,
    ridgeHalf, height, 0,

    // West hip (-X)
    -hw, 0, -hd,
    -hw, 0, hd,
    -ridgeHalf, height, 0,

    // East hip (+X)
    hw, 0, hd,
    hw, 0, -hd,
    ridgeHalf, height, 0,
  ]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

function createGableRoofGeometry(width: number, depth: number, height: number): THREE.BufferGeometry {
  const hw = width / 2;
  const hd = depth / 2;
  const positions = new Float32Array([
    // Front slope (+Z)
    -hw, 0, hd,
    hw, 0, hd,
    hw, height, 0,

    -hw, 0, hd,
    hw, height, 0,
    -hw, height, 0,

    // Back slope (-Z)
    hw, 0, -hd,
    -hw, 0, -hd,
    -hw, height, 0,

    hw, 0, -hd,
    -hw, height, 0,
    hw, height, 0,

    // Left gable triangle (-X)
    -hw, 0, -hd,
    -hw, 0, hd,
    -hw, height, 0,

    // Right gable triangle (+X)
    hw, 0, hd,
    hw, 0, -hd,
    hw, height, 0,
  ]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

export interface AcademicBuildingOpts {
  locationId: string;
  position: [number, number, number];
  width: number;
  depth: number;
  floors: number;
  roofMat: THREE.Material;
  trimMat?: THREE.Material;
  wallMat?: THREE.Material;
  hasSolarPanels?: boolean;
  hasSchoolBanner?: boolean;
  rotationY?: number;
}

export function buildAcademicBuilding(
  opts: AcademicBuildingOpts,
  mats: CampusMaterialLibrary,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(...opts.position);
  if (opts.rotationY) group.rotation.y = opts.rotationY;

  const floorH = 2.4;
  const bodyH = opts.floors * floorH;
  const trimMat = opts.trimMat ?? mats.wallTrimBlue;
  const wallMat = opts.wallMat ?? mats.wallCream;

  // 1. Foundation plinth
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(opts.width + 0.8, 0.45, opts.depth + 0.8),
    mats.concreteLight,
  );
  plinth.position.y = 0.225;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  group.add(plinth);

  // 2. Main building volume
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(opts.width, bodyH, opts.depth),
    wallMat,
  );
  body.position.y = 0.45 + bodyH / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // 3. Floor balcony ledges & glowing window ribbons
  for (let f = 0; f < opts.floors; f++) {
    const yBase = 0.45 + f * floorH;

    // Balcony trim band
    const ledge = new THREE.Mesh(
      new THREE.BoxGeometry(opts.width + 0.35, 0.36, opts.depth + 0.35),
      trimMat,
    );
    ledge.position.y = yBase + 0.22;
    ledge.castShadow = true;
    group.add(ledge);

    // Continuous window ribbon (front & back)
    const winW = opts.width - 2.6;
    const winMesh = new THREE.Mesh(
      new THREE.BoxGeometry(winW, floorH * 0.48, opts.depth + 0.14),
      mats.windowGlass,
    );
    winMesh.position.y = yBase + floorH * 0.62;
    group.add(winMesh);

    // Window vertical mullions
    const mullionCount = Math.max(4, Math.floor(winW / 3.2));
    for (let m = 1; m < mullionCount; m++) {
      const mx = -winW / 2 + (m * winW) / mullionCount;
      const pilaster = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, floorH * 0.56, opts.depth + 0.22),
        mats.wallSoftWhite,
      );
      pilaster.position.set(mx, yBase + floorH * 0.6, 0);
      group.add(pilaster);
    }
  }

  // 4. End-cap stairwell towers
  for (const side of [-1, 1]) {
    const tower = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, bodyH + 0.4, opts.depth + 0.55),
      trimMat,
    );
    tower.position.set(side * (opts.width / 2 - 0.9), 0.45 + bodyH / 2 + 0.1, 0);
    tower.castShadow = true;
    tower.receiveShadow = true;
    group.add(tower);
  }

  // 5. Eave cornice + under-eave warm night lighting strips
  const roofY = 0.45 + bodyH;
  const eave = new THREE.Mesh(
    new THREE.BoxGeometry(opts.width + 1.2, 0.32, opts.depth + 1.2),
    mats.wallSoftWhite,
  );
  eave.position.y = roofY + 0.16;
  eave.castShadow = true;
  group.add(eave);

  const eaveStripCount = Math.max(2, Math.floor(opts.width / 8));
  for (let i = 0; i < eaveStripCount; i++) {
    const lx = -opts.width * 0.36 + (eaveStripCount > 1 ? (i * opts.width * 0.72) / (eaveStripCount - 1) : 0);
    for (const lz of [-(opts.depth / 2 + 0.32), opts.depth / 2 + 0.32]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 0.14), mats.lampBulb);
      strip.position.set(lx, roofY - 0.02, lz);
      group.add(strip);
    }
  }

  // 6. Hipped Low-Poly Roof
  const roofH = Math.min(3.4, opts.depth * 0.34);
  const roofGeo = createHipRoofGeometry(opts.width + 1.4, opts.depth + 1.4, roofH);
  const roof = new THREE.Mesh(roofGeo, opts.roofMat);
  roof.position.y = roofY + 0.32;
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  // 7. Optional Solar Panels on south-facing roof slope (Building 1!)
  if (opts.hasSolarPanels) {
    const slopeAngle = Math.atan2(roofH, (opts.depth + 1.4) / 2);
    const cols = 7;
    const rows = 2;
    const panelW = (opts.width - 6) / cols - 0.4;
    const panelD = 1.65;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(panelW, 0.12, panelD),
          mats.solarPanel,
        );
        const px = -(opts.width - 6) / 2 + (c + 0.5) * ((opts.width - 6) / cols);
        const pz = 1.15 + r * 1.95;
        const py = roofY + 0.32 + roofH * (1 - pz / ((opts.depth + 1.4) / 2)) + 0.14;
        panel.position.set(px, py, pz);
        panel.rotation.x = slopeAngle;
        panel.castShadow = true;
        group.add(panel);
      }
    }
  }

  // 8. Optional KANCHANANUKROH SCHOOL facade banner (Building 2!)
  if (opts.hasSchoolBanner) {
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(17.5, 1.5, 0.2),
      mats.schoolBanner,
    );
    signBoard.position.set(0, 0.45 + floorH * 2.18, opts.depth / 2 + 0.25);
    group.add(signBoard);
  }

  tagInteractive(group, opts.locationId);
  return group;
}

export function buildSportsDome(
  opts: {
    locationId: string;
    position: [number, number, number];
    width: number;
    depth: number;
    height: number;
    sport: 'volleyball' | 'basketball';
  },
  mats: CampusMaterialLibrary,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(...opts.position);

  // 1. Concrete court slab
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(opts.width, 0.3, opts.depth),
    mats.concreteLight,
  );
  slab.position.y = 0.15;
  slab.receiveShadow = true;
  group.add(slab);

  // 2. Painted sport court surface
  const courtMat = new THREE.MeshStandardMaterial({
    color: opts.sport === 'basketball' ? 0x2563eb : 0x0ea5e9,
    roughness: 0.72,
    metalness: 0.02,
  });
  const court = new THREE.Mesh(
    new THREE.BoxGeometry(opts.width - 1.4, 0.06, opts.depth - 2.0),
    courtMat,
  );
  court.position.y = 0.33;
  court.receiveShadow = true;
  group.add(court);

  // White court lines
  const lineMat = mats.wallSoftWhite;
  const midLine = new THREE.Mesh(
    new THREE.BoxGeometry(opts.width - 1.5, 0.04, 0.16),
    lineMat,
  );
  midLine.position.y = 0.37;
  group.add(midLine);

  if (opts.sport === 'basketball') {
    for (const zDir of [-1, 1]) {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.12, 3.0, 8),
        mats.darkSteel,
      );
      pole.position.set(0, 1.8, zDir * (opts.depth / 2 - 1.8));
      group.add(pole);

      const board = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.0, 0.12), mats.wallSoftWhite);
      board.position.set(0, 3.3, zDir * (opts.depth / 2 - 2.2));
      group.add(board);

      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.35, 0.05, 8, 16),
        mats.roofBrickOrange,
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.set(0, 2.95, zDir * (opts.depth / 2 - 2.7));
      group.add(rim);
    }
  } else {
    // Volleyball net
    for (const xSide of [-1, 1]) {
      const netPole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 2.5, 8),
        mats.darkSteel,
      );
      netPole.position.set(xSide * (opts.width / 2 - 1.2), 1.55, 0);
      group.add(netPole);
    }
    const net = new THREE.Mesh(
      new THREE.BoxGeometry(opts.width - 2.4, 0.85, 0.08),
      mats.wallSoftWhite,
    );
    net.position.set(0, 2.2, 0);
    group.add(net);
  }

  // 3. Steel truss pillars along perimeter
  const pillarRows = 4;
  for (let i = 0; i < pillarRows; i++) {
    const pz = -opts.depth / 2 + 1.1 + (i * (opts.depth - 2.2)) / (pillarRows - 1);
    for (const px of [-opts.width / 2 + 0.45, opts.width / 2 - 0.45]) {
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.2, opts.height - 1.2, 8),
        mats.darkSteel,
      );
      col.position.set(px, 0.3 + (opts.height - 1.2) / 2, pz);
      col.castShadow = true;
      group.add(col);
    }
  }

  // 4. Curved / pitched grey-blue corrugated dome roof
  const roofH = 2.4;
  const roofGeo = createGableRoofGeometry(opts.depth + 0.8, opts.width + 1.0, roofH);
  const roof = new THREE.Mesh(roofGeo, mats.roofGreyBlue);
  roof.rotation.y = Math.PI / 2;
  roof.position.y = opts.height - 0.9;
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  // Side fascia trim (blue corrugated valence like Photo 2!)
  for (const xSide of [-1, 1]) {
    const valence = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 1.35, opts.depth + 0.6),
      mats.wallTrimBlue,
    );
    valence.position.set(xSide * (opts.width / 2 + 0.35), opts.height - 1.55, 0);
    valence.castShadow = true;
    group.add(valence);
  }

  // Night ceiling light strips under dome
  for (const lz of [-opts.depth * 0.25, opts.depth * 0.25]) {
    const lightStrip = new THREE.Mesh(
      new THREE.BoxGeometry(opts.width * 0.45, 0.14, 0.5),
      mats.lampBulb,
    );
    lightStrip.position.set(0, opts.height - 1.0, lz);
    group.add(lightStrip);
  }

  tagInteractive(group, opts.locationId);
  return group;
}

export function buildFootballFieldAndFlagpole(
  mats: CampusMaterialLibrary,
  handles: AnimatedCampusHandles,
): THREE.Group {
  const group = new THREE.Group();

  // 1. Turf field at [34, 0, 18]
  const fieldBase = new THREE.Mesh(
    new THREE.BoxGeometry(20.6, 0.2, 17.6),
    mats.concreteLight,
  );
  fieldBase.position.set(34, 0.1, 18.8);
  fieldBase.receiveShadow = true;
  group.add(fieldBase);

  const turf = new THREE.Mesh(
    new THREE.BoxGeometry(19.6, 0.08, 16.6),
    mats.turfField,
  );
  turf.position.set(34, 0.22, 18.8);
  turf.receiveShadow = true;
  group.add(turf);

  // 2. Cute low-poly soccer goals (West & East ends of turf)
  for (const dir of [-1, 1]) {
    const goal = new THREE.Group();
    goal.position.set(34 + dir * 8.9, 0.26, 18.8);
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 3.6), mats.wallSoftWhite);
    cross.position.y = 1.35;
    goal.add(cross);
    for (const gz of [-1.75, 1.75]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.35, 0.16), mats.wallSoftWhite);
      post.position.set(0, 0.675, gz);
      goal.add(post);
    }
    const netMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.45,
      roughness: 0.8,
    });
    const netBox = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.3, 3.5), netMat);
    netBox.position.set(dir * 0.42, 0.65, 0);
    goal.add(netBox);
    group.add(goal);
  }

  // 3. Flagpole Pedestal & 7 Thai Flags (North edge of field at [34, 0, 8.3], in front of Building 1's 3 pavilions)
  const flagGroup = new THREE.Group();
  flagGroup.position.set(34, 0, 8.3);

  const stage = new THREE.Mesh(
    new THREE.BoxGeometry(12, 0.5, 2.8),
    mats.concreteLight,
  );
  stage.position.y = 0.25;
  stage.receiveShadow = true;
  flagGroup.add(stage);

  const brickBase = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 2.2, 1.5),
    mats.brickPedestal,
  );
  brickBase.position.set(0, 1.4, 0);
  brickBase.castShadow = true;
  flagGroup.add(brickBase);

  const emblem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 0.12, 12),
    mats.goldAccent,
  );
  emblem.rotation.x = Math.PI / 2;
  emblem.position.set(0, 1.75, 0.78);
  flagGroup.add(emblem);

  // Main tall flagpole + 6 flanking poles
  const poleOffsets = [
    { x: 0, h: 12.5, flagW: 2.2, flagH: 1.4 },
    { x: -1.6, h: 8.6, flagW: 1.35, flagH: 0.88 },
    { x: 1.6, h: 8.6, flagW: 1.35, flagH: 0.88 },
    { x: -3.1, h: 7.4, flagW: 1.25, flagH: 0.82 },
    { x: 3.1, h: 7.4, flagW: 1.25, flagH: 0.82 },
    { x: -4.5, h: 7.0, flagW: 1.2, flagH: 0.78 },
    { x: 4.5, h: 7.0, flagW: 1.2, flagH: 0.78 },
  ];

  poleOffsets.forEach((p, idx) => {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.1, p.h, 8),
      mats.metalPole,
    );
    pole.position.set(p.x, 0.5 + p.h / 2, 0);
    pole.castShadow = true;
    flagGroup.add(pole);

    const finial = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 8),
      mats.goldAccent,
    );
    finial.position.set(p.x, 0.5 + p.h + 0.08, 0);
    flagGroup.add(finial);

    const flagGeo = new THREE.PlaneGeometry(p.flagW, p.flagH, 6, 2);
    flagGeo.translate(p.flagW / 2, 0, 0);
    const flagMesh = new THREE.Mesh(flagGeo, mats.thaiFlagMat);
    flagMesh.position.set(p.x, 0.5 + p.h - p.flagH * 0.6, 0);
    flagMesh.userData.phase = idx * 0.8;
    flagGroup.add(flagMesh);
    handles.flags.push(flagMesh);
  });

  group.add(flagGroup);

  // 4. Grandstand Bleachers (อัฒจันทร์) at South edge of field [34, 0, 29.2]
  const standGroup = new THREE.Group();
  standGroup.position.set(34, 0, 29.2);

  for (let t = 0; t < 3; t++) {
    const tier = new THREE.Mesh(
      new THREE.BoxGeometry(17.5, 0.65 * (t + 1), 1.15),
      t === 1 ? mats.wallTrimBlue : mats.concreteLight,
    );
    tier.position.set(0, (0.65 * (t + 1)) / 2, -1.1 + t * 1.15);
    tier.castShadow = true;
    tier.receiveShadow = true;
    standGroup.add(tier);
  }

  // Stand roof
  const standRoof = new THREE.Mesh(
    new THREE.BoxGeometry(18.2, 0.35, 4.4),
    mats.roofGreyBlue,
  );
  standRoof.position.set(0, 4.2, 0.2);
  standRoof.rotation.x = -0.15;
  standRoof.castShadow = true;
  standGroup.add(standRoof);

  for (const sx of [-8, 0, 8]) {
    const sCol = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 4.0, 8), mats.darkSteel);
    sCol.position.set(sx, 2.0, 1.5);
    standGroup.add(sCol);
  }
  group.add(standGroup);

  // 5. ห้องแก้วกาญจนา (Glass pavilion near SW corner of grandstand [26.8, 0, 32.6])
  const glassRoom = new THREE.Group();
  glassRoom.position.set(26.8, 0, 32.6);
  const gBase = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.35, 3.0), mats.concreteLight);
  gBase.position.y = 0.175;
  glassRoom.add(gBase);
  const gWalls = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.2, 2.4), mats.windowGlass);
  gWalls.position.y = 1.45;
  glassRoom.add(gWalls);
  const gRoof = new THREE.Mesh(createHipRoofGeometry(5.4, 3.4, 1.3), mats.roofGreyBlue);
  gRoof.position.y = 2.55;
  gRoof.castShadow = true;
  glassRoom.add(gRoof);
  group.add(glassRoom);

  tagInteractive(group, 'football-field');
  return group;
}

export function buildThaiPavilion(
  opts: {
    locationId: string;
    position: [number, number, number];
    scale?: number;
    roofMat: THREE.Material;
    pillarMat?: THREE.Material;
    tiers?: number;
    cruciform?: boolean;
    rotationY?: number;
  },
  mats: CampusMaterialLibrary,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(...opts.position);
  if (opts.rotationY) group.rotation.y = opts.rotationY;
  const s = opts.scale ?? 1;
  const tiers = opts.tiers ?? 2;
  const pillarMat = opts.pillarMat ?? mats.wallSoftWhite;

  // 1. Elevated platform base
  const base1 = new THREE.Mesh(
    new THREE.BoxGeometry(6.4 * s, 0.45 * s, 6.4 * s),
    mats.concreteLight,
  );
  base1.position.y = 0.225 * s;
  base1.receiveShadow = true;
  base1.castShadow = true;
  group.add(base1);

  const base2 = new THREE.Mesh(
    new THREE.BoxGeometry(5.2 * s, 0.45 * s, 5.2 * s),
    mats.wallSoftWhite,
  );
  base2.position.y = 0.675 * s;
  base2.receiveShadow = true;
  group.add(base2);

  // 2. Four corner columns (plus walls if cruciform shrine)
  const colH = 2.8 * s;
  const colPos = 1.9 * s;
  for (const cx of [-colPos, colPos]) {
    for (const cz of [-colPos, colPos]) {
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16 * s, 0.2 * s, colH, 8),
        pillarMat,
      );
      col.position.set(cx, 0.9 * s + colH / 2, cz);
      col.castShadow = true;
      group.add(col);
    }
  }

  if (opts.cruciform) {
    // Inner shrine sanctuary with golden doorway
    const core = new THREE.Mesh(
      new THREE.BoxGeometry(3.2 * s, colH * 0.92, 3.2 * s),
      mats.wallSoftWhite,
    );
    core.position.y = 0.9 * s + colH * 0.46;
    core.castShadow = true;
    group.add(core);

    const door = new THREE.Mesh(
      new THREE.BoxGeometry(1.1 * s, 1.8 * s, 3.35 * s),
      mats.goldAccent,
    );
    door.position.y = 0.9 * s + 0.9 * s;
    group.add(door);
  }

  // 3. Interior night ceiling lamp + Tiered Thai roofs
  let yCursor = 0.9 * s + colH;
  const ceilingLamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.28 * s, 8, 8),
    mats.lampBulb,
  );
  ceilingLamp.position.set(0, yCursor - 0.18 * s, 0);
  group.add(ceilingLamp);

  const beamGlow = new THREE.Mesh(
    new THREE.BoxGeometry(2.6 * s, 0.08 * s, 0.24 * s),
    mats.lampBulb,
  );
  beamGlow.position.set(0, yCursor - 0.05 * s, 0);
  group.add(beamGlow);

  for (let t = 0; t < tiers; t++) {
    const factor = 1 - t * 0.24;
    const rw = 6.2 * s * factor;
    const rd = 6.2 * s * factor;
    const rh = 1.45 * s * factor;

    const rMesh = new THREE.Mesh(createHipRoofGeometry(rw, rd, rh), opts.roofMat);
    rMesh.position.y = yCursor;
    rMesh.castShadow = true;
    group.add(rMesh);

    if (opts.cruciform && t === 0) {
      // Cross gable wings
      const wing = new THREE.Mesh(createGableRoofGeometry(6.8 * s, 3.4 * s, 1.3 * s), opts.roofMat);
      wing.position.y = yCursor;
      wing.castShadow = true;
      group.add(wing);
    }

    yCursor += rh * 0.72;
  }

  // 4. Golden Thai spire finial (ยอดมณฑป / ช่อฟ้า)
  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(0.38 * s, 2.2 * s, 8),
    mats.goldAccent,
  );
  spire.position.y = yCursor + 1.0 * s;
  spire.castShadow = true;
  group.add(spire);

  tagInteractive(group, opts.locationId);
  return group;
}

export function buildHistoricClinic(
  locationId: string,
  position: [number, number, number],
  mats: CampusMaterialLibrary,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(...position);

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.5, 7.6), mats.concreteLight);
  plinth.position.y = 0.25;
  plinth.receiveShadow = true;
  group.add(plinth);

  const body = new THREE.Mesh(new THREE.BoxGeometry(11.6, 3.6, 6.4), mats.wallHeritage);
  body.position.y = 2.3;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Portico entrance facing North (+Z is South, -Z faces Lak Mueang Rd)
  const portico = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.3, 2.0), mats.wallHeritage);
  portico.position.set(0, 2.15, -3.7);
  portico.castShadow = true;
  group.add(portico);

  // Windows along heritage facade
  for (const wx of [-4.0, -2.0, 2.0, 4.0]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.5, 6.56), mats.windowGlass);
    win.position.set(wx, 2.35, 0);
    group.add(win);
  }

  const roof = new THREE.Mesh(createHipRoofGeometry(12.8, 7.6, 2.5), mats.roofBrickOrange);
  roof.position.y = 4.1;
  roof.castShadow = true;
  group.add(roof);

  const porticoRoof = new THREE.Mesh(createGableRoofGeometry(4.6, 2.6, 1.2), mats.roofBrickOrange);
  porticoRoof.rotation.y = Math.PI / 2;
  porticoRoof.position.set(0, 3.8, -3.7);
  porticoRoof.castShadow = true;
  group.add(porticoRoof);

  tagInteractive(group, locationId);
  return group;
}

export function buildSpiritHouse(
  locationId: string,
  position: [number, number, number],
  mats: CampusMaterialLibrary,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(...position);

  // Tiled brick-edged sanctuary terrace
  const terrace = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.28, 3.8), mats.concreteLight);
  terrace.position.y = 0.14;
  terrace.receiveShadow = true;
  terrace.castShadow = true;
  group.add(terrace);

  const innerPad = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.14, 3.1), mats.brickPedestal);
  innerPad.position.y = 0.34;
  innerPad.receiveShadow = true;
  group.add(innerPad);

  // Front steps facing South (+Z) / West (-X)
  const step = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.18, 0.7), mats.concreteLight);
  step.position.set(0, 0.09, 2.15);
  group.add(step);

  // Main ศาลพระภูมิ pedestal column
  const pedBase = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.36, 1.15), mats.wallSoftWhite);
  pedBase.position.set(0, 0.58, -0.15);
  pedBase.castShadow = true;
  group.add(pedBase);

  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 1.65, 8), mats.wallSoftWhite);
  pillar.position.set(0, 1.58, -0.15);
  pillar.castShadow = true;
  group.add(pillar);

  // Offering ledge
  const ledge = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.18, 1.55), mats.goldAccent);
  ledge.position.set(0, 2.46, -0.15);
  ledge.castShadow = true;
  group.add(ledge);

  // Miniature Thai pavilion shrine house
  const shrineWalls = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.95, 1.05), mats.wallSoftWhite);
  shrineWalls.position.set(0, 3.02, -0.15);
  shrineWalls.castShadow = true;
  group.add(shrineWalls);

  // Warm shrine interior glow visible at night
  const shrineGlow = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.62, 1.12), mats.lampBulb);
  shrineGlow.position.set(0, 3.02, -0.15);
  group.add(shrineGlow);

  // Tiered Thai red-and-gold roof & spire
  const roof1 = new THREE.Mesh(createHipRoofGeometry(1.75, 1.75, 0.62), mats.roofThaiRed);
  roof1.position.set(0, 3.48, -0.15);
  roof1.castShadow = true;
  group.add(roof1);

  const roof2 = new THREE.Mesh(createHipRoofGeometry(1.15, 1.15, 0.52), mats.roofThaiGold);
  roof2.position.set(0, 3.92, -0.15);
  roof2.castShadow = true;
  group.add(roof2);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.72, 8), mats.goldAccent);
  spire.position.set(0, 4.72, -0.15);
  group.add(spire);

  // Incense & lotus flower urns at front of terrace
  for (const fx of [-0.72, 0.72]) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.35, 8), mats.goldAccent);
    pot.position.set(fx, 0.58, 1.05);
    group.add(pot);
  }

  tagInteractive(group, locationId);
  return group;
}

export function buildMotorcycleParking(
  locationId: string,
  position: [number, number, number],
  mats: CampusMaterialLibrary,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(...position);

  const width = 15.6;
  const depth = 4.0;

  // Concrete apron
  const pad = new THREE.Mesh(new THREE.BoxGeometry(width, 0.16, depth), mats.concreteLight);
  pad.position.y = 0.08;
  pad.receiveShadow = true;
  group.add(pad);

  // White parking bay divider stripes
  const bayCount = 12;
  for (let i = 0; i <= bayCount; i++) {
    const bx = -width / 2 + 0.6 + (i * (width - 1.2)) / bayCount;
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 2.5), mats.wallSoftWhite);
    line.position.set(bx, 0.17, 0.15);
    group.add(line);
  }

  // Steel support columns (front & back rows)
  const postXs = [-7.1, -2.4, 2.4, 7.1];
  postXs.forEach((px) => {
    const backPost = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.75, 8), mats.darkSteel);
    backPost.position.set(px, 1.45, -1.55);
    backPost.castShadow = true;
    group.add(backPost);

    const frontPost = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.05, 8), mats.darkSteel);
    frontPost.position.set(px, 1.6, 1.55);
    frontPost.castShadow = true;
    group.add(frontPost);
  });

  // Slanted canopy roof + trim fascia
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(width + 0.5, 0.18, depth + 0.45), mats.roofGreyBlue);
  canopy.position.set(0, 2.95, 0);
  canopy.rotation.x = -0.09;
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  group.add(canopy);

  const fascia = new THREE.Mesh(new THREE.BoxGeometry(width + 0.6, 0.24, 0.18), mats.wallTrimBlue);
  fascia.position.set(0, 3.12, depth / 2 + 0.18);
  group.add(fascia);

  // Under-canopy light tubes
  for (const lx of [-4.2, 0, 4.2]) {
    const tube = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.16), mats.lampBulb);
    tube.position.set(lx, 2.78, 0.2);
    group.add(tube);
  }

  // Cute Low-Poly student motorcycles parked neatly in bays
  const bikeColors = [0xef4444, 0x2563eb, 0xf8fafc, 0x1e293b, 0x10b981, 0xf59e0b];
  for (let i = 0; i < bayCount; i++) {
    // Leave 1 bay open for natural look
    if (i === 5) continue;
    const bx = -width / 2 + 1.2 + (i * (width - 1.2)) / bayCount;
    const bike = new THREE.Group();
    bike.position.set(bx, 0.16, 0.1);
    bike.rotation.y = (i % 2 === 0 ? 0.05 : -0.05);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: bikeColors[i % bikeColors.length],
      roughness: 0.35,
      metalness: 0.22,
    });

    // Front & rear wheels
    for (const wz of [-0.52, 0.52]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 8), mats.darkSteel);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(0, 0.24, wz);
      bike.add(wheel);
    }

    // Scooter chassis & seat
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 1.05), bodyMat);
    chassis.position.set(0, 0.44, 0);
    chassis.castShadow = true;
    bike.add(chassis);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.56), mats.darkSteel);
    seat.position.set(0, 0.65, 0.18);
    bike.add(seat);

    // Front shield & handlebar
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.46, 0.24), bodyMat);
    shield.position.set(0, 0.62, -0.4);
    bike.add(shield);

    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.07, 0.09), mats.darkSteel);
    bar.position.set(0, 0.9, -0.4);
    bike.add(bar);

    const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.08), mats.lampBulb);
    headlight.position.set(0, 0.78, -0.52);
    bike.add(headlight);

    group.add(bike);
  }

  tagInteractive(group, locationId);
  return group;
}

export function buildBuddhaShrine(
  locationId: string,
  position: [number, number, number],
  mats: CampusMaterialLibrary,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(...position);
  // Face North (-Z) directly toward the Nursing Room across the road
  group.rotation.y = Math.PI;

  // Elevated concrete & brick shrine terrace
  const terrace = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.26, 3.8), mats.concreteLight);
  terrace.position.y = 0.13;
  terrace.receiveShadow = true;
  terrace.castShadow = true;
  group.add(terrace);

  // Front steps
  const step = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.16, 0.7), mats.concreteLight);
  step.position.set(0, 0.08, 2.15);
  group.add(step);

  // Tiered pedestal (ฐานชุกชี)
  const ped1 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.45, 1.8), mats.wallSoftWhite);
  ped1.position.set(0, 0.48, -0.2);
  ped1.castShadow = true;
  group.add(ped1);

  const ped2 = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.35, 1.35), mats.goldAccent);
  ped2.position.set(0, 0.88, -0.2);
  ped2.castShadow = true;
  group.add(ped2);

  // Seated Golden Buddha Statue (พระพุทธรูปปางมารวิชัย/สมาธิ)
  const lotusBase = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 0.25, 10), mats.goldAccent);
  lotusBase.position.set(0, 1.18, -0.2);
  lotusBase.castShadow = true;
  group.add(lotusBase);

  const crossedLegs = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.34, 0.72), mats.goldAccent);
  crossedLegs.position.set(0, 1.45, -0.18);
  crossedLegs.castShadow = true;
  group.add(crossedLegs);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.88, 8), mats.goldAccent);
  torso.position.set(0, 2.02, -0.22);
  torso.castShadow = true;
  group.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 10, 10), mats.goldAccent);
  head.position.set(0, 2.66, -0.2);
  head.castShadow = true;
  group.add(head);

  const ushnisha = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.38, 8), mats.goldAccent);
  ushnisha.position.set(0, 3.04, -0.2);
  group.add(ushnisha);

  // Golden halo behind statue (ประภามณฑล)
  const halo = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.08, 16), mats.lampBulb);
  halo.rotation.x = Math.PI / 2;
  halo.position.set(0, 2.45, -0.62);
  group.add(halo);

  // Open-air 4-pillar Thai pavilion canopy above the Buddha
  for (const cx of [-1.55, 1.55]) {
    for (const cz of [-1.45, 1.1]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 3.3, 8), mats.wallSoftWhite);
      col.position.set(cx, 1.9, cz);
      col.castShadow = true;
      group.add(col);
    }
  }
  const canopyRoof = new THREE.Mesh(createHipRoofGeometry(4.0, 3.4, 1.1), mats.roofThaiGold);
  canopyRoof.position.set(0, 3.55, -0.18);
  canopyRoof.castShadow = true;
  group.add(canopyRoof);

  const finial = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.7, 8), mats.goldAccent);
  finial.position.set(0, 4.95, -0.18);
  group.add(finial);

  tagInteractive(group, locationId);
  return group;
}

export function buildRestDomeWithTables(
  locationId: string,
  position: [number, number, number],
  mats: CampusMaterialLibrary,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(...position);

  const width = 19.5;
  const depth = 6.4;
  const height = 5.4;

  // Paved courtyard terrace floor
  const floor = new THREE.Mesh(new THREE.BoxGeometry(width + 1.2, 0.16, depth + 0.8), mats.concreteLight);
  floor.position.y = 0.08;
  floor.receiveShadow = true;
  group.add(floor);

  // Steel pillars supporting the barrel-vault dome roof
  for (const px of [-9.0, -3.0, 3.0, 9.0]) {
    for (const pz of [-2.85, 2.85]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, height - 1.2, 8), mats.darkSteel);
      col.position.set(px, (height - 1.2) / 2 + 0.16, pz);
      col.castShadow = true;
      group.add(col);
    }
  }

  // Curved barrel-vault roof running East-West along X
  const archGeo = new THREE.CylinderGeometry(
    depth / 2 + 0.35,
    depth / 2 + 0.35,
    width + 0.6,
    14,
    1,
    false,
    0,
    Math.PI,
  );
  archGeo.rotateZ(Math.PI / 2);
  archGeo.scale(1, 0.56, 1);
  const roofMesh = new THREE.Mesh(archGeo, mats.roofGreyBlue);
  roofMesh.position.y = height - 1.1;
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  group.add(roofMesh);

  // Under-dome warm light tubes
  for (const lx of [-6.0, 0, 6.0]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 0.28), mats.lampBulb);
    lamp.position.set(lx, height - 0.35, 0);
    group.add(lamp);
  }

  // Many Low-Poly stone tables & benches (โต๊ะม้าหินอ่อน / โต๊ะหิน) arranged in 2 rows of 5
  const tableXs = [-7.2, -3.6, 0, 3.6, 7.2];
  const tableZs = [-1.45, 1.45];
  tableXs.forEach((tx) => {
    tableZs.forEach((tz) => {
      const setGroup = new THREE.Group();
      setGroup.position.set(tx, 0.16, tz);

      // Stone tabletop & pedestal
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.68, 8), mats.wallSoftWhite);
      leg.position.y = 0.34;
      setGroup.add(leg);

      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.1, 10), mats.wallSoftWhite);
      top.position.y = 0.72;
      top.castShadow = true;
      top.receiveShadow = true;
      setGroup.add(top);

      // 4 surrounding stone stools
      for (const [sx, sz] of [
        [-0.86, 0],
        [0.86, 0],
        [0, -0.86],
        [0, 0.86],
      ]) {
        const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.42, 8), mats.wallGrey);
        stool.position.set(sx, 0.21, sz);
        stool.castShadow = true;
        setGroup.add(stool);
      }

      group.add(setGroup);
    });
  });

  tagInteractive(group, locationId);
  return group;
}

export function buildCourtyardDome(
  locationId: string,
  position: [number, number, number],
  width: number,
  depth: number,
  height: number,
  mats: CampusMaterialLibrary,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(...position);

  // Paved courtyard concrete pad + subtle blue activity court inlay
  const floor = new THREE.Mesh(new THREE.BoxGeometry(width + 0.6, 0.16, depth + 0.6), mats.concreteLight);
  floor.position.y = 0.08;
  floor.receiveShadow = true;
  group.add(floor);

  const court = new THREE.Mesh(
    new THREE.BoxGeometry(width - 1.1, 0.04, depth - 0.9),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.72, metalness: 0.02 }),
  );
  court.position.y = 0.18;
  court.receiveShadow = true;
  group.add(court);

  // Steel pillars along north & south sides
  const colCols = 4;
  for (let i = 0; i < colCols; i++) {
    const px = -width / 2 + 0.65 + (i * (width - 1.3)) / (colCols - 1);
    for (const pz of [-depth / 2 + 0.25, depth / 2 - 0.25]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, height - 1.1, 8), mats.darkSteel);
      col.position.set(px, (height - 1.1) / 2 + 0.16, pz);
      col.castShadow = true;
      group.add(col);
    }
  }

  // Curved barrel-vault dome roof along East-West axis
  const archGeo = new THREE.CylinderGeometry(
    depth / 2 + 0.3,
    depth / 2 + 0.3,
    width + 0.5,
    14,
    1,
    false,
    0,
    Math.PI,
  );
  archGeo.rotateZ(Math.PI / 2);
  archGeo.scale(1, 0.55, 1);
  const roofMesh = new THREE.Mesh(archGeo, mats.roofGreyBlue);
  roofMesh.position.y = height - 1.05;
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  group.add(roofMesh);

  // Blue architectural fascia along sides
  for (const pz of [-depth / 2 - 0.18, depth / 2 + 0.18]) {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(width + 0.4, 0.42, 0.14), mats.wallTrimBlue);
    trim.position.set(0, height - 1.12, pz);
    group.add(trim);
  }

  // Warm under-dome night ceiling light tubes
  for (const lx of [-width * 0.3, 0, width * 0.3]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.26), mats.lampBulb);
    lamp.position.set(lx, height - 0.38, 0);
    group.add(lamp);
  }

  // Stone seating benches along the courtyard perimeter
  for (const bx of [-width * 0.28, 0, width * 0.28]) {
    for (const bz of [-depth * 0.32, depth * 0.32]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.36, 0.48), mats.wallSoftWhite);
      bench.position.set(bx, 0.36, bz);
      bench.castShadow = true;
      group.add(bench);
    }
  }

  tagInteractive(group, locationId);
  return group;
}

export function buildSnookerClub(
  locationId: string,
  position: [number, number, number],
  mats: CampusMaterialLibrary,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(...position);

  const width = 5.4;
  const depth = 8.2;

  const base = new THREE.Mesh(new THREE.BoxGeometry(width + 0.5, 0.35, depth + 0.5), mats.concreteLight);
  base.position.y = 0.175;
  base.receiveShadow = true;
  group.add(base);

  const body = new THREE.Mesh(new THREE.BoxGeometry(width, 3.0, depth), mats.wallCream);
  body.position.y = 1.85;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Dark slate architectural trim band
  const trim = new THREE.Mesh(new THREE.BoxGeometry(width + 0.22, 0.32, depth + 0.22), mats.wallTrimSlate);
  trim.position.y = 3.45;
  group.add(trim);

  // Large glass windows facing Building 9 (West -X) showing interior snooker tables
  const win = new THREE.Mesh(new THREE.BoxGeometry(width + 0.12, 1.55, depth - 1.6), mats.windowGlass);
  win.position.y = 1.9;
  group.add(win);

  // Interior green-felt snooker table silhouette visible through glass
  for (const tz of [-1.8, 1.8]) {
    const table = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.72, 1.35), mats.turfField);
    table.position.set(0, 1.3, tz);
    group.add(table);
  }

  // Orange-brick hip roof matching illustrated map
  const roof = new THREE.Mesh(createHipRoofGeometry(width + 0.9, depth + 0.9, 1.85), mats.roofBrickOrange);
  roof.position.y = 3.6;
  roof.castShadow = true;
  group.add(roof);

  tagInteractive(group, locationId);
  return group;
}

export function buildCarParkingShed(
  locationId: string,
  position: [number, number, number],
  width: number,
  depth: number,
  mats: CampusMaterialLibrary,
  carScale = 0.8,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(...position);

  // Concrete parking apron
  const pad = new THREE.Mesh(new THREE.BoxGeometry(width, 0.14, depth), mats.concreteLight);
  pad.position.y = 0.07;
  pad.receiveShadow = true;
  group.add(pad);

  // White bay lines
  const bayCount = Math.max(4, Math.floor(width / 2.2));
  for (let i = 0; i <= bayCount; i++) {
    const bx = -width / 2 + 0.5 + (i * (width - 1.0)) / bayCount;
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, depth - 0.5), mats.wallSoftWhite);
    line.position.set(bx, 0.15, 0);
    group.add(line);
  }

  // Steel support posts
  const postStep = Math.max(3, Math.round(width / 5.5));
  for (let i = 0; i <= postStep; i++) {
    const px = -width / 2 + 0.6 + (i * (width - 1.2)) / postStep;
    for (const pz of [-depth / 2 + 0.25, depth / 2 - 0.25]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.6, 8), mats.darkSteel);
      post.position.set(px, 1.38, pz);
      post.castShadow = true;
      group.add(post);
    }
  }

  // Canopy roof + trim
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(width + 0.4, 0.16, depth + 0.3), mats.roofGreyBlue);
  canopy.position.y = 2.75;
  canopy.rotation.x = 0.06;
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  group.add(canopy);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(width + 0.48, 0.2, 0.15), mats.wallTrimBlue);
  trim.position.set(0, 2.78, -depth / 2 - 0.1);
  group.add(trim);

  // Under-canopy light tubes
  for (let i = -1; i <= 1; i++) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.07, 0.14), mats.lampBulb);
    lamp.position.set(i * (width * 0.28), 2.58, 0);
    group.add(lamp);
  }

  // Parked Low-Poly cars inside bays
  const carPalette = [0xf8fafc, 0x3b82f6, 0x64748b, 0xef4444, 0xf59e0b, 0x10b981];
  for (let i = 0; i < bayCount; i++) {
    if (i % 4 === 2) continue; // Leave occasional empty bay
    const bx = -width / 2 + 0.5 + ((i + 0.5) * (width - 1.0)) / bayCount;
    const car = new THREE.Group();
    car.position.set(bx, 0.14, 0);
    car.rotation.y = Math.PI / 2;
    car.scale.setScalar(carScale);

    const cMat = new THREE.MeshStandardMaterial({
      color: carPalette[i % carPalette.length],
      roughness: 0.35,
      metalness: 0.22,
    });
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.68, 1.25), cMat);
    chassis.position.y = 0.48;
    chassis.castShadow = true;
    car.add(chassis);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.54, 1.05), mats.wallSoftWhite);
    cabin.position.set(-0.08, 1.04, 0);
    cabin.castShadow = true;
    car.add(cabin);

    for (const wx of [-0.68, 0.68]) {
      for (const wz of [-0.6, 0.6]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.18, 8), mats.darkSteel);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(wx, 0.24, wz);
        car.add(wheel);
      }
    }
    group.add(car);
  }

  tagInteractive(group, locationId);
  return group;
}

export function buildGardenPatch(
  locationId: string,
  position: [number, number, number],
  width: number,
  depth: number,
  mats: CampusMaterialLibrary,
  isLargeCourtyard = false,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(...position);

  const curb = new THREE.Mesh(new THREE.BoxGeometry(width, 0.16, depth), mats.concreteLight);
  curb.position.y = 0.08;
  curb.receiveShadow = true;
  group.add(curb);

  const shrubColors = [0x22c55e, 0xf43f5e, 0xfbbf24, 0xa855f7, 0x16a34a];

  if (!isLargeCourtyard) {
    // Strip garden with two lawn beds & central stone path
    const bedW = (width - 2.8) / 2;
    for (const gx of [-(bedW / 2 + 0.9), bedW / 2 + 0.9]) {
      const lawn = new THREE.Mesh(new THREE.BoxGeometry(bedW, 0.14, depth - 0.45), mats.grassPark);
      lawn.position.set(gx, 0.15, 0);
      lawn.receiveShadow = true;
      group.add(lawn);

      for (let i = 0; i < 4; i++) {
        const sx = gx - bedW * 0.35 + (i * bedW * 0.7) / 3;
        const sz = i % 2 === 0 ? -depth * 0.16 : depth * 0.16;
        const shrub = new THREE.Mesh(
          new THREE.DodecahedronGeometry(i % 2 === 0 ? 0.48 : 0.36, 0),
          new THREE.MeshStandardMaterial({
            color: shrubColors[(i + (gx > 0 ? 2 : 0)) % shrubColors.length],
            roughness: 0.78,
            flatShading: true,
          }),
        );
        shrub.position.set(sx, 0.44, sz);
        shrub.castShadow = true;
        group.add(shrub);
      }
    }
    for (const bx of [-2.8, 2.8]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.34, 0.5), mats.woodTrunk);
      bench.position.set(bx, 0.33, depth * 0.32);
      bench.castShadow = true;
      group.add(bench);
    }
  } else {
    // Larger courtyard pocket park between Building 7 and Building 8
    const lawn = new THREE.Mesh(new THREE.BoxGeometry(width - 0.6, 0.14, depth - 0.6), mats.grassPark);
    lawn.position.y = 0.15;
    lawn.receiveShadow = true;
    group.add(lawn);

    // Cross stone garden paths
    const pathNS = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, depth - 0.2), mats.concreteLight);
    pathNS.position.y = 0.16;
    const pathEW = new THREE.Mesh(new THREE.BoxGeometry(width - 0.2, 0.16, 1.4), mats.concreteLight);
    pathEW.position.y = 0.16;
    group.add(pathNS, pathEW);

    // Central circular planter & ornamental feature
    const centerRing = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.65, 0.34, 14), mats.brickPedestal);
    centerRing.position.y = 0.3;
    group.add(centerRing);
    const centerBed = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.38, 14), mats.grassPark);
    centerBed.position.y = 0.32;
    group.add(centerBed);

    // Ornamental trees + flower shrubs in the 4 quadrants
    const quadOffsets: Array<[number, number]> = [
      [-width * 0.26, -depth * 0.26],
      [width * 0.26, -depth * 0.26],
      [-width * 0.26, depth * 0.26],
      [width * 0.26, depth * 0.26],
    ];
    quadOffsets.forEach(([qx, qz], idx) => {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.5, 6), mats.woodTrunk);
      trunk.position.set(qx, 0.95, qz);
      trunk.castShadow = true;
      group.add(trunk);

      const crown = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.05, 0),
        new THREE.MeshStandardMaterial({ color: idx % 2 === 0 ? 0x38a169 : 0x48bb78, roughness: 0.8, flatShading: true }),
      );
      crown.position.set(qx, 2.2, qz);
      crown.castShadow = true;
      group.add(crown);

      const flower = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.45, 0),
        new THREE.MeshStandardMaterial({ color: shrubColors[idx % shrubColors.length], roughness: 0.78, flatShading: true }),
      );
      flower.position.set(qx * 0.52, 0.45, qz * 0.62);
      group.add(flower);
    });

    // Park benches along central path
    for (const bx of [-2.2, 2.2]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.35, 0.55), mats.woodTrunk);
      bench.position.set(bx, 0.36, 1.15);
      bench.castShadow = true;
      group.add(bench);
    }
  }

  tagInteractive(group, locationId);
  return group;
}

export function buildCoveredWalkway(
  locationId: string,
  position: [number, number, number],
  width: number,
  depth: number,
  mats: CampusMaterialLibrary,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(...position);

  const floor = new THREE.Mesh(new THREE.BoxGeometry(width, 0.16, depth), mats.concreteLight);
  floor.position.y = 0.08;
  floor.receiveShadow = true;
  group.add(floor);

  const postZCount = 4;
  for (let i = 0; i < postZCount; i++) {
    const pz = -depth / 2 + 0.8 + (i * (depth - 1.6)) / (postZCount - 1);
    for (const px of [-width / 2 + 0.25, width / 2 - 0.25]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.9, 8), mats.darkSteel);
      post.position.set(px, 1.5, pz);
      post.castShadow = true;
      group.add(post);
    }
  }

  // Gable walkway roof connecting Nursing Room (-9.2) and Snooker Club (-20.1)
  const roof = new THREE.Mesh(createGableRoofGeometry(depth + 0.3, width + 0.6, 0.85), mats.roofGreyBlue);
  roof.rotation.y = Math.PI / 2;
  roof.position.y = 2.95;
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  for (const lz of [-3.0, 0, 3.0]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 1.5), mats.lampBulb);
    lamp.position.set(0, 2.84, lz);
    group.add(lamp);
  }

  tagInteractive(group, locationId);
  return group;
}

export function buildWaterfallPond(
  locationId: string,
  position: [number, number, number],
  mats: CampusMaterialLibrary,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(...position);

  const width = 5.0;
  const depth = 7.2;

  // Garden surround pad
  const pad = new THREE.Mesh(new THREE.BoxGeometry(width, 0.16, depth), mats.grassPark);
  pad.position.y = 0.08;
  pad.receiveShadow = true;
  group.add(pad);

  // Stone pond curb & recessed turquoise water basin
  const basinRim = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.85, 0.28, depth - 1.15),
    mats.concreteLight,
  );
  basinRim.position.set(0, 0.2, 0.15);
  basinRim.receiveShadow = true;
  group.add(basinRim);

  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.14,
    metalness: 0.18,
  });
  const pondWater = new THREE.Mesh(
    new THREE.BoxGeometry(width - 1.35, 0.16, depth - 1.75),
    waterMat,
  );
  pondWater.position.set(0, 0.29, 0.22);
  pondWater.receiveShadow = true;
  group.add(pondWater);

  // Multi-tiered rockery cliff at the north side of the pond (-Z)
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x78716c,
    roughness: 0.88,
    flatShading: true,
  });
  const rockMossMat = new THREE.MeshStandardMaterial({
    color: 0x57534e,
    roughness: 0.9,
    flatShading: true,
  });

  const cliffSpecs: Array<{ x: number; y: number; z: number; r: number; sx: number; sy: number; sz: number }> = [
    { x: -0.95, y: 1.05, z: -2.15, r: 0.95, sx: 1.1, sy: 1.25, sz: 0.9 },
    { x: 0.05, y: 1.35, z: -2.2, r: 1.1, sx: 1.25, sy: 1.45, sz: 0.95 },
    { x: 1.05, y: 0.95, z: -2.05, r: 0.88, sx: 1.0, sy: 1.15, sz: 0.9 },
    { x: -0.5, y: 0.72, z: -1.45, r: 0.72, sx: 1.0, sy: 0.85, sz: 0.8 },
    { x: 0.65, y: 0.68, z: -1.4, r: 0.68, sx: 0.95, sy: 0.82, sz: 0.8 },
  ];
  cliffSpecs.forEach((c, idx) => {
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(c.r, 0),
      idx % 2 === 0 ? rockMat : rockMossMat,
    );
    rock.position.set(c.x, c.y, c.z);
    rock.scale.set(c.sx, c.sy, c.sz);
    rock.rotation.set(idx * 0.4, idx * 0.7, 0);
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
  });

  // Stepped cascading waterfall streams & white foam splash
  const cascadeMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    roughness: 0.1,
    metalness: 0.15,
    emissive: 0x0284c7,
    emissiveIntensity: 0.18,
  });
  const foamMat = mats.wallSoftWhite;

  const cascadeTiers = [
    { x: 0.02, y: 1.9, z: -1.65, w: 0.92, h: 0.75, d: 0.28 },
    { x: -0.05, y: 1.3, z: -1.25, w: 1.15, h: 0.75, d: 0.3 },
    { x: 0.0, y: 0.72, z: -0.9, w: 1.35, h: 0.72, d: 0.32 },
  ];
  cascadeTiers.forEach((t) => {
    const stream = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.d), cascadeMat);
    stream.position.set(t.x, t.y, t.z);
    stream.rotation.x = 0.25;
    group.add(stream);
  });

  for (const fx of [-0.45, 0, 0.48]) {
    const foam = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), foamMat);
    foam.position.set(fx, 0.42, -0.68);
    foam.scale.set(1.2, 0.55, 0.9);
    group.add(foam);
  }

  // Rim boulders around the pond edge
  const rimBoulders: Array<[number, number, number]> = [
    [-1.75, -1.35, 0.42],
    [-1.88, -0.2, 0.36],
    [-1.78, 1.15, 0.4],
    [-1.45, 2.35, 0.38],
    [1.75, -1.25, 0.42],
    [1.86, 0.1, 0.35],
    [1.72, 1.4, 0.4],
    [1.35, 2.4, 0.36],
  ];
  rimBoulders.forEach(([bx, bz, br], idx) => {
    const stone = new THREE.Mesh(
      new THREE.DodecahedronGeometry(br, 0),
      idx % 2 === 0 ? rockMat : rockMossMat,
    );
    stone.position.set(bx, 0.34, bz);
    stone.scale.set(1.15, 0.75, 1.0);
    stone.castShadow = true;
    group.add(stone);
  });

  // Lily pads & lotus flowers on water surface
  const lilyMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.65 });
  const lotusMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.5 });
  for (const [lx, lz, hasLotus] of [
    [-0.75, 0.85, true],
    [-0.35, 1.45, false],
    [0.72, 0.6, true],
    [0.85, 1.65, false],
  ] as Array<[number, number, boolean]>) {
    const padLeaf = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 8), lilyMat);
    padLeaf.position.set(lx, 0.39, lz);
    group.add(padLeaf);
    if (hasLotus) {
      const lotus = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.16, 6), lotusMat);
      lotus.position.set(lx, 0.47, lz);
      group.add(lotus);
    }
  }

  // Timber viewing bridge / deck at the front (+Z) edge
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.85), mats.woodTrunk);
  deck.position.set(0, 0.38, 2.75);
  deck.castShadow = true;
  group.add(deck);

  // Ornamental shrubs & night-mode lantern next to the waterfall
  const shrubMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.8, flatShading: true });
  for (const [sx, sz] of [
    [-1.7, -2.55],
    [1.7, -2.55],
    [-1.75, 2.85],
    [1.75, 2.85],
  ]) {
    const shrub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), shrubMat);
    shrub.position.set(sx, 0.48, sz);
    shrub.castShadow = true;
    group.add(shrub);
  }

  const lanternPost = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.24), rockMat);
  lanternPost.position.set(1.55, 0.52, -2.35);
  group.add(lanternPost);
  const lanternGlow = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.26), mats.lampBulb);
  lanternGlow.position.set(1.55, 0.98, -2.35);
  group.add(lanternGlow);

  tagInteractive(group, locationId);
  return group;
}

export function buildRuenChanPha(
  locationId: string,
  position: [number, number, number],
  mats: CampusMaterialLibrary,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(...position);

  const width = 5.2;
  const depth = 3.4;

  // Elevated concrete & brick terrace plinth
  const base = new THREE.Mesh(new THREE.BoxGeometry(width + 0.4, 0.34, depth + 0.4), mats.concreteLight);
  base.position.y = 0.17;
  base.receiveShadow = true;
  group.add(base);

  const step = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.18, 0.65), mats.brickPedestal);
  step.position.set(0, 0.09, depth / 2 + 0.4);
  group.add(step);

  // Heritage cream pavilion walls + blue architectural trim
  const body = new THREE.Mesh(new THREE.BoxGeometry(width - 0.3, 2.35, depth - 0.3), mats.wallCream);
  body.position.y = 1.5;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(width + 0.1, 0.26, depth + 0.1), mats.wallTrimBlue);
  trim.position.y = 2.72;
  group.add(trim);

  // Glowing glass windows on all 4 facades for bright night appearance
  const winFrontBack = new THREE.Mesh(new THREE.BoxGeometry(width - 1.1, 1.15, depth - 0.16), mats.windowGlass);
  winFrontBack.position.y = 1.58;
  group.add(winFrontBack);

  const winSides = new THREE.Mesh(new THREE.BoxGeometry(width - 0.16, 1.15, depth - 1.0), mats.windowGlass);
  winSides.position.y = 1.58;
  group.add(winSides);

  // Front porch columns & warm eave lamp
  for (const px of [-1.25, 1.25]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.35, 8), mats.wallSoftWhite);
    col.position.set(px, 1.5, depth / 2 + 0.08);
    col.castShadow = true;
    group.add(col);
  }
  const porchLamp = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.1, 0.18), mats.lampBulb);
  porchLamp.position.set(0, 2.55, depth / 2 + 0.12);
  group.add(porchLamp);

  // Orange-brick hipped Thai roof + gold crest finial
  const roof = new THREE.Mesh(createHipRoofGeometry(width + 0.8, depth + 0.8, 1.6), mats.roofBrickOrange);
  roof.position.y = 2.85;
  roof.castShadow = true;
  group.add(roof);

  const crest = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.55, 8), mats.goldAccent);
  crest.position.y = 4.65;
  group.add(crest);

  tagInteractive(group, locationId);
  return group;
}

export function buildCanteenBuilding(
  locationId: string,
  position: [number, number, number],
  width: number,
  depth: number,
  mats: CampusMaterialLibrary,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(...position);

  // Concrete dining terrace slab
  const slab = new THREE.Mesh(new THREE.BoxGeometry(width, 0.2, depth), mats.concreteLight);
  slab.position.y = 0.1;
  slab.receiveShadow = true;
  group.add(slab);

  // Food vendor stall block along the west wall side (-X)
  const stallBack = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.35, depth - 0.5), mats.wallCream);
  stallBack.position.set(-width / 2 + 0.65, 1.37, 0);
  stallBack.castShadow = true;
  stallBack.receiveShadow = true;
  group.add(stallBack);

  const stallWindow = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.95, depth - 1.1), mats.windowGlass);
  stallWindow.position.set(-width / 2 + 0.65, 1.65, 0);
  group.add(stallWindow);

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, depth - 0.7), mats.wallTrimBlue);
  counterTop.position.set(-width / 2 + 1.32, 1.05, 0);
  group.add(counterTop);

  const postCount = Math.max(3, Math.round(depth / 3.4) + 1);
  for (let i = 0; i < postCount; i++) {
    const pz = -depth / 2 + 0.45 + (i * (depth - 0.9)) / (postCount - 1);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.85, 8), mats.darkSteel);
    col.position.set(width / 2 - 0.28, 1.6, pz);
    col.castShadow = true;
    group.add(col);
  }

  // Gable roof + warm under-roof ceiling light tubes
  const roof = new THREE.Mesh(createGableRoofGeometry(depth + 0.5, width + 0.7, 1.15), mats.roofBrickOrange);
  roof.rotation.y = Math.PI / 2;
  roof.position.y = 3.0;
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  const lampCount = Math.max(2, Math.round(depth / 3.5));
  for (let i = 0; i < lampCount; i++) {
    const lz = -depth / 2 + 1.2 + (i * (depth - 2.4)) / Math.max(1, lampCount - 1);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 1.6), mats.lampBulb);
    lamp.position.set(0.25, 2.9, lz);
    group.add(lamp);
  }

  // Neat canteen tables & benches along the entire canteen length
  const tableMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.55 });
  const tableCount = Math.max(3, Math.floor(depth / 2.2));
  for (let i = 0; i < tableCount; i++) {
    const tz = -depth / 2 + 1.25 + (i * (depth - 2.5)) / Math.max(1, tableCount - 1);
    const table = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 1.2), tableMat);
    table.position.set(0.68, 0.78, tz);
    table.castShadow = true;
    group.add(table);

    for (const bx of [0.18, 1.18]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, 1.1), benchMat);
      bench.position.set(bx, 0.41, tz);
      group.add(bench);
    }
  }

  tagInteractive(group, locationId);
  return group;
}

export function buildRestroomBuilding(
  locationId: string,
  position: [number, number, number],
  width: number,
  depth: number,
  mats: CampusMaterialLibrary,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(...position);

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width + 0.35, 0.24, depth + 0.35), mats.concreteLight);
  plinth.position.y = 0.12;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Cream main walls + blue tile accent band
  const body = new THREE.Mesh(new THREE.BoxGeometry(width - 0.15, 2.5, depth - 0.15), mats.wallCream);
  body.position.y = 1.49;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(width + 0.12, 0.35, depth + 0.12), mats.wallTrimBlue);
  trim.position.y = 2.66;
  group.add(trim);

  // Upper ventilation louver glass strip (glows softly at night)
  const vent = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, 0.42, depth - 0.8), mats.windowGlass);
  vent.position.y = 2.28;
  group.add(vent);

  // Divided male (blue) & female (pink) restroom wing sign plaques facing campus (+X)
  const maleSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.65, 0.55),
    new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.4 }),
  );
  maleSign.position.set(width / 2 - 0.02, 1.55, -depth * 0.22);
  const femaleSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.65, 0.55),
    new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.4 }),
  );
  femaleSign.position.set(width / 2 - 0.02, 1.55, depth * 0.22);
  group.add(maleSign, femaleSign);

  // Warm entrance eave lamp strip facing campus (+X)
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, depth * 0.55), mats.lampBulb);
  lamp.position.set(width / 2 + 0.12, 2.5, 0);
  group.add(lamp);

  // Hipped grey-blue roof
  const roof = new THREE.Mesh(createHipRoofGeometry(width + 0.75, depth + 0.75, 1.35), mats.roofGreyBlue);
  roof.position.y = 2.82;
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  tagInteractive(group, locationId);
  return group;
}

export function buildBuilding8CanteenAndAuditorium(
  locationId: string,
  position: [number, number, number],
  width: number,
  depth: number,
  mats: CampusMaterialLibrary,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(...position);

  // 1. Concrete foundation terrace slab for Floor 1 Open Canteen
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.8, 0.4, depth + 0.8),
    mats.concreteLight,
  );
  plinth.position.y = 0.2;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  group.add(plinth);

  const floor1H = 3.0;
  const slab2Y = 0.4 + floor1H; // y = 3.4

  // 2. Floor 1 Open-Air Canteen (ชั้นที่ 1 โรงอาหารแบบเปิดโล่ง)
  // Open corner columns at left & right ends so Floor 1 canteen stays completely open-air
  for (const side of [-1, 1]) {
    for (const cz of [-(depth / 2 - 0.45), depth / 2 - 0.45]) {
      const cornerCol = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, floor1H, 0.48),
        mats.wallTrimSlate,
      );
      cornerCol.position.set(side * (width / 2 - 0.45), 0.4 + floor1H / 2, cz);
      cornerCol.castShadow = true;
      group.add(cornerCol);
    }
  }

  // Open colonnade columns along Front (+Z) and Back (-Z) supporting Floor 2
  const colXs = [-6.8, -3.4, 0, 3.4, 6.8];
  for (const cx of colXs) {
    for (const cz of [-(depth / 2 - 0.45), depth / 2 - 0.45]) {
      const pillar = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, floor1H, 0.42),
        mats.wallSoftWhite,
      );
      pillar.position.set(cx, 0.4 + floor1H / 2, cz);
      pillar.castShadow = true;
      group.add(pillar);
    }
  }

  // Food vendor stall row along the North back edge (-Z), keeping South & center fully open-air
  const stallW = width - 3.6;
  const stallBack = new THREE.Mesh(
    new THREE.BoxGeometry(stallW, 2.55, 1.5),
    mats.wallCream,
  );
  stallBack.position.set(0, 0.4 + 1.275, -depth / 2 + 1.1);
  stallBack.castShadow = true;
  stallBack.receiveShadow = true;
  group.add(stallBack);

  const stallWindow = new THREE.Mesh(
    new THREE.BoxGeometry(stallW - 0.8, 1.0, 1.56),
    mats.windowGlass,
  );
  stallWindow.position.set(0, 0.4 + 1.55, -depth / 2 + 1.1);
  group.add(stallWindow);

  const counterLedge = new THREE.Mesh(
    new THREE.BoxGeometry(stallW + 0.2, 0.16, 0.55),
    mats.wallTrimBlue,
  );
  counterLedge.position.set(0, 0.4 + 0.98, -depth / 2 + 2.02);
  group.add(counterLedge);

  // Open-air canteen tables & benches arranged in 2 visible rows
  const tableMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const benchMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.58 });
  const tableXs = [-6.6, -4.0, -1.35, 1.35, 4.0, 6.6];
  const tableZs = [0.25, 2.9];
  tableXs.forEach((tx) => {
    tableZs.forEach((tz) => {
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.1, 0.85), tableMat);
      top.position.set(tx, 0.4 + 0.76, tz);
      top.castShadow = true;
      group.add(top);

      for (const bz of [-0.62, 0.62]) {
        const bench = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.4, 0.28), benchMat);
        bench.position.set(tx, 0.4 + 0.22, tz + bz);
        group.add(bench);
      }
    });
  });

  // Bright warm ceiling strip lights inside the Floor 1 open-air canteen
  for (const lx of [-5.5, 0, 5.5]) {
    for (const lz of [-0.6, 2.4]) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.08, 0.22), mats.lampBulb);
      lamp.position.set(lx, slab2Y - 0.12, lz);
      group.add(lamp);
    }
  }

  // 3. Floor 2 Auditorium Hall (ชั้นที่ 2 หอประชุมกัลปพฤกษ์)
  const floor2Trim = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.45, 0.42, depth + 0.45),
    mats.wallTrimSlate,
  );
  floor2Trim.position.y = slab2Y + 0.12;
  floor2Trim.castShadow = true;
  group.add(floor2Trim);

  const hallH = 3.5;
  const hallBody = new THREE.Mesh(
    new THREE.BoxGeometry(width, hallH, depth),
    mats.wallCream,
  );
  hallBody.position.y = slab2Y + 0.32 + hallH / 2;
  hallBody.castShadow = true;
  hallBody.receiveShadow = true;
  group.add(hallBody);

  // Tall auditorium glass window bands & vertical pilasters along Floor 2
  const hallWin = new THREE.Mesh(
    new THREE.BoxGeometry(width - 2.6, hallH * 0.56, depth + 0.16),
    mats.windowGlass,
  );
  hallWin.position.y = slab2Y + 0.32 + hallH * 0.52;
  group.add(hallWin);

  const pilasterCount = 6;
  for (let m = 1; m < pilasterCount; m++) {
    const mx = -(width - 2.6) / 2 + (m * (width - 2.6)) / pilasterCount;
    const pilaster = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, hallH * 0.68, depth + 0.24),
      mats.wallSoftWhite,
    );
    pilaster.position.set(mx, slab2Y + 0.32 + hallH * 0.52, 0);
    group.add(pilaster);
  }

  // End-cap architectural corner trim on Floor 2 (leaving side doorways open for stairs)
  for (const side of [-1, 1]) {
    for (const cz of [-(depth / 2 - 0.55), depth / 2 - 0.55]) {
      const cornerTrim = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, hallH + 0.2, 1.3),
        mats.wallTrimSlate,
      );
      cornerTrim.position.set(side * (width / 2 - 0.45), slab2Y + 0.32 + hallH / 2, cz);
      cornerTrim.castShadow = true;
      group.add(cornerTrim);
    }
  }

  // 3B. Two-way Exterior Staircase on the West side ONLY (ข้างสวนหย่อม ขึ้นได้ทั้ง 2 ทาง ทั้งจากด้านหน้าและด้านหลัง; ไม่มีบันไดฝั่งอาคาร 9)
  const stairX = -(width / 2 + 0.88);
  const outerX = -(width / 2 + 1.58);

  // Central Floor 2 Auditorium entrance landing deck at z = 0
  const upperLanding = new THREE.Mesh(
    new THREE.BoxGeometry(1.85, 0.34, 2.8),
    mats.wallSoftWhite,
  );
  upperLanding.position.set(stairX, slab2Y + 0.14, 0);
  upperLanding.castShadow = true;
  upperLanding.receiveShadow = true;
  group.add(upperLanding);

  const landingRailOuter = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.9, 2.8),
    mats.wallTrimSlate,
  );
  landingRailOuter.position.set(outerX, slab2Y + 0.72, 0);
  group.add(landingRailOuter);

  // Support piers under the central Floor 2 landing & both stair flights
  for (const pz of [-2.8, -1.25, 1.25, 2.8]) {
    const isCenter = Math.abs(pz) < 1.5;
    const postH = isCenter ? slab2Y : 1.75;
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.12, postH, 8),
      mats.darkSteel,
    );
    post.position.set(outerX, postH / 2, pz);
    post.castShadow = true;
    group.add(post);
  }

  // Auditorium Floor 2 entrance doorway frame & glass double-doors on West side (z = 0)
  const doorFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 2.35, 1.9),
    mats.wallTrimSlate,
  );
  doorFrame.position.set(-(width / 2 + 0.04), slab2Y + 1.48, 0);
  group.add(doorFrame);

  const doorGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 2.05, 1.5),
    mats.windowGlass,
  );
  doorGlass.position.set(-(width / 2 + 0.04), slab2Y + 1.42, 0);
  group.add(doorGlass);

  // Protective porch canopy & night lamp over the Floor 2 Auditorium West entrance
  const canopy = new THREE.Mesh(
    new THREE.BoxGeometry(1.95, 0.14, 3.1),
    mats.roofBrickOrange,
  );
  canopy.position.set(stairX, slab2Y + 2.85, 0);
  canopy.rotation.z = 0.12;
  canopy.castShadow = true;
  group.add(canopy);

  const stairLamp = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.08, 1.6),
    mats.lampBulb,
  );
  stairLamp.position.set(stairX, slab2Y + 2.72, 0);
  group.add(stairLamp);

  // Symmetrical front (+Z) and back (-Z) stair flights ascending to the central Floor 2 landing
  for (const zDir of [-1, 1]) {
    const groundPad = new THREE.Mesh(
      new THREE.BoxGeometry(1.65, 0.2, 1.2),
      mats.concreteLight,
    );
    groundPad.position.set(stairX, 0.1, zDir * 4.75);
    groundPad.receiveShadow = true;
    groundPad.castShadow = true;
    group.add(groundPad);

    const stepCount = 8;
    for (let s = 0; s < stepCount; s++) {
      const t = (s + 0.5) / stepCount;
      const sy = 0.24 + t * (slab2Y + 0.06);
      const sz = zDir * (4.35 - t * 2.9);
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(1.38, 0.28, 0.44),
        mats.concreteLight,
      );
      step.position.set(stairX, sy, sz);
      step.castShadow = true;
      step.receiveShadow = true;
      group.add(step);
    }

    const stringer = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.34, 4.45),
      mats.wallTrimSlate,
    );
    stringer.position.set(outerX, 1.85, zDir * 2.85);
    stringer.rotation.x = zDir * Math.atan2(slab2Y, 3.0);
    stringer.castShadow = true;
    group.add(stringer);

    const railBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.12, 4.45),
      mats.wallSoftWhite,
    );
    railBar.position.set(outerX, 2.72, zDir * 2.85);
    railBar.rotation.x = zDir * Math.atan2(slab2Y, 3.0);
    group.add(railBar);
  }

  // Eave cornice, under-eave night strip lights & signature brick-orange hipped roof
  const roofY = slab2Y + 0.32 + hallH;
  const eave = new THREE.Mesh(
    new THREE.BoxGeometry(width + 1.2, 0.32, depth + 1.2),
    mats.wallSoftWhite,
  );
  eave.position.y = roofY + 0.16;
  eave.castShadow = true;
  group.add(eave);

  for (const lx of [-6.0, 0, 6.0]) {
    for (const lz of [-(depth / 2 + 0.32), depth / 2 + 0.32]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.08, 0.14), mats.lampBulb);
      strip.position.set(lx, roofY - 0.02, lz);
      group.add(strip);
    }
  }

  const roof = new THREE.Mesh(
    createHipRoofGeometry(width + 1.4, depth + 1.4, 3.0),
    mats.roofBrickOrange,
  );
  roof.position.y = roofY + 0.32;
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  tagInteractive(group, locationId);
  return group;
}

export function buildKnCoffeeShop(
  locationId: string,
  position: [number, number, number],
  mats: CampusMaterialLibrary,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(...position);

  // 1. Concrete cafe deck apron (flush against Building 1 front wall, north of Spine Road)
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 0.2, 2.25),
    mats.concreteLight,
  );
  deck.position.y = 0.1;
  deck.receiveShadow = true;
  deck.castShadow = true;
  group.add(deck);

  // 2. Main espresso-wood & cream cafe kiosk cabin on left half
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b3e26, roughness: 0.72, metalness: 0.05 });
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 2.15, 1.45),
    mats.wallCream,
  );
  cabin.position.set(-0.55, 0.2 + 1.075, -0.25);
  cabin.castShadow = true;
  cabin.receiveShadow = true;
  group.add(cabin);

  // Warm timber lower paneling & roof trim
  const wainscot = new THREE.Mesh(
    new THREE.BoxGeometry(3.28, 0.88, 1.5),
    woodMat,
  );
  wainscot.position.set(-0.55, 0.2 + 0.44, -0.25);
  group.add(wainscot);

  // Large front serving glass window & wooden service counter bar (+Z)
  const glassWindow = new THREE.Mesh(
    new THREE.BoxGeometry(2.45, 0.96, 0.12),
    mats.windowGlass,
  );
  glassWindow.position.set(-0.55, 1.62, 0.48);
  group.add(glassWindow);

  const counterBar = new THREE.Mesh(
    new THREE.BoxGeometry(2.65, 0.12, 0.45),
    woodMat,
  );
  counterBar.position.set(-0.55, 1.12, 0.62);
  counterBar.castShadow = true;
  group.add(counterBar);

  // Sloped cafe awning shelter over the counter & cozy night strip light
  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(3.55, 0.14, 1.05),
    mats.roofBrickOrange,
  );
  awning.position.set(-0.55, 2.25, 0.68);
  awning.rotation.x = 0.24;
  awning.castShadow = true;
  group.add(awning);

  const underLamp = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.08, 0.16),
    mats.lampBulb,
  );
  underLamp.position.set(-0.55, 2.14, 0.68);
  group.add(underLamp);

  // Pitched dark-slate kiosk roof + prominent illuminated "KN COFFEE" rooftop sign
  const kioskRoof = new THREE.Mesh(
    createHipRoofGeometry(3.65, 1.85, 0.72),
    mats.wallTrimSlate,
  );
  kioskRoof.position.set(-0.55, 2.38, -0.22);
  kioskRoof.castShadow = true;
  group.add(kioskRoof);

  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(2.7, 0.7, 0.18),
    mats.knCoffeeSignMat,
  );
  signBoard.position.set(-0.55, 2.86, 0.48);
  signBoard.castShadow = true;
  group.add(signBoard);

  // 3. Outdoor cafe bistro table & stools on the right side of the deck
  const bistroX = 1.65;
  const bistroZ = 0.2;
  const tableLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.72, 8), mats.darkSteel);
  tableLeg.position.set(bistroX, 0.2 + 0.36, bistroZ);
  group.add(tableLeg);

  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.08, 12), woodMat);
  tableTop.position.set(bistroX, 0.2 + 0.74, bistroZ);
  tableTop.castShadow = true;
  group.add(tableTop);

  const coffeeCup = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.14, 8), mats.wallSoftWhite);
  coffeeCup.position.set(bistroX, 0.2 + 0.85, bistroZ);
  group.add(coffeeCup);

  for (const sx of [-0.56, 0.56]) {
    const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.46, 8), woodMat);
    stool.position.set(bistroX + sx, 0.2 + 0.23, bistroZ);
    stool.castShadow = true;
    group.add(stool);
  }

  tagInteractive(group, locationId);
  return group;
}

export function buildBuilding1ThreePavilions(
  locationId: string,
  position: [number, number, number],
  mats: CampusMaterialLibrary,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(...position);

  // 1. Continuous elevated terrace plinth flush with Building 1's ground floor (y = 0..0.45, z = -1.28..+1.15 relative to center z=-2.6)
  const terraceW = 14.4;
  const terraceD = 2.45;
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(terraceW, 0.36, terraceD),
    mats.concreteLight,
  );
  plinth.position.set(0, 0.18, 0);
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  group.add(plinth);

  const deckTile = new THREE.Mesh(
    new THREE.BoxGeometry(terraceW - 0.25, 0.09, terraceD - 0.2),
    mats.wallCream,
  );
  deckTile.position.set(0, 0.405, -0.04);
  deckTile.receiveShadow = true;
  group.add(deckTile);

  // Rear threshold bridge seamlessly attaching directly to Building 1's front wall (-Z)
  const attachSlab = new THREE.Mesh(
    new THREE.BoxGeometry(terraceW - 0.6, 0.45, 0.48),
    mats.concreteLight,
  );
  attachSlab.position.set(0, 0.225, -terraceD / 2 - 0.14);
  attachSlab.receiveShadow = true;
  group.add(attachSlab);

  // Connecting covered breezeway roof beam linking all 3 pavilions along Building 1's front
  const backEaveRoof = new THREE.Mesh(
    new THREE.BoxGeometry(13.6, 0.18, 0.95),
    mats.roofBrickOrange,
  );
  backEaveRoof.position.set(0, 2.72, -0.92);
  backEaveRoof.rotation.x = 0.22;
  backEaveRoof.castShadow = true;
  group.add(backEaveRoof);

  // 2. Three connected Thai Pavilion Bays (เรือนซ้าย - เรือนกลาง - เรือนขวา)
  const baySpecs = [
    { x: -4.8, w: 3.8, d: 2.35, colH: 2.35, zOffset: 0.05, isCenter: false },
    { x: 0.0, w: 4.7, d: 2.55, colH: 2.55, zOffset: 0.12, isCenter: true },
    { x: 4.8, w: 3.8, d: 2.35, colH: 2.35, zOffset: 0.05, isCenter: false },
  ];

  baySpecs.forEach((bay) => {
    const pav = new THREE.Group();
    pav.position.set(bay.x, 0, bay.zOffset);

    // Front entry steps facing Spine Road (+Z)
    const stepW = bay.isCenter ? 2.5 : 1.9;
    const step1 = new THREE.Mesh(new THREE.BoxGeometry(stepW, 0.16, 0.34), mats.concreteLight);
    step1.position.set(0, 0.08, terraceD / 2 + 0.08);
    step1.receiveShadow = true;
    pav.add(step1);

    const step2 = new THREE.Mesh(new THREE.BoxGeometry(stepW - 0.25, 0.16, 0.22), mats.wallSoftWhite);
    step2.position.set(0, 0.24, terraceD / 2 - 0.04);
    pav.add(step2);

    // 4 open Thai pavilion columns with golden lotus capitals
    const colX = bay.w / 2 - 0.34;
    const colZ = bay.d / 2 - 0.32;
    const floorY = 0.45;
    for (const cx of [-colX, colX]) {
      for (const cz of [-colZ, colZ]) {
        const colBase = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.16, 0.28),
          mats.wallTrimBlue,
        );
        colBase.position.set(cx, floorY + 0.08, cz);
        pav.add(colBase);

        const col = new THREE.Mesh(
          new THREE.BoxGeometry(0.2, bay.colH, 0.2),
          mats.wallSoftWhite,
        );
        col.position.set(cx, floorY + bay.colH / 2, cz);
        col.castShadow = true;
        pav.add(col);

        const capital = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.11, 0.18, 8),
          mats.goldAccent,
        );
        capital.position.set(cx, floorY + bay.colH - 0.06, cz);
        pav.add(capital);
      }
    }

    // Perimeter student seating benches along left & right open sides (leaving front & Building 1 passage open)
    for (const side of [-1, 1]) {
      const bench = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.42, bay.d - 0.82),
        mats.woodTrunk,
      );
      bench.position.set(side * (colX - 0.06), floorY + 0.21, 0);
      bench.castShadow = true;
      pav.add(bench);

      const backrest = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.36, bay.d - 0.86),
        mats.wallSoftWhite,
      );
      backrest.position.set(side * (colX + 0.08), floorY + 0.56, 0);
      pav.add(backrest);
    }

    // Top tie-beam cornice & warm ceiling lamp inside each pavilion
    const eaveY = floorY + bay.colH;
    const cornice = new THREE.Mesh(
      new THREE.BoxGeometry(bay.w + 0.25, 0.16, bay.d + 0.25),
      mats.wallSoftWhite,
    );
    cornice.position.set(0, eaveY + 0.04, 0);
    cornice.castShadow = true;
    pav.add(cornice);

    const lampStrip = new THREE.Mesh(
      new THREE.BoxGeometry(bay.w * 0.52, 0.08, 0.2),
      mats.lampBulb,
    );
    lampStrip.position.set(0, eaveY - 0.06, 0);
    pav.add(lampStrip);

    // Main Thai hipped roof
    const tier1H = bay.isCenter ? 0.92 : 0.88;
    const roof1 = new THREE.Mesh(
      createHipRoofGeometry(bay.w + 0.72, bay.d + 0.72, tier1H),
      mats.roofBrickOrange,
    );
    roof1.position.y = eaveY + 0.12;
    roof1.castShadow = true;
    roof1.receiveShadow = true;
    pav.add(roof1);

    // Front-projecting Thai gable porch (มุขหน้า) facing Spine Road (+Z)
    const gableW = bay.isCenter ? 2.65 : 2.1;
    const gableH = bay.isCenter ? 0.95 : 0.82;
    const gableD = bay.d * 0.55 + 0.45;
    const frontGable = new THREE.Mesh(
      createGableRoofGeometry(gableD, gableW, gableH),
      mats.roofBrickOrange,
    );
    frontGable.rotation.y = Math.PI / 2;
    frontGable.position.set(0, eaveY + 0.12, bay.d * 0.28);
    frontGable.castShadow = true;
    pav.add(frontGable);

    // Golden Thai pediment emblem (หน้าบัน) & bargeboard trim on front gable
    const pedShape = new THREE.Shape();
    pedShape.moveTo(-gableW * 0.42, 0);
    pedShape.lineTo(gableW * 0.42, 0);
    pedShape.lineTo(0, gableH * 0.84);
    pedShape.closePath();
    const pedGeo = new THREE.ExtrudeGeometry(pedShape, { depth: 0.08, bevelEnabled: false });
    const pediment = new THREE.Mesh(pedGeo, mats.goldAccent);
    pediment.position.set(0, eaveY + 0.12, bay.d * 0.28 + gableD / 2 - 0.05);
    pav.add(pediment);

    // Front Chofa golden horn finial (ช่อฟ้า)
    const frontChofa = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.56, 6),
      mats.goldAccent,
    );
    frontChofa.position.set(0, eaveY + 0.12 + gableH + 0.18, bay.d * 0.28 + gableD / 2 - 0.05);
    frontChofa.rotation.x = 0.25;
    pav.add(frontChofa);

    if (bay.isCenter) {
      // Second upper roof tier & central Thai spire on center pavilion (keeping below B1's banner y=4.93)
      const roof2 = new THREE.Mesh(
        createHipRoofGeometry(bay.w * 0.66, bay.d * 0.66, 0.68),
        mats.roofBrickOrange,
      );
      roof2.position.y = eaveY + 0.12 + tier1H * 0.58;
      roof2.castShadow = true;
      pav.add(roof2);

      const spire = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 0.74, 8),
        mats.goldAccent,
      );
      spire.position.y = eaveY + 0.12 + tier1H * 0.58 + 0.68 + 0.28;
      spire.castShadow = true;
      pav.add(spire);
    } else {
      // Flanking roof ridge golden finials
      for (const fx of [-bay.w * 0.18, bay.w * 0.18]) {
        const finial = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.4, 6), mats.goldAccent);
        finial.position.set(fx, eaveY + 0.12 + tier1H + 0.12, 0);
        pav.add(finial);
      }
    }

    group.add(pav);
  });

  tagInteractive(group, locationId);
  return group;
}

export function buildRoadsAndEnvironment(
  mats: CampusMaterialLibrary,
  handles: AnimatedCampusHandles,
): THREE.Group {
  const env = new THREE.Group();

  // 1. Extended lush green ground plane (seamless to fog horizon)
  const worldGround = new THREE.Mesh(
    new THREE.PlaneGeometry(520, 520),
    mats.grassPark,
  );
  worldGround.rotation.x = -Math.PI / 2;
  worldGround.position.y = -0.18;
  worldGround.receiveShadow = true;
  env.add(worldGround);

  // 2. Campus main courtyard base pad (x: -59..+59, z: -34..+35)
  const campusPad = new THREE.Mesh(
    new THREE.BoxGeometry(118, 0.22, 69),
    mats.concretePlaza,
  );
  campusPad.position.set(0, -0.07, 0.5);
  campusPad.receiveShadow = true;
  env.add(campusPad);

  // 3. Central Activity Plaza decorative court lines & green islands
  const plazaHighlight = new THREE.Mesh(
    new THREE.BoxGeometry(11.5, 0.04, 12.5),
    new THREE.MeshStandardMaterial({ color: 0xddd4c3, roughness: 0.85 }),
  );
  plazaHighlight.position.set(-3.2, 0.05, 13.5);
  plazaHighlight.receiveShadow = true;
  tagInteractive(plazaHighlight, 'central-plaza');
  env.add(plazaHighlight);

  // 3B. Internal Campus Roads (เส้นถนนภายในโรงเรียนเชื่อมประตู 1–6 และรอบลานกิจกรรม)
  const addCampusRoad = (cx: number, cz: number, w: number, d: number, dashAxis: 'x' | 'z') => {
    const road = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), mats.campusRoad);
    road.position.set(cx, 0.055, cz);
    road.receiveShadow = true;
    env.add(road);

    // Subtle white centerline dashes
    const len = dashAxis === 'x' ? w : d;
    const steps = Math.floor(len / 4.5);
    for (let i = 0; i < steps; i++) {
      const offset = -len / 2 + 2.25 + i * 4.5;
      const dash = new THREE.Mesh(
        new THREE.BoxGeometry(dashAxis === 'x' ? 2.0 : 0.14, 0.02, dashAxis === 'x' ? 0.14 : 2.0),
        mats.wallSoftWhite,
      );
      dash.position.set(
        dashAxis === 'x' ? cx + offset : cx,
        0.085,
        dashAxis === 'z' ? cz + offset : cz,
      );
      env.add(dash);
    }
  };

  // Main Central East-West Spine road in front of Buildings 3, 2, 1 (connecting Gate 5-6 West out to Gate 1 East!)
  addCampusRoad(0.0, 0.5, 119.0, 3.4, 'x');

  // North Academic Road behind Buildings 3 & 2 / in front of Buildings 7 & 8 (reaches NW side parking)
  addCampusRoad(-20.0, -14.8, 75.2, 2.8, 'x');
  // West connector linking North Road (z = -14.8) down to Spine Road (z = 0.5), clear of West wall restroom
  addCampusRoad(-52.8, -7.15, 2.6, 18.1, 'z');
  // Road between Building 1 & Building 2 connecting Spine Road (z = 0.5) to Back Road (z = -14.8) under overhead stairwell
  addCampusRoad(16.0, -7.15, 3.2, 18.1, 'z');

  // Gate 2 Entrance Road (x = +12.5, between Building 10 & Volleyball Dome)
  addCampusRoad(12.5, 19.3, 3.2, 37.6, 'z');

  // Bodhi Tree Roundabout curb moved beside ห้องประชุมกาญจนิกา (วงเวียนต้นโพธิ์ at [-32.0, 0, 7.0])
  const roundabout = new THREE.Group();
  roundabout.position.set(-32.0, 0, 7.0);
  const curb = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.0, 0.35, 16), mats.concreteLight);
  curb.position.y = 0.175;
  curb.receiveShadow = true;
  roundabout.add(curb);
  const grassIsland = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.4, 16), mats.grassPark);
  grassIsland.position.y = 0.2;
  roundabout.add(grassIsland);
  tagInteractive(roundabout, 'bodhi-roundabout');
  env.add(roundabout);

  // 4. Four Surrounding Roads
  // South: ถนนหลักเมือง (z = 44.0, wide divided avenue leaving 2.7m front sidewalk for school sign)
  const lakMueang = new THREE.Mesh(new THREE.BoxGeometry(220, 0.12, 13.0), mats.asphalt);
  lakMueang.position.set(0, -0.09, 44.0);
  lakMueang.receiveShadow = true;
  env.add(lakMueang);

  const lakMedian = new THREE.Mesh(new THREE.BoxGeometry(180, 0.18, 1.2), mats.grassPark);
  lakMedian.position.set(0, -0.03, 44.0);
  env.add(lakMedian);

  // North: ถนนคูเมือง (z = -38.5)
  const khuMueang = new THREE.Mesh(new THREE.BoxGeometry(180, 0.12, 8.5), mats.asphalt);
  khuMueang.position.set(0, -0.09, -38.5);
  khuMueang.receiveShadow = true;
  env.add(khuMueang);

  // West: ถนนกลางเมือง (x = -63.5)
  const klangMueang = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.12, 160), mats.asphalt);
  klangMueang.position.set(-63.5, -0.09, 8);
  klangMueang.receiveShadow = true;
  env.add(klangMueang);

  // East: ถนนแสงชูโต (x = +66.5, wide Route 323 highway)
  const saengChuto = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.12, 200), mats.asphalt);
  saengChuto.position.set(66.5, -0.09, 6);
  saengChuto.receiveShadow = true;
  env.add(saengChuto);

  const saengMedian = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.18, 180), mats.grassPark);
  saengMedian.position.set(66.5, -0.03, 6);
  env.add(saengMedian);

  // Roundabout road widening & central island for ศาลหลักเมืองกาญจนบุรี at [-55.4, 0, 44.0] (middle of Lak Mueang Rd across from Building 6 restroom)
  const cityPillarAsphalt = new THREE.Mesh(
    new THREE.CylinderGeometry(8.4, 8.4, 0.12, 28),
    mats.asphalt,
  );
  cityPillarAsphalt.position.set(-55.4, -0.09, 44.0);
  cityPillarAsphalt.receiveShadow = true;
  env.add(cityPillarAsphalt);

  const cityPillarCurb = new THREE.Mesh(
    new THREE.CylinderGeometry(4.65, 4.85, 0.28, 24),
    mats.concreteLight,
  );
  cityPillarCurb.position.set(-55.4, 0.14, 44.0);
  cityPillarCurb.receiveShadow = true;
  env.add(cityPillarCurb);

  const cityPillarGrass = new THREE.Mesh(
    new THREE.CylinderGeometry(4.35, 4.35, 0.3, 24),
    mats.grassPark,
  );
  cityPillarGrass.position.set(-55.4, 0.16, 44.0);
  cityPillarGrass.receiveShadow = true;
  env.add(cityPillarGrass);

  // Lane dash markings (South & East roads)
  const dashMat = mats.wallSoftWhite;
  for (let x = -72; x <= 72; x += 6) {
    if (Math.abs(x - (-55.4)) < 7.0) continue;
    for (const dz of [-3.1, 3.1]) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.03, 0.22), dashMat);
      dash.position.set(x, 0.0, 44.0 + dz);
      env.add(dash);
    }
  }
  for (let z = -56; z <= 64; z += 6) {
    for (const dx of [-3.4, 3.4]) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 2.6), dashMat);
      dash.position.set(66.5 + dx, 0.0, z);
      env.add(dash);
    }
  }

  // 5. Pedestrian Overpass Bridge on Saeng Chuto Rd (สะพานลอยหน้าโรงเรียน) near NE corner
  const skywalk = new THREE.Group();
  skywalk.position.set(66.5, 0, -18);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.45, 2.2), mats.concreteLight);
  deck.position.y = 5.2;
  deck.castShadow = true;
  skywalk.add(deck);
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.25, 2.5), mats.roofGreyBlue);
  canopy.position.y = 7.4;
  canopy.castShadow = true;
  skywalk.add(canopy);
  for (const sx of [-7.8, 7.8]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.2, 1.8), mats.concreteLight);
    leg.position.set(sx, 2.6, 0);
    leg.castShadow = true;
    skywalk.add(leg);
  }
  const skySign = new THREE.Mesh(new THREE.BoxGeometry(8.5, 1.1, 0.16), mats.skywalkSignMat);
  skySign.position.set(0, 6.1, 1.2);
  skywalk.add(skySign);
  env.add(skywalk);

  // 6. Full 4-Sided Perimeter Wall around School (กำแพงรอบโรงเรียน) & Gate Openings
  const addWallSegment = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
  ) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.4) return;
    const angle = Math.atan2(dx, dz);

    const segGroup = new THREE.Group();
    segGroup.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
    segGroup.rotation.y = angle;

    // Lower solid masonry wall
    const lower = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 1.15, len),
      mats.perimeterWall,
    );
    lower.position.y = 0.575;
    lower.castShadow = true;
    lower.receiveShadow = true;
    segGroup.add(lower);

    // Top coping trim
    const coping = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.12, len),
      mats.concreteLight,
    );
    coping.position.y = 1.18;
    segGroup.add(coping);

    // Upper wrought-iron railing bar
    const topRail = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.1, len),
      mats.fenceIron,
    );
    topRail.position.y = 1.85;
    segGroup.add(topRail);

    const midRail = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.08, len),
      mats.fenceIron,
    );
    midRail.position.y = 1.5;
    segGroup.add(midRail);

    // Fence pillars spaced evenly
    const pillarCount = Math.max(2, Math.round(len / 7.5) + 1);
    for (let i = 0; i < pillarCount; i++) {
      const pz = -len / 2 + (i * len) / (pillarCount - 1);
      const col = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 2.05, 0.56),
        mats.perimeterWall,
      );
      col.position.set(0, 1.025, pz);
      col.castShadow = true;
      segGroup.add(col);

      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.16, 0.68),
        mats.brickPedestal,
      );
      cap.position.set(0, 2.1, pz);
      segGroup.add(cap);
    }

    env.add(segGroup);
  };

  // South Wall (z = 34.8) with Gate Opening ONLY at Gate 2 (+12.5)
  // Gate 3 (between SESA & Plaza), Gate 4 (between B6 & SESA), and Gate 1 (basketball corner) are closed with perimeter wall
  addWallSegment(-58.5, 34.8, 10.2, 34.8);
  addWallSegment(14.8, 34.8, 58.5, 34.8);

  // West Wall (x = -58.5) with Gate 5-6 Opening at z = 0.5
  addWallSegment(-58.5, -33.5, -58.5, -2.0);
  addWallSegment(-58.5, 3.0, -58.5, 34.8);

  // North Wall (z = -33.5) continuous along Khu Mueang Rd
  addWallSegment(-58.5, -33.5, 58.5, -33.5);

  // East Wall (x = +58.5) with Gate 1 Opening at z = 0.5 (between Basketball Dome & Building 1)
  addWallSegment(58.5, -33.5, 58.5, -2.0);
  addWallSegment(58.5, 3.0, 58.5, 34.8);

  // 6B. ห้องประชาสัมพันธ์ (ด้านขวาข้างประตู 2) และ ป้ายโรงเรียนกาญจนานุเคราะห์ (ตั้งด้านหลังห้องประชาสัมพันธ์)
  const prAndSignGroup = new THREE.Group();

  // ห้องประชาสัมพันธ์ (Front-right reception pavilion at [20.5, 0, 32.2])
  const prRoom = new THREE.Group();
  prRoom.position.set(20.5, 0, 32.2);

  const prBase = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.32, 2.9), mats.concreteLight);
  prBase.position.y = 0.16;
  prBase.receiveShadow = true;
  prRoom.add(prBase);

  const prBody = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.85, 2.3), mats.wallSoftWhite);
  prBody.position.y = 1.24;
  prBody.castShadow = true;
  prRoom.add(prBody);

  const prWindow = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.15, 2.38), mats.windowGlass);
  prWindow.position.y = 1.32;
  prRoom.add(prWindow);

  const prTrim = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.28, 2.7), mats.wallTrimBlue);
  prTrim.position.y = 2.25;
  prTrim.castShadow = true;
  prRoom.add(prTrim);

  const prRoof = new THREE.Mesh(createHipRoofGeometry(5.8, 2.9, 0.75), mats.roofGreyBlue);
  prRoof.position.y = 2.38;
  prRoof.castShadow = true;
  prRoom.add(prRoof);
  prAndSignGroup.add(prRoom);

  // ป้ายโรงเรียนกาญจนานุเคราะห์ (Moved IN FRONT OF the South perimeter wall at [20.5, 0, 36.0])
  const schoolSign = new THREE.Group();
  schoolSign.position.set(20.5, 0, 36.0);

  const signPlinth = new THREE.Mesh(
    new THREE.BoxGeometry(10.2, 0.65, 1.3),
    mats.brickPedestal,
  );
  signPlinth.position.y = 0.325;
  signPlinth.castShadow = true;
  signPlinth.receiveShadow = true;
  schoolSign.add(signPlinth);

  const signCap = new THREE.Mesh(
    new THREE.BoxGeometry(10.6, 0.18, 1.5),
    mats.concreteLight,
  );
  signCap.position.y = 0.72;
  schoolSign.add(signCap);

  for (const sx of [-4.4, 4.4]) {
    const post = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 2.55, 0.6),
      mats.perimeterWall,
    );
    post.position.set(sx, 2.0, 0);
    post.castShadow = true;
    schoolSign.add(post);

    const postCap = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.2, 0.75),
      mats.goldAccent,
    );
    postCap.position.set(sx, 3.35, 0);
    schoolSign.add(postCap);
  }

  const signFrame = new THREE.Mesh(
    new THREE.BoxGeometry(8.4, 1.72, 0.32),
    mats.wallTrimBlue,
  );
  signFrame.position.y = 2.1;
  signFrame.castShadow = true;
  schoolSign.add(signFrame);

  const signFront = new THREE.Mesh(
    new THREE.BoxGeometry(8.0, 1.44, 0.36),
    mats.schoolSignBoardMat,
  );
  signFront.position.y = 2.1;
  schoolSign.add(signFront);

  const signCrest = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 0.24, 12),
    mats.goldAccent,
  );
  signCrest.rotation.x = Math.PI / 2;
  signCrest.position.set(0, 3.16, 0);
  schoolSign.add(signCrest);

  for (const lx of [-2.4, 2.4]) {
    const uplight = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.16, 0.28), mats.lampBulb);
    uplight.position.set(lx, 0.9, 0.52);
    schoolSign.add(uplight);
  }

  prAndSignGroup.add(schoolSign);
  tagInteractive(prAndSignGroup, 'pr-and-sign');
  env.add(prAndSignGroup);
  handles.interactiveTargets.push(prAndSignGroup);

  // 6C. ป้าย "สำนักงานเขตพื้นที่การศึกษามัธยมศึกษากาญจนบุรี" ด้านหน้ากำแพงตรงอาคาร สพม.กาญจนบุรี [-22.5, 0, 36.0]
  const sesaSign = new THREE.Group();
  sesaSign.position.set(-22.5, 0, 36.0);

  const sesaPlinth = new THREE.Mesh(
    new THREE.BoxGeometry(11.6, 0.65, 1.3),
    mats.brickPedestal,
  );
  sesaPlinth.position.y = 0.325;
  sesaPlinth.castShadow = true;
  sesaPlinth.receiveShadow = true;
  sesaSign.add(sesaPlinth);

  const sesaCap = new THREE.Mesh(
    new THREE.BoxGeometry(12.0, 0.18, 1.5),
    mats.concreteLight,
  );
  sesaCap.position.y = 0.72;
  sesaSign.add(sesaCap);

  for (const sx of [-5.2, 5.2]) {
    const post = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 2.55, 0.6),
      mats.perimeterWall,
    );
    post.position.set(sx, 2.0, 0);
    post.castShadow = true;
    sesaSign.add(post);

    const postCap = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.2, 0.75),
      mats.goldAccent,
    );
    postCap.position.set(sx, 3.35, 0);
    sesaSign.add(postCap);
  }

  const sesaFrame = new THREE.Mesh(
    new THREE.BoxGeometry(10.0, 1.72, 0.32),
    mats.wallTrimBlue,
  );
  sesaFrame.position.y = 2.1;
  sesaFrame.castShadow = true;
  sesaSign.add(sesaFrame);

  const sesaFront = new THREE.Mesh(
    new THREE.BoxGeometry(9.6, 1.44, 0.36),
    mats.sesaSignBoardMat,
  );
  sesaFront.position.y = 2.1;
  sesaSign.add(sesaFront);

  for (const lx of [-2.8, 2.8]) {
    const uplight = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.16, 0.28), mats.lampBulb);
    uplight.position.set(lx, 0.9, 0.52);
    sesaSign.add(uplight);
  }

  tagInteractive(sesaSign, 'office-area');
  env.add(sesaSign);
  handles.interactiveTargets.push(sesaSign);

  // 7. South Landmarks Park Pads (Across Lak Mueang Rd, z = +51..+74)
  const southPark = new THREE.Mesh(
    new THREE.BoxGeometry(108, 0.18, 24),
    new THREE.MeshStandardMaterial({ color: 0x62b85b, roughness: 0.88 }),
  );
  southPark.position.set(-8, -0.08, 62.5);
  southPark.receiveShadow = true;
  env.add(southPark);

  // Sidewalk plaza under Sala Khun Phaen directly across Lak Mueang Rd from Central Activity Plaza (x = -3.5)
  for (const lx of [-3.5]) {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(18, 0.14, 14), mats.concreteLight);
    pad.position.set(lx, 0.02, 58);
    pad.receiveShadow = true;
    env.add(pad);
  }

  // 8. Cute Low-Poly Vehicles moving gently along Lak Mueang & Saeng Chuto Roads
  const carColors = [0xf59e0b, 0x3b82f6, 0xef4444, 0x10b981, 0xf8fafc];
  const makeCar = (colorHex: number) => {
    const car = new THREE.Group();
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.75, 1.35),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.2 }),
    );
    chassis.position.y = 0.52;
    chassis.castShadow = true;
    car.add(chassis);

    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.62, 1.15),
      mats.wallSoftWhite,
    );
    cabin.position.set(-0.1, 1.15, 0);
    cabin.castShadow = true;
    car.add(cabin);

    for (const wx of [-0.75, 0.75]) {
      for (const wz of [-0.65, 0.65]) {
        const wheel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.28, 0.2, 8),
          mats.darkSteel,
        );
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(wx, 0.28, wz);
        car.add(wheel);
      }
    }
    return car;
  };

  const vehicleConfigs: Array<{
    axis: 'x' | 'z';
    dir: 1 | -1;
    fixed: number;
    start: number;
    min: number;
    max: number;
    speed: number;
    color: number;
  }> = [
    { axis: 'x', dir: 1, fixed: 46.8, start: -40, min: -75, max: 75, speed: 6.5, color: carColors[0] },
    { axis: 'x', dir: 1, fixed: 46.8, start: 18, min: -75, max: 75, speed: 6.5, color: carColors[2] },
    { axis: 'x', dir: -1, fixed: 41.2, start: 35, min: -75, max: 75, speed: 7.2, color: carColors[1] },
    { axis: 'z', dir: 1, fixed: 63.0, start: -30, min: -55, max: 68, speed: 8.5, color: carColors[3] },
    { axis: 'z', dir: -1, fixed: 70.0, start: 25, min: -55, max: 68, speed: 9.0, color: carColors[4] },
  ];

  vehicleConfigs.forEach((vc) => {
    const car = makeCar(vc.color);
    if (vc.axis === 'x') {
      car.position.set(vc.start, 0, vc.fixed);
      car.rotation.y = vc.dir === 1 ? 0 : Math.PI;
    } else {
      car.position.set(vc.fixed, 0, vc.start);
      car.rotation.y = vc.dir === 1 ? -Math.PI / 2 : Math.PI / 2;
    }
    env.add(car);
    handles.vehicles.push({
      mesh: car,
      axis: vc.axis,
      dir: vc.dir,
      min: vc.min,
      max: vc.max,
      speed: vc.speed,
    });
  });

  return env;
}

export function buildInstancedTreesAndLamps(mats: CampusMaterialLibrary): THREE.Group {
  const group = new THREE.Group();

  // Tree placement positions (Lak Mueang Rd row, campus courtyards, Bodhi roundabout, South parks)
  const treePositions: Array<{ x: number; z: number; scale: number; tint: number }> = [];

  // 1. Iconic row of trees along South Fence (ถนนหลักเมือง) avoiding gate 2 road, motorcycle shed, ancient wall, PR room & spirit house
  for (let x = -54; x <= 52; x += 6.2) {
    if (
      (x > -52.5 && x < -35.8) ||
      Math.abs(x - 0.9) < 2.0 ||
      Math.abs(x - 12.5) < 3.4 ||
      (x > 15.2 && x < 30.2) ||
      x > 49.5
    ) {
      continue;
    }
    treePositions.push({ x, z: 33.4, scale: 1.05, tint: 0x38a169 });
  }

  // 2. Bodhi roundabout centerpiece tree moved beside ห้องประชุมกาญจนิกา (ใหญ่และร่มรื่น)
  treePositions.push({ x: -32.0, z: 7.0, scale: 1.85, tint: 0x2f855a });

  // 3. Courtyard & West cluster trees (removed tree between B2 & B8, and cleared NW side parking, restrooms & extended canteen)
  const campusTrees = [
    [-14.6, -11.4], [50.6, -14.6],
    [-26.5, 11.2], [-9.2, 16.5], [-32.5, 25],
    [-55, 4.5], [10.4, 7.5], [33, 33.4], [43.5, 33.4],
    // Across Lak Mueang Rd around Sala Khun Phaen & park
    [-50, 54], [-47, 63], [-27, 54], [-16, 54], [-16, 64], [8, 54], [8, 64], [34, 54], [36, 63],
    // Along Klang Mueang Rd & Khu Mueang Rd
    [-57.5, 12], [-22.2, -31.2], [-16, -32.2], [18, -32.2], [48, -32.2],
  ];

  campusTrees.forEach(([x, z], idx) => {
    const jitterScale = 0.88 + ((idx * 37) % 28) / 100; // ±15% variation
    const tints = [0x38a169, 0x48bb78, 0x2f855a, 0x68d391];
    treePositions.push({
      x,
      z,
      scale: jitterScale,
      tint: tints[idx % tints.length],
    });
  });

  const count = treePositions.length;
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.36, 2.2, 6);
  trunkGeo.translate(0, 1.1, 0);

  const crownLowGeo = new THREE.DodecahedronGeometry(1.45, 0);
  crownLowGeo.translate(0, 2.9, 0);

  const crownTopGeo = new THREE.DodecahedronGeometry(1.05, 0);
  crownTopGeo.translate(0.15, 4.1, -0.1);

  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.82,
    metalness: 0.0,
    flatShading: true,
  });

  const trunkInst = new THREE.InstancedMesh(trunkGeo, mats.woodTrunk, count);
  const crownLowInst = new THREE.InstancedMesh(crownLowGeo, foliageMat, count);
  const crownTopInst = new THREE.InstancedMesh(crownTopGeo, foliageMat, count);

  trunkInst.castShadow = true;
  crownLowInst.castShadow = true;
  crownLowInst.receiveShadow = true;
  crownTopInst.castShadow = true;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  treePositions.forEach((tp, i) => {
    dummy.position.set(tp.x, 0, tp.z);
    dummy.rotation.y = (i * 1.13) % (Math.PI * 2);
    dummy.scale.setScalar(tp.scale);
    dummy.updateMatrix();

    trunkInst.setMatrixAt(i, dummy.matrix);
    crownLowInst.setMatrixAt(i, dummy.matrix);
    crownTopInst.setMatrixAt(i, dummy.matrix);

    color.setHex(tp.tint);
    crownLowInst.setColorAt(i, color);
    color.offsetHSL(0.01, 0.03, 0.05);
    crownTopInst.setColorAt(i, color);
  });

  trunkInst.instanceMatrix.needsUpdate = true;
  crownLowInst.instanceMatrix.needsUpdate = true;
  crownTopInst.instanceMatrix.needsUpdate = true;
  if (crownLowInst.instanceColor) crownLowInst.instanceColor.needsUpdate = true;
  if (crownTopInst.instanceColor) crownTopInst.instanceColor.needsUpdate = true;

  trunkInst.computeBoundingSphere();
  crownLowInst.computeBoundingSphere();
  crownTopInst.computeBoundingSphere();

  group.add(trunkInst, crownLowInst, crownTopInst);

  // Street & Campus Lamps (InstancedMesh) — Entrance lamps placed on the SIDES of gates, never in driveways
  const lampCoords: Array<[number, number]> = [];
  const lakSchoolSideLampX = [
    -52, -41, -30.5, -14.5, -5, 9.8, 14.8, 26.8, 36, 46, 56,
  ];
  lakSchoolSideLampX.forEach((x) => {
    lampCoords.push([x, 36.8]); // Along Lak Mueang Rd sidewalk beside gates & school sign
  });
  for (let x = -52; x <= 52; x += 13) {
    lampCoords.push([x, 51.0]); // Across Lak Mueang Rd
  }
  for (let z = -30; z <= 30; z += 15) {
    if (Math.abs(z - 0.5) > 2.5) {
      lampCoords.push([59.2, z]); // Along Saeng Chuto Rd (keep Gate 1 clear)
      lampCoords.push([-59.2, z]); // Along Klang Mueang Rd (keep Gate 5-6 clear)
    }
  }
  lampCoords.push([-59.2, -2.5], [-59.2, 3.5]); // Flanking Gate 5-6 on Klang Mueang Rd
  lampCoords.push([59.2, -2.5], [59.2, 3.5]); // Flanking Gate 1 on Saeng Chuto Rd
  // Campus central plaza & walkway lamps (clear of Building 10 side gardens)
  lampCoords.push([-9.4, 12], [-9.4, 18], [-9.4, 24], [0.2, 28.5], [10.75, 9.4], [10.75, 25.8], [-25, 2.6], [25, 2.6]);

  const lCount = lampCoords.length;
  const poleGeo = new THREE.CylinderGeometry(0.1, 0.14, 4.6, 6);
  poleGeo.translate(0, 2.3, 0);
  const bulbGeo = new THREE.SphereGeometry(0.34, 8, 8);
  bulbGeo.translate(0, 4.75, 0);

  const poleInst = new THREE.InstancedMesh(poleGeo, mats.darkSteel, lCount);
  const bulbInst = new THREE.InstancedMesh(bulbGeo, mats.lampBulb, lCount);

  lampCoords.forEach(([lx, lz], i) => {
    dummy.position.set(lx, 0, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(i, dummy.matrix);
    bulbInst.setMatrixAt(i, dummy.matrix);
  });

  poleInst.instanceMatrix.needsUpdate = true;
  bulbInst.instanceMatrix.needsUpdate = true;
  poleInst.computeBoundingSphere();
  bulbInst.computeBoundingSphere();

  group.add(poleInst, bulbInst);

  return group;
}

export function buildEntireSchoolCampus(
  scene: THREE.Scene,
  mats: CampusMaterialLibrary,
): AnimatedCampusHandles {
  const handles: AnimatedCampusHandles = {
    flags: [],
    vehicles: [],
    nightLights: [],
    interactiveTargets: [],
  };

  // 1. Roads, perimeter fence, gates, overpass & vehicles
  scene.add(buildRoadsAndEnvironment(mats, handles));

  // 2. Central Spine Academic Buildings (Grey-Blue Roofs)
  const b3 = buildAcademicBuilding(
    {
      locationId: 'building-3',
      position: [-38.5, 0, -7.2],
      width: 22.0,
      depth: 6.8,
      floors: 3,
      roofMat: mats.roofGreyBlue,
      trimMat: mats.wallTrimBlue,
    },
    mats,
  );
  const b2 = buildAcademicBuilding(
    {
      locationId: 'building-2',
      position: [0.0, 0, -7.2],
      width: 27.0,
      depth: 6.8,
      floors: 4,
      roofMat: mats.roofGreyBlue,
      trimMat: mats.wallTrimBlue,
    },
    mats,
  );
  const b3Garden = buildGardenPatch('building-3', [-38.5, 0, -2.5], 19.0, 2.2, mats, false);
  const b2Garden = buildGardenPatch('building-2', [0.0, 0, -2.5], 23.0, 2.2, mats, false);
  const ruenChanPha = buildRuenChanPha('ruen-chan-pha', [-24.2, 0, -3.2], mats);
  const waterfallPond = buildWaterfallPond('waterfall-pond', [-18.8, 0, -5.4], mats);
  const restroomB3 = buildRestroomBuilding('restroom-b3', [-56.4, 0, -7.2], 3.2, 6.4, mats);

  const b1 = buildAcademicBuilding(
    {
      locationId: 'building-1',
      position: [33.5, 0, -7.2],
      width: 30,
      depth: 6.8,
      floors: 4,
      roofMat: mats.roofGreyBlue,
      trimMat: mats.wallTrimBlue,
      hasSolarPanels: true,
      hasSchoolBanner: true,
    },
    mats,
  );

  // 2B. บันไดเชื่อมอาคาร 1 และอาคาร 2 เชื่อมเฉพาะชั้นที่ 3 (Floor-3-only connecting skybridge over the back-connecting road)
  const stairwell12 = new THREE.Group();
  stairwell12.position.set(16.0, 0, -7.2);

  // Columns placed cleanly outside the 3.2m road (x = ±2.15), supporting Floor 3 bridge (y = 0..7.65)
  for (const sx of [-2.15, 2.15]) {
    for (const sz of [-2.85, 2.85]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, 7.65, 0.42), mats.wallTrimBlue);
      col.position.set(sx, 3.825, sz);
      col.castShadow = true;
      stairwell12.add(col);
    }
  }

  // Floor 3 bridge deck (Floor 3 = y = 5.25) spanning Building 2 (x = 13.5) to Building 1 (x = 18.5)
  const bridge3Deck = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.34, 6.2), mats.wallSoftWhite);
  bridge3Deck.position.y = 5.25;
  bridge3Deck.castShadow = true;
  bridge3Deck.receiveShadow = true;
  stairwell12.add(bridge3Deck);

  // Exterior blue floor trim band matching Floor 3 ledge of Buildings 1 & 2
  const bridge3Trim = new THREE.Mesh(new THREE.BoxGeometry(5.36, 0.28, 6.32), mats.wallTrimBlue);
  bridge3Trim.position.y = 5.47;
  stairwell12.add(bridge3Trim);

  // Floor 3 translucent glass enclosure & front/back parapet walls (y = 5.42..7.62)
  const swGlass = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.15, 5.6), mats.windowGlass);
  swGlass.position.y = 6.52;
  stairwell12.add(swGlass);

  for (const sz of [-2.9, 2.9]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.85, 0.18), mats.wallCream);
    rail.position.set(0, 5.88, sz);
    stairwell12.add(rail);
  }

  // Interior stepped stair detail at Floor 3 bridge landing
  for (let s = 0; s < 5; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 1.8), mats.concreteLight);
    step.position.set(-1.6 + s * 0.8, 5.48 + (s % 2) * 0.08, 0);
    stairwell12.add(step);
  }

  // Warm ceiling night light inside Floor 3 bridge
  const swLamp = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 0.24), mats.lampBulb);
  swLamp.position.y = 7.48;
  stairwell12.add(swLamp);

  // Gable roof capping only the Floor 3 connecting bridge (leaving Floor 4 completely separate above)
  const swRoof = new THREE.Mesh(
    createGableRoofGeometry(5.8, 6.8, 1.8),
    mats.roofGreyBlue,
  );
  swRoof.position.y = 7.65;
  swRoof.castShadow = true;
  stairwell12.add(swRoof);
  tagInteractive(stairwell12, 'building-2');

  // 3. North Row Buildings (Khu Mueang Rd)
  const b7 = buildAcademicBuilding(
    {
      locationId: 'building-7',
      position: [-37, 0, -24],
      width: 32,
      depth: 9.8,
      floors: 4,
      roofMat: mats.roofBrickOrange,
      trimMat: mats.wallTrimBlue,
    },
    mats,
  );

  // 3B. สวนหย่อมหน้าอาคาร 7, หน้าอาคาร 8, และข้างอาคาร 7 ระหว่างอาคาร 8 + โรงจอดรถด้านหลังอาคาร 7, 3, 2
  const b7Garden = buildGardenPatch('building-7', [-37, 0, -17.65], 22.0, 2.3, mats, false);
  const b8Garden = buildGardenPatch('building-8', [5.5, 0, -17.65], 18.0, 2.3, mats, false);
  const gardenBetween78 = buildGardenPatch('garden-7-8', [-13.85, 0, -24.0], 11.0, 9.2, mats, true);

  const parkingB7 = buildCarParkingShed('parking-north', [-37, 0, -31.2], 24.0, 3.2, mats, 0.86);
  const parkingB7Left = buildCarParkingShed('parking-north', [-55.7, 0, -24.9], 15.4, 3.8, mats, 0.82);
  parkingB7Left.rotation.y = Math.PI / 2;
  const parkingB3 = buildCarParkingShed('parking-north', [-38.5, 0, -12.0], 19.0, 2.3, mats, 0.76);
  const parkingB2 = buildCarParkingShed('parking-north', [0.0, 0, -12.0], 20.0, 2.3, mats, 0.76);

  const b8 = buildBuilding8CanteenAndAuditorium('building-8', [5.5, 0, -24.4], 22, 10.6, mats);
  const b9 = buildAcademicBuilding(
    {
      locationId: 'building-9',
      position: [35.5, 0, -24],
      width: 32,
      depth: 10.2,
      floors: 4,
      roofMat: mats.roofGreyBlue,
      trimMat: mats.wallTrimSlate,
    },
    mats,
  );

  // 3C. บันไดเชื่อมอาคาร 1 และอาคาร 9 ด้านซ้าย ตรงชั้นที่ 2 (2nd-floor connecting skybridge & stairs at [21.5, 0, -14.75])
  const stairwell19 = new THREE.Group();
  stairwell19.position.set(21.5, 0, -14.75);

  // Structural piers supporting the 2nd-floor bridge (leaving open ground-floor walkway beneath)
  for (const sx of [-1.55, 1.55]) {
    for (const sz of [-3.9, 0, 3.9]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.2, 0.4), mats.wallTrimBlue);
      col.position.set(sx, 2.6, sz);
      col.castShadow = true;
      stairwell19.add(col);
    }
  }

  // 2nd-floor connecting bridge deck (Floor 2 = y = 2.85) spanning Building 1 (-10.6) to Building 9 (-18.9)
  const bridge2Deck = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.34, 8.8), mats.wallSoftWhite);
  bridge2Deck.position.y = 2.85;
  bridge2Deck.castShadow = true;
  bridge2Deck.receiveShadow = true;
  stairwell19.add(bridge2Deck);

  // Side balustrade walls & translucent glass enclosure at Floor 2
  const bridge2Glass = new THREE.Mesh(new THREE.BoxGeometry(3.0, 2.15, 8.4), mats.windowGlass);
  bridge2Glass.position.y = 4.05;
  stairwell19.add(bridge2Glass);

  for (const sx of [-1.62, 1.62]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.85, 8.6), mats.wallCream);
    rail.position.set(sx, 3.45, 0);
    stairwell19.add(rail);
  }

  // Exterior staircase ascending from ground floor up to Floor 2 landing
  const stairPad = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.2, 1.2), mats.concreteLight);
  stairPad.position.set(2.3, 0.1, 2.2);
  stairwell19.add(stairPad);
  const stairSteps = 8;
  for (let s = 0; s < stairSteps; s++) {
    const t = (s + 0.5) / stairSteps;
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.28, 0.58), mats.concreteLight);
    step.position.set(2.3, 0.18 + t * 2.65, 2.0 - t * 3.2);
    step.castShadow = true;
    stairwell19.add(step);
  }

  // Gable roof capping only the Floor 2 connecting bridge
  const sw19Roof = new THREE.Mesh(createGableRoofGeometry(8.8, 4.2, 1.5), mats.roofGreyBlue);
  sw19Roof.rotation.y = Math.PI / 2;
  sw19Roof.position.y = 5.18;
  sw19Roof.castShadow = true;
  stairwell19.add(sw19Roof);
  tagInteractive(stairwell19, 'building-1');

  // 3D. โดมพักผ่อนและโต๊ะหิน ระหว่างอาคาร 1 กับอาคาร 9 ([36.0, 0, -14.75])
  const domeB1B9 = buildRestDomeWithTables('dome-b1-b9', [36.0, 0, -14.75], mats);

  // 3D-2. ศาลา 3 เรือน ติดกับด้านหน้าอาคาร 1 (3 connected open-air Thai pavilions attached flush to Building 1's front wall)
  const pavilionsB1 = buildBuilding1ThreePavilions('pavilions-b1', [34.0, 0, -2.62], mats);

  // 3D-3. ร้าน KN COFFEE หน้าอาคาร 1 ข้างซ้าย ([23.4, 0, -2.55])
  const knCoffee = buildKnCoffeeShop('kn-coffee', [23.4, 0, -2.55], mats);

  // 3E. อาคารห้องพยาบาล 1 ชั้น ข้างขวาอาคาร 1 ([53.8, 0, -6.0])
  const nursingRoom = buildAcademicBuilding(
    {
      locationId: 'nursing-room',
      position: [53.8, 0, -6.0],
      width: 5.8,
      depth: 6.4,
      floors: 1,
      roofMat: mats.roofBrickOrange,
      trimMat: mats.wallTrimBlue,
    },
    mats,
  );
  // Subtle red cross emblem on the Nursing Room front facade (+Z)
  const crossMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 });
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.28, 0.14), crossMat);
  crossH.position.set(0, 2.55, 3.28);
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.95, 0.14), crossMat);
  crossV.position.set(0, 2.55, 3.28);
  nursingRoom.add(crossH, crossV);
  tagInteractive(nursingRoom, 'nursing-room');

  // 3F. ที่ตั้งพระพุทธรูป ตรงข้ามห้องพยาบาล ([53.8, 0, 4.8])
  const buddhaShrine = buildBuddhaShrine('buddha-shrine', [53.8, 0, 4.8], mats);

  // 3G. ห้องเรียนสนุกเกอร์ ด้านขวาอาคาร 9 ติดกำแพง ([55.2, 0, -24.2]) และหลังคาเชื่อมห้องพยาบาล
  const snookerClub = buildSnookerClub('snooker-club', [55.2, 0, -24.2], mats);
  const walkwayNursingSnooker = buildCoveredWalkway('nursing-room', [54.5, 0, -14.65], 2.8, 11.2, mats);

  // 4. West Zone Buildings
  const b6 = buildAcademicBuilding(
    {
      locationId: 'building-6',
      position: [-43.0, 0, 25.4],
      width: 18.0,
      depth: 6.4,
      floors: 3,
      roofMat: mats.roofGreyBlue,
      trimMat: mats.wallTrimBlue,
    },
    mats,
  );

  const officeArea = buildAcademicBuilding(
    {
      locationId: 'office-area',
      position: [-22.5, 0, 23],
      width: 15.2,
      depth: 10.4,
      floors: 3,
      roofMat: mats.roofGreyBlue,
      trimMat: mats.wallTrimSlate,
    },
    mats,
  );

  // West cluster (ห้องประชุมกาญจนิกา 1 ชั้น, เมืองสิงห์ 1 ชั้น, โรงอาหาร 3)
  const westCluster = new THREE.Group();
  const hall1 = buildAcademicBuilding(
    {
      locationId: 'west-halls',
      position: [-46, 0, 6],
      width: 15,
      depth: 6.5,
      floors: 1,
      roofMat: mats.roofBrickOrange,
      trimMat: mats.wallTrimSlate,
    },
    mats,
  );
  const hall2 = buildAcademicBuilding(
    {
      locationId: 'west-halls',
      position: [-50.5, 0, 12.2],
      width: 7,
      depth: 7.6,
      floors: 1,
      roofMat: mats.roofBrickOrange,
      trimMat: mats.wallTrimSlate,
    },
    mats,
  );
  const hall3 = buildAcademicBuilding(
    {
      locationId: 'west-halls',
      position: [-40, 0, 13.0],
      width: 8.5,
      depth: 5.8,
      floors: 2,
      roofMat: mats.roofGreyBlue,
      trimMat: mats.wallTrimBlue,
    },
    mats,
  );
  westCluster.add(hall1, hall2, hall3);
  tagInteractive(westCluster, 'west-halls');

  // 4A-2. โดมกิจกรรมระหว่างหน้าอาคาร 6 กับห้องประชุมกาญจนิกา ([-43.5, 0, 19.1])
  const domeB6Kanchanika = buildCourtyardDome('dome-b6-kanchanika', [-43.5, 0, 19.1], 16.2, 5.0, 5.0, mats);

  // 4A-3. โรงอาหารอาคาร 6 ยาวตั้งแต่กาญจนิกา (-56.1, z: 9.2..23.6) และห้องน้ำข้างอาคาร 6 ติดกับโรงจอดรถ (-55.4, 29.0)
  const canteenB6 = buildCanteenBuilding('canteen-b6', [-56.1, 0, 16.4], 3.6, 14.4, mats);
  const restroomB6 = buildRestroomBuilding('restroom-b6', [-55.4, 0, 29.0], 4.2, 6.0, mats);

  // 4B. อาคารคหกรรม 2 ชั้น (แทนตำแหน่งวงเวียนต้นโพธิ์เดิม [-19.0, 0, 7.2])
  const homeEconBldg = buildAcademicBuilding(
    {
      locationId: 'home-economics',
      position: [-19.0, 0, 7.2],
      width: 10.8,
      depth: 5.2,
      floors: 2,
      roofMat: mats.roofBrickOrange,
      trimMat: mats.wallTrimBlue,
    },
    mats,
  );

  // Bodhi Roundabout adjacent craft building & Sala Yososo
  const craftZone = new THREE.Group();
  const craftBldg = buildAcademicBuilding(
    {
      locationId: 'bodhi-roundabout',
      position: [-22.5, 0, 14.5],
      width: 10.5,
      depth: 4.8,
      floors: 2,
      roofMat: mats.roofGreyBlue,
      trimMat: mats.wallTrimBlue,
    },
    mats,
  );
  const salaYss = buildThaiPavilion(
    {
      locationId: 'bodhi-roundabout',
      position: [-15.8, 0, 14.5],
      scale: 0.68,
      roofMat: mats.roofBrickOrange,
      tiers: 2,
    },
    mats,
  );
  craftZone.add(craftBldg, salaYss);
  tagInteractive(craftZone, 'bodhi-roundabout');

  // 5. Central Plaza Pavilions (ศาลาใหญ่และศาลาเล็กเรียงเต็มพื้นที่ลานกิจกรรม)
  const centralZone = new THREE.Group();
  const centralPavilionLayout: Array<{
    pos: [number, number, number];
    scale: number;
    tiers: number;
    roof: THREE.Material;
  }> = [
    // Terrace row in front of Building 2: 1 grand central pavilion + 2 flanking pavilions
    { pos: [-7.4, 0, 4.8], scale: 0.72, tiers: 1, roof: mats.roofTanThatch },
    { pos: [-3.0, 0, 4.8], scale: 1.12, tiers: 2, roof: mats.roofTanThatch },
    { pos: [1.4, 0, 4.8], scale: 0.72, tiers: 1, roof: mats.roofTanThatch },
    // Activity plaza large & small pavilions filling the central courtyard
    { pos: [-7.2, 0, 11.4], scale: 0.64, tiers: 1, roof: mats.roofBrickOrange },
    { pos: [-2.8, 0, 12.2], scale: 0.92, tiers: 2, roof: mats.roofTanThatch },
    { pos: [-7.2, 0, 17.8], scale: 0.64, tiers: 1, roof: mats.roofBrickOrange },
    { pos: [-2.8, 0, 19.6], scale: 0.76, tiers: 1, roof: mats.roofTanThatch },
    { pos: [-5.2, 0, 25.4], scale: 0.74, tiers: 2, roof: mats.roofBrickOrange },
  ];

  centralPavilionLayout.forEach((cfg) => {
    const pavilion = buildThaiPavilion(
      {
        locationId: 'central-plaza',
        position: cfg.pos,
        scale: cfg.scale,
        roofMat: cfg.roof,
        pillarMat: mats.woodTrunk,
        tiers: cfg.tiers,
      },
      mats,
    );
    centralZone.add(pavilion);
  });
  tagInteractive(centralZone, 'central-plaza');

  // 5B. อาคาร 10 (4 ชั้น สีเทา เป็นแนวยาว หันหน้าเข้าโดมวอลเลย์บอลทางทิศตะวันออก) + สวนหย่อมข้างหน้าอาคาร 10 (ด้านข้างไม่มี)
  const b10 = buildAcademicBuilding(
    {
      locationId: 'building-10',
      position: [6.2, 0, 17.5],
      width: 16.5,
      depth: 5.2,
      floors: 4,
      roofMat: mats.roofGreyBlue,
      trimMat: mats.wallTrimSlate,
      wallMat: mats.wallGrey,
      rotationY: Math.PI / 2,
    },
    mats,
  );

  const b10GardenFront = buildGardenPatch('building-10', [6.1, 0, 29.6], 7.4, 5.2, mats, true);

  // 5C. กำแพงเมืองเก่า ยาวตั้งแต่กำแพงด้านหน้า (z = 34.8) ต่อเนื่องไปด้านหลังอาคาร 10 (z = 15.8..34.8)
  const ancientWall = new THREE.Group();
  ancientWall.position.set(0.9, 0, 25.3);

  const awBase = new THREE.Mesh(
    new THREE.BoxGeometry(1.05, 0.35, 19.2),
    mats.concreteLight,
  );
  awBase.position.y = 0.175;
  awBase.receiveShadow = true;
  ancientWall.add(awBase);

  const awBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 2.0, 19.0),
    mats.brickPedestal,
  );
  awBody.position.y = 1.35;
  awBody.castShadow = true;
  awBody.receiveShadow = true;
  ancientWall.add(awBody);

  // Historic crenellations / battlements (ใบเสมากำแพงเมืองเก่า) along the top from front wall
  const merlonCount = 15;
  for (let i = 0; i < merlonCount; i++) {
    const mz = -8.9 + (i * 17.8) / (merlonCount - 1);
    const merlon = new THREE.Mesh(
      new THREE.BoxGeometry(0.78, 0.55, 0.72),
      mats.brickPedestal,
    );
    merlon.position.set(0, 2.6, mz);
    merlon.castShadow = true;
    ancientWall.add(merlon);

    const merlonCap = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.14, 0.8),
      mats.wallHeritage,
    );
    merlonCap.position.set(0, 2.94, mz);
    ancientWall.add(merlonCap);
  }
  tagInteractive(ancientWall, 'building-10');

  // 6. East Sports Complex
  const volleyballDome = buildSportsDome(
    {
      locationId: 'volleyball-dome',
      position: [19.5, 0, 16],
      width: 8.2,
      depth: 18,
      height: 7.4,
      sport: 'volleyball',
    },
    mats,
  );

  const basketballDome = buildSportsDome(
    {
      locationId: 'basketball-dome',
      position: [51, 0, 17.5],
      width: 10.2,
      depth: 19.0,
      height: 8.4,
      sport: 'basketball',
    },
    mats,
  );

  const footballZone = buildFootballFieldAndFlagpole(mats, handles);

  // 6B. ศาลพระภูมิ (มุมโดมบาสเกตบอล [55.6, 0, 31.2]) และ โรงจอดรถมอเตอร์ไซค์นักเรียน (หน้าอาคาร 6 [-44, 0, 31.2])
  const spiritHouse = buildSpiritHouse('spirit-house', [55.6, 0, 31.2], mats);
  const motorcycleParking = buildMotorcycleParking('motorcycle-parking', [-44, 0, 31.2], mats);

  // 7. Landmarks: ศาลหลักเมือง (กลางถนนหลักเมือง แนวห้องน้ำอาคาร 6) & ศาลาขุนแผน (ฝั่งตรงข้ามถนนหลักเมือง)
  const cityPillar = buildThaiPavilion(
    {
      locationId: 'city-pillar',
      position: [-55.4, 0.2, 44.0],
      scale: 0.92,
      roofMat: mats.roofThaiGold,
      pillarMat: mats.wallSoftWhite,
      tiers: 3,
      cruciform: true,
    },
    mats,
  );

  const salaKhunPhaen = buildThaiPavilion(
    {
      locationId: 'sala-khun-phaen',
      position: [-3.5, 0, 58],
      scale: 1.35,
      roofMat: mats.roofThaiRed,
      pillarMat: mats.brickPedestal,
      tiers: 2,
    },
    mats,
  );

  const interactiveGroups = [
    b1,
    b2,
    b2Garden,
    stairwell12,
    stairwell19,
    domeB1B9,
    pavilionsB1,
    knCoffee,
    nursingRoom,
    walkwayNursingSnooker,
    buddhaShrine,
    snookerClub,
    b3,
    b3Garden,
    restroomB3,
    ruenChanPha,
    waterfallPond,
    b6,
    domeB6Kanchanika,
    canteenB6,
    restroomB6,
    b7,
    b7Garden,
    b8Garden,
    gardenBetween78,
    parkingB7,
    parkingB7Left,
    parkingB3,
    parkingB2,
    b8,
    b9,
    b10,
    b10GardenFront,
    ancientWall,
    officeArea,
    westCluster,
    homeEconBldg,
    craftZone,
    centralZone,
    volleyballDome,
    basketballDome,
    footballZone,
    spiritHouse,
    motorcycleParking,
    cityPillar,
    salaKhunPhaen,
  ];

  interactiveGroups.forEach((g) => {
    scene.add(g);
    handles.interactiveTargets.push(g);
  });

  // 8. Instanced Low-Poly Trees & Street Lamps
  scene.add(buildInstancedTreesAndLamps(mats));

  // 9. Warm Night Illumination PointLights covering ALL buildings & Central Activity Plaza
  const nightPoolPositions: Array<[number, number, number]> = [
    [-3.8, 12, 16], // Central Activity Plaza & Building 10
    [0, 14, -4], // Building 2, Waterfall & Ruen Chan Pha
    [-36, 15, -15], // North-West Academic (B7, B3, Parking)
    [28, 15, -15], // North-East Academic (B8, B9, B1, Dome, Nursing, Snooker)
    [-42, 13, 18], // West Zone (Halls, Canteen B6, B6, SESA, Bodhi)
    [35, 16, 17], // East Sports Complex & Shrine
    [-55.4, 10, 44], // City Pillar Roundabout & Lak Mueang West
    [4, 10, 50], // Lak Mueang Rd Entrance, Signs & Sala Khun Phaen
  ];
  nightPoolPositions.forEach(([x, y, z]) => {
    const pLight = new THREE.PointLight(0xffd27a, 0, 76, 1.3);
    pLight.position.set(x, y, z);
    scene.add(pLight);
    handles.nightLights.push(pLight);
  });

  return handles;
}
