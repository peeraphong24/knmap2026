import * as THREE from 'three';

export interface CampusMaterialLibrary {
  wallCream: THREE.MeshStandardMaterial;
  wallSoftWhite: THREE.MeshStandardMaterial;
  wallGrey: THREE.MeshStandardMaterial;
  wallHeritage: THREE.MeshStandardMaterial;
  wallTrimBlue: THREE.MeshStandardMaterial;
  wallTrimSlate: THREE.MeshStandardMaterial;
  roofGreyBlue: THREE.MeshStandardMaterial;
  roofBrickOrange: THREE.MeshStandardMaterial;
  roofThaiGold: THREE.MeshStandardMaterial;
  roofThaiRed: THREE.MeshStandardMaterial;
  roofTanThatch: THREE.MeshStandardMaterial;
  windowGlass: THREE.MeshStandardMaterial;
  solarPanel: THREE.MeshStandardMaterial;
  metalPole: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  concreteLight: THREE.MeshStandardMaterial;
  concretePlaza: THREE.MeshStandardMaterial;
  asphalt: THREE.MeshStandardMaterial;
  campusRoad: THREE.MeshStandardMaterial;
  perimeterWall: THREE.MeshStandardMaterial;
  fenceIron: THREE.MeshStandardMaterial;
  turfField: THREE.MeshStandardMaterial;
  grassPark: THREE.MeshStandardMaterial;
  woodTrunk: THREE.MeshStandardMaterial;
  goldAccent: THREE.MeshStandardMaterial;
  lampBulb: THREE.MeshStandardMaterial;
  brickPedestal: THREE.MeshStandardMaterial;
  schoolBanner: THREE.MeshStandardMaterial;
  schoolSignBoardMat: THREE.MeshStandardMaterial;
  sesaSignBoardMat: THREE.MeshStandardMaterial;
  thaiFlagMat: THREE.MeshStandardMaterial;
  skywalkSignMat: THREE.MeshStandardMaterial;
  knCoffeeSignMat: THREE.MeshStandardMaterial;
  updateNightIntensity: (nightFactor: number) => void;
  dispose: () => void;
}

function createFootballTurfTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Striped lush artificial turf
  const stripes = 12;
  const stripeW = canvas.width / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2e9e5b' : '#268c4f';
    ctx.fillRect(i * stripeW, 0, stripeW + 1, canvas.height);
  }

  // Crisp white pitch lines
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 8;
  const pad = 56;
  const w = canvas.width - pad * 2;
  const h = canvas.height - pad * 2;
  ctx.strokeRect(pad, pad, w, h);

  // Halfway line (vertical in texture)
  ctx.beginPath();
  ctx.moveTo(canvas.width / 2, pad);
  ctx.lineTo(canvas.width / 2, canvas.height - pad);
  ctx.stroke();

  // Center circle
  ctx.beginPath();
  ctx.arc(canvas.width / 2, canvas.height / 2, 105, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(canvas.width / 2, canvas.height / 2, 10, 0, Math.PI * 2);
  ctx.fill();

  // Left & right penalty areas
  const boxW = 140;
  const boxH = 380;
  ctx.strokeRect(pad, (canvas.height - boxH) / 2, boxW, boxH);
  ctx.strokeRect(canvas.width - pad - boxW, (canvas.height - boxH) / 2, boxW, boxH);

  // Small goal boxes
  const smallW = 55;
  const smallH = 180;
  ctx.strokeRect(pad, (canvas.height - smallH) / 2, smallW, smallH);
  ctx.strokeRect(canvas.width - pad - smallW, (canvas.height - smallH) / 2, smallW, smallH);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createSolarTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f2547';
  ctx.fillRect(0, 0, 512, 512);

  // Solar cell grid
  ctx.strokeStyle = '#60a5fa';
  ctx.lineWidth = 4;
  for (let x = 0; x <= 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y <= 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Metallic frame border
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 498, 498);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createSchoolSignTexture(
  text: string,
  bgColor: string,
  textColor: string,
  maxAnisotropy: number,
  fontSize = 58,
  canvasWidth = 1024,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

  ctx.fillStyle = textColor;
  ctx.font = `bold ${fontSize}px "Kanit", "Sarabun", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createThaiFlagTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  // Standard Thai Tricolor (1:1:2:1:1 ratio)
  const h = canvas.height / 6;
  ctx.fillStyle = '#da291c'; // Red
  ctx.fillRect(0, 0, 256, h);
  ctx.fillStyle = '#ffffff'; // White
  ctx.fillRect(0, h, 256, h);
  ctx.fillStyle = '#1e3a8a'; // Navy Blue (double)
  ctx.fillRect(0, h * 2, 256, h * 2);
  ctx.fillStyle = '#ffffff'; // White
  ctx.fillRect(0, h * 4, 256, h);
  ctx.fillStyle = '#da291c'; // Red
  ctx.fillRect(0, h * 5, 256, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createPlazaTileTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e7e2d8';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = '#d3cbbd';
  ctx.lineWidth = 3;
  const step = 64;
  for (let i = 0; i <= 512; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 9);
  return tex;
}

export function createCampusMaterials(renderer: THREE.WebGLRenderer): CampusMaterialLibrary {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const turfTex = createFootballTurfTexture(maxAniso);
  const solarTex = createSolarTexture(maxAniso);
  const bannerTex = createSchoolSignTexture(
    'KANCHANANUKROH SCHOOL',
    '#1e3a5f',
    '#ffffff',
    maxAniso,
  );
  const skywalkSignTex = createSchoolSignTexture(
    'โรงเรียนกาญจนานุเคราะห์',
    '#1d4ed8',
    '#ffffff',
    maxAniso,
  );
  const schoolSignTex = createSchoolSignTexture(
    'โรงเรียนกาญจนานุเคราะห์',
    '#1e3a5f',
    '#fde68a',
    maxAniso,
  );
  const sesaSignTex = createSchoolSignTexture(
    'สำนักงานเขตพื้นที่การศึกษามัธยมศึกษากาญจนบุรี',
    '#1e3a5f',
    '#ffffff',
    maxAniso,
    42,
    1280,
  );
  const knCoffeeSignTex = createSchoolSignTexture(
    'KN COFFEE',
    '#3b2316',
    '#fef3c7',
    maxAniso,
    84,
    640,
  );
  const thaiFlagTex = createThaiFlagTexture(maxAniso);
  const plazaTex = createPlazaTileTexture(maxAniso);

  const textures = [
    turfTex,
    solarTex,
    bannerTex,
    skywalkSignTex,
    schoolSignTex,
    sesaSignTex,
    knCoffeeSignTex,
    thaiFlagTex,
    plazaTex,
  ];

  const wallCream = new THREE.MeshStandardMaterial({
    color: 0xf7f1e3,
    roughness: 0.78,
    metalness: 0.04,
  });

  const wallSoftWhite = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.75,
    metalness: 0.05,
  });

  const wallGrey = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.72,
    metalness: 0.08,
  });

  const wallHeritage = new THREE.MeshStandardMaterial({
    color: 0xf3d9b1,
    roughness: 0.8,
    metalness: 0.02,
  });

  const wallTrimBlue = new THREE.MeshStandardMaterial({
    color: 0x3b6ca8,
    roughness: 0.6,
    metalness: 0.12,
  });

  const wallTrimSlate = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.62,
    metalness: 0.15,
  });

  const roofGreyBlue = new THREE.MeshStandardMaterial({
    color: 0x4b627d,
    roughness: 0.45,
    metalness: 0.25,
    flatShading: true,
  });

  const roofBrickOrange = new THREE.MeshStandardMaterial({
    color: 0xd9623b,
    roughness: 0.55,
    metalness: 0.08,
    flatShading: true,
  });

  const roofThaiGold = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.35,
    metalness: 0.45,
    flatShading: true,
  });

  const roofThaiRed = new THREE.MeshStandardMaterial({
    color: 0xc8372d,
    roughness: 0.48,
    metalness: 0.12,
    flatShading: true,
  });

  const roofTanThatch = new THREE.MeshStandardMaterial({
    color: 0xc99c6b,
    roughness: 0.72,
    metalness: 0.04,
    flatShading: true,
  });

  const windowGlass = new THREE.MeshStandardMaterial({
    color: 0x7cc4fa,
    emissive: 0xffc857,
    emissiveIntensity: 0,
    roughness: 0.14,
    metalness: 0.35,
  });

  const solarPanel = new THREE.MeshStandardMaterial({
    map: solarTex,
    roughness: 0.18,
    metalness: 0.65,
  });

  const metalPole = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.25,
    metalness: 0.85,
  });

  const darkSteel = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.42,
    metalness: 0.68,
  });

  const concreteLight = new THREE.MeshStandardMaterial({
    color: 0xdbe2ea,
    roughness: 0.88,
    metalness: 0.02,
  });

  const concretePlaza = new THREE.MeshStandardMaterial({
    map: plazaTex,
    roughness: 0.85,
    metalness: 0.02,
  });

  const asphalt = new THREE.MeshStandardMaterial({
    color: 0x3b4252,
    roughness: 0.9,
    metalness: 0.04,
  });

  const campusRoad = new THREE.MeshStandardMaterial({
    color: 0x525d70,
    roughness: 0.88,
    metalness: 0.03,
  });

  const perimeterWall = new THREE.MeshStandardMaterial({
    color: 0xe8e2d5,
    roughness: 0.82,
    metalness: 0.03,
  });

  const fenceIron = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.42,
    metalness: 0.65,
  });

  const turfField = new THREE.MeshStandardMaterial({
    map: turfTex,
    roughness: 0.82,
    metalness: 0.0,
  });

  const grassPark = new THREE.MeshStandardMaterial({
    color: 0x6ec067,
    roughness: 0.88,
    metalness: 0.0,
  });

  const woodTrunk = new THREE.MeshStandardMaterial({
    color: 0x8b5a3c,
    roughness: 0.9,
    metalness: 0.0,
    flatShading: true,
  });

  const goldAccent = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.08,
    roughness: 0.22,
    metalness: 0.82,
  });

  const lampBulb = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xffd166,
    emissiveIntensity: 0.1,
    roughness: 0.2,
    metalness: 0.1,
  });

  const brickPedestal = new THREE.MeshStandardMaterial({
    color: 0x993d2b,
    roughness: 0.78,
    metalness: 0.05,
  });

  const schoolBanner = new THREE.MeshStandardMaterial({
    map: bannerTex,
    emissive: 0x93c5fd,
    emissiveMap: bannerTex,
    emissiveIntensity: 0.05,
    roughness: 0.4,
    metalness: 0.1,
  });

  const schoolSignBoardMat = new THREE.MeshStandardMaterial({
    map: schoolSignTex,
    emissive: 0xfbbf24,
    emissiveMap: schoolSignTex,
    emissiveIntensity: 0.06,
    roughness: 0.32,
    metalness: 0.18,
  });

  const sesaSignBoardMat = new THREE.MeshStandardMaterial({
    map: sesaSignTex,
    emissive: 0x93c5fd,
    emissiveMap: sesaSignTex,
    emissiveIntensity: 0.06,
    roughness: 0.32,
    metalness: 0.18,
  });

  const thaiFlagMat = new THREE.MeshStandardMaterial({
    map: thaiFlagTex,
    side: THREE.DoubleSide,
    roughness: 0.65,
    metalness: 0.02,
  });

  const skywalkSignMat = new THREE.MeshStandardMaterial({
    map: skywalkSignTex,
    emissive: 0x60a5fa,
    emissiveMap: skywalkSignTex,
    emissiveIntensity: 0.05,
    roughness: 0.35,
    metalness: 0.15,
  });

  const knCoffeeSignMat = new THREE.MeshStandardMaterial({
    map: knCoffeeSignTex,
    emissive: 0xfbbf24,
    emissiveMap: knCoffeeSignTex,
    emissiveIntensity: 0.08,
    roughness: 0.35,
    metalness: 0.12,
  });

  const allMaterials = [
    wallCream,
    wallSoftWhite,
    wallGrey,
    wallHeritage,
    wallTrimBlue,
    wallTrimSlate,
    roofGreyBlue,
    roofBrickOrange,
    roofThaiGold,
    roofThaiRed,
    roofTanThatch,
    windowGlass,
    solarPanel,
    metalPole,
    darkSteel,
    concreteLight,
    concretePlaza,
    asphalt,
    campusRoad,
    perimeterWall,
    fenceIron,
    turfField,
    grassPark,
    woodTrunk,
    goldAccent,
    lampBulb,
    brickPedestal,
    schoolBanner,
    schoolSignBoardMat,
    sesaSignBoardMat,
    thaiFlagMat,
    skywalkSignMat,
    knCoffeeSignMat,
  ];

  return {
    wallCream,
    wallSoftWhite,
    wallGrey,
    wallHeritage,
    wallTrimBlue,
    wallTrimSlate,
    roofGreyBlue,
    roofBrickOrange,
    roofThaiGold,
    roofThaiRed,
    roofTanThatch,
    windowGlass,
    solarPanel,
    metalPole,
    darkSteel,
    concreteLight,
    concretePlaza,
    asphalt,
    campusRoad,
    perimeterWall,
    fenceIron,
    turfField,
    grassPark,
    woodTrunk,
    goldAccent,
    lampBulb,
    brickPedestal,
    schoolBanner,
    schoolSignBoardMat,
    sesaSignBoardMat,
    thaiFlagMat,
    skywalkSignMat,
    knCoffeeSignMat,
    updateNightIntensity(nightFactor: number) {
      // Smoothly ignite windows, street lamps, plaza chandeliers, and landmark signs at night
      windowGlass.emissiveIntensity = nightFactor * 2.3;
      lampBulb.emissiveIntensity = 0.1 + nightFactor * 3.5;
      schoolBanner.emissiveIntensity = 0.05 + nightFactor * 1.0;
      schoolSignBoardMat.emissiveIntensity = 0.06 + nightFactor * 1.05;
      sesaSignBoardMat.emissiveIntensity = 0.06 + nightFactor * 1.05;
      skywalkSignMat.emissiveIntensity = 0.05 + nightFactor * 0.9;
      knCoffeeSignMat.emissiveIntensity = 0.08 + nightFactor * 1.1;
      goldAccent.emissiveIntensity = 0.08 + nightFactor * 0.55;
    },
    dispose() {
      textures.forEach((t) => t.dispose());
      allMaterials.forEach((m) => m.dispose());
    },
  };
}
