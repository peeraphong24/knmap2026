import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CAMPUS_LOCATIONS,
  CampusLocation,
  OVERVIEW_CAMERA,
} from '../data/campusLocations';
import { createCampusMaterials } from './materials';
import { buildEntireSchoolCampus } from './builders';

interface SchoolSceneCanvasProps {
  selectedId: string | null;
  cameraRequest: {
    id: string | null;
    nonce: number;
  };
  timeOfDay: number; // 0..24
  autoRotate: boolean;
  showLabels: boolean;
  onSelectLocation: (id: string | null) => void;
}

// Reusable math temporaries outside render loop (Zero GC)
const _projVec = new THREE.Vector3();
const _skyColor = new THREE.Color();
const _fogColor = new THREE.Color();
const _sunColor = new THREE.Color();
const _hemiSky = new THREE.Color();
const _hemiGround = new THREE.Color();

const COLOR_NIGHT_SKY = new THREE.Color(0x0b132b);
const COLOR_DAWN_SKY = new THREE.Color(0xff9e7d);
const COLOR_DAY_SKY = new THREE.Color(0x8fd3fe);
const COLOR_DUSK_SKY = new THREE.Color(0xf9735b);

const COLOR_SUN_NOON = new THREE.Color(0xfff7e6);
const COLOR_SUN_WARM = new THREE.Color(0xff9d5c);
const COLOR_MOON = new THREE.Color(0x93c5fd);

const COLOR_HEMI_DAY_SKY = new THREE.Color(0xbae6fd);
const COLOR_HEMI_NIGHT_SKY = new THREE.Color(0x1e293b);
const COLOR_HEMI_DAY_GND = new THREE.Color(0x6ee7b7);
const COLOR_HEMI_NIGHT_GND = new THREE.Color(0x0f172a);

function computeAtmosphere(hour: number) {
  // Normalized daylight factor: 0 at night, 1 at midday
  let dayFactor = 0;
  if (hour >= 6 && hour <= 18.5) {
    const t = (hour - 6) / 12.5;
    dayFactor = Math.sin(t * Math.PI);
  }
  const nightFactor = THREE.MathUtils.clamp(1 - dayFactor * 2.2, 0, 1);

  // Sky tint transitions: Night -> Dawn -> Day -> Sunset -> Night
  if (hour < 5.5 || hour >= 19.5) {
    _skyColor.copy(COLOR_NIGHT_SKY);
  } else if (hour < 7.5) {
    const k = (hour - 5.5) / 2;
    _skyColor.copy(COLOR_NIGHT_SKY).lerp(COLOR_DAWN_SKY, Math.min(1, k * 1.4));
    if (k > 0.5) _skyColor.lerp(COLOR_DAY_SKY, (k - 0.5) * 2);
  } else if (hour < 16.5) {
    _skyColor.copy(COLOR_DAY_SKY);
  } else {
    const k = (hour - 16.5) / 3;
    if (k < 0.5) {
      _skyColor.copy(COLOR_DAY_SKY).lerp(COLOR_DUSK_SKY, k * 2);
    } else {
      _skyColor.copy(COLOR_DUSK_SKY).lerp(COLOR_NIGHT_SKY, (k - 0.5) * 2);
    }
  }

  _fogColor.copy(_skyColor);

  // Sun angle across sky
  const sunProgress = THREE.MathUtils.clamp((hour - 6) / 12.5, 0, 1);
  const sunAngle = sunProgress * Math.PI;
  const sunX = -Math.cos(sunAngle) * 110;
  const sunY = Math.max(12, Math.sin(sunAngle) * 115);
  const sunZ = 45;

  const isGolden = (hour >= 5.5 && hour <= 8.2) || (hour >= 16.3 && hour <= 19.2);
  _sunColor.copy(COLOR_SUN_NOON).lerp(COLOR_SUN_WARM, isGolden ? 0.72 : 0.0);

  _hemiSky.copy(COLOR_HEMI_NIGHT_SKY).lerp(COLOR_HEMI_DAY_SKY, dayFactor);
  _hemiGround.copy(COLOR_HEMI_NIGHT_GND).lerp(COLOR_HEMI_DAY_GND, dayFactor);

  return {
    dayFactor,
    nightFactor,
    sunX,
    sunY,
    sunZ,
  };
}

export const SchoolSceneCanvas: React.FC<SchoolSceneCanvasProps> = ({
  selectedId,
  cameraRequest,
  timeOfDay,
  autoRotate,
  showLabels,
  onSelectLocation,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const labelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [contextLost, setContextLost] = useState(false);

  // Mutable refs so React UI updates never recreate WebGL context
  const timeRef = useRef(timeOfDay);
  const autoRotateRef = useRef(autoRotate);
  const showLabelsRef = useRef(showLabels);
  const onSelectRef = useRef(onSelectLocation);
  const flyTargetRef = useRef<{
    active: boolean;
    camPos: THREE.Vector3;
    targetPos: THREE.Vector3;
  }>({
    active: false,
    camPos: new THREE.Vector3(...OVERVIEW_CAMERA.position),
    targetPos: new THREE.Vector3(...OVERVIEW_CAMERA.target),
  });

  useEffect(() => {
    timeRef.current = timeOfDay;
  }, [timeOfDay]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    showLabelsRef.current = showLabels;
  }, [showLabels]);

  useEffect(() => {
    onSelectRef.current = onSelectLocation;
  }, [onSelectLocation]);

  useEffect(() => {
    if (cameraRequest.nonce === 0) return;
    if (cameraRequest.id === null) {
      flyTargetRef.current.camPos.set(...OVERVIEW_CAMERA.position);
      flyTargetRef.current.targetPos.set(...OVERVIEW_CAMERA.target);
      flyTargetRef.current.active = true;
    } else {
      const loc = CAMPUS_LOCATIONS.find((l) => l.id === cameraRequest.id);
      if (loc) {
        flyTargetRef.current.camPos.set(...loc.cameraPos);
        flyTargetRef.current.targetPos.set(...loc.targetPos);
        flyTargetRef.current.active = true;
      }
    }
  }, [cameraRequest]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    const isSoftwareGl = (() => {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x8fd3fe);
    scene.fog = new THREE.FogExp2(0x8fd3fe, 0.0026);

    // Mandatory studio environment map for PBR materials
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      44,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.5,
      650,
    );
    camera.position.set(...OVERVIEW_CAMERA.position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...OVERVIEW_CAMERA.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.maxPolarAngle = Math.PI / 2.08;
    controls.minPolarAngle = 0.14;
    controls.minDistance = 16;
    controls.maxDistance = 185;
    controls.screenSpacePanning = false;
    controls.rotateSpeed = 0.78;
    controls.zoomSpeed = 0.95;
    controls.panSpeed = 0.85;

    controls.addEventListener('start', () => {
      // Cancel scripted fly-to immediately when user drags/zooms manually
      flyTargetRef.current.active = false;
    });

    // Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xbae6fd, 0x6ee7b7, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7e6, 2.0);
    keyLight.position.set(-40, 85, 45);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 10;
    keyLight.shadow.camera.far = 260;
    const d = 88;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.5);
    rimLight.position.set(60, 45, -70);
    scene.add(rimLight);

    // Night Starfield
    const starCount = 280;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.42;
      const r = 210 + Math.random() * 50;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi) + 25;
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xfef9c3,
      size: 1.5,
      transparent: true,
      opacity: 0,
      fog: false,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Build Low-Poly Campus
    const materials = createCampusMaterials(renderer);
    const handles = buildEntireSchoolCampus(scene, materials);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycasting for direct building clicks
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverCheck = 0;

    const getLocationIdFromEvent = (clientX: number, clientY: number): string | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(handles.interactiveTargets, true);
      if (hits.length === 0) return null;
      return (hits[0].object.userData.locationId as string | undefined) ?? null;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (dx * dx + dy * dy > 36) return; // Was a drag, not a click
      const locId = getLocationIdFromEvent(e.clientX, e.clientY);
      if (locId) {
        onSelectRef.current(locId);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 75) return;
      lastHoverCheck = now;
      const locId = getLocationIdFromEvent(e.clientX, e.clientY);
      renderer.domElement.style.cursor = locId ? 'pointer' : 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    // Resize listener
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    // Animation loop (paced via afterDraw on software WebGL)
    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const updateFloatingLabels = (w: number, h: number) => {
      const visible = showLabelsRef.current;
      CAMPUS_LOCATIONS.forEach((loc: CampusLocation) => {
        const el = labelRefs.current[loc.id];
        if (!el) return;
        if (!visible) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }

        _projVec.set(loc.anchor[0], loc.anchor[1], loc.anchor[2]);
        _projVec.project(camera);

        // Behind camera check
        if (_projVec.z > 1 || _projVec.z < -1) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }

        const sx = (_projVec.x * 0.5 + 0.5) * w;
        const sy = (-_projVec.y * 0.5 + 0.5) * h;

        if (sx < -60 || sx > w + 60 || sy < -30 || sy > h + 30) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }

        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
      });
    };

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      // 1. Update Day/Night Atmosphere
      const atmo = computeAtmosphere(timeRef.current);
      (scene.background as THREE.Color).copy(_skyColor);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(_fogColor);
      }

      keyLight.position.set(atmo.sunX, atmo.sunY, atmo.sunZ);
      keyLight.color.copy(_sunColor);
      keyLight.intensity = 0.25 + atmo.dayFactor * 2.05;

      rimLight.color.copy(atmo.nightFactor > 0.5 ? COLOR_MOON : COLOR_HEMI_DAY_SKY);
      rimLight.intensity = 0.4 + atmo.nightFactor * 0.55;

      hemiLight.color.copy(_hemiSky);
      hemiLight.groundColor.copy(_hemiGround);
      hemiLight.intensity = 0.45 + atmo.dayFactor * 0.65;

      starMat.opacity = atmo.nightFactor * 0.9;
      materials.updateNightIntensity(atmo.nightFactor);

      const nightLampStrength = atmo.nightFactor * 58;
      handles.nightLights.forEach((pl) => {
        pl.intensity = nightLampStrength;
      });

      // 2. Smooth Damped Camera Fly-To
      if (flyTargetRef.current.active) {
        const lambda = 4.6;
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          flyTargetRef.current.camPos.x,
          lambda,
          delta,
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          flyTargetRef.current.camPos.y,
          lambda,
          delta,
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          flyTargetRef.current.camPos.z,
          lambda,
          delta,
        );

        controls.target.x = THREE.MathUtils.damp(
          controls.target.x,
          flyTargetRef.current.targetPos.x,
          lambda,
          delta,
        );
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          flyTargetRef.current.targetPos.y,
          lambda,
          delta,
        );
        controls.target.z = THREE.MathUtils.damp(
          controls.target.z,
          flyTargetRef.current.targetPos.z,
          lambda,
          delta,
        );

        if (
          camera.position.distanceTo(flyTargetRef.current.camPos) < 0.25 &&
          controls.target.distanceTo(flyTargetRef.current.targetPos) < 0.2
        ) {
          flyTargetRef.current.active = false;
        }
      }

      controls.autoRotate = !isSoftwareGl && !prefersReducedMotion && autoRotateRef.current && !flyTargetRef.current.active;
      controls.autoRotateSpeed = 0.7;
      controls.update();

      // 3. Gentle Ambient Life (Flag wave & street traffic)
      if (!prefersReducedMotion) {
        handles.flags.forEach((flagMesh) => {
          const phase = (flagMesh.userData.phase as number) || 0;
          flagMesh.rotation.y = Math.sin(elapsed * 3.4 + phase) * 0.22;
        });

        handles.vehicles.forEach((v) => {
          if (v.axis === 'x') {
            v.mesh.position.x += v.dir * v.speed * delta;
            if (v.dir === 1 && v.mesh.position.x > v.max) v.mesh.position.x = v.min;
            if (v.dir === -1 && v.mesh.position.x < v.min) v.mesh.position.x = v.max;

            // Smoothly steer Lak Mueang Rd vehicles around the City Pillar roundabout at [-55.4, 44.0]
            const t = (v.mesh.position.x - (-55.4)) / 8.8;
            const baseZ = v.dir === 1 ? 46.8 : 41.2;
            const baseRot = v.dir === 1 ? 0 : Math.PI;
            if (Math.abs(t) < 1) {
              const bump = 0.5 * (1 + Math.cos(Math.PI * t));
              const sideSign = v.dir === 1 ? 1 : -1;
              v.mesh.position.z = baseZ + sideSign * 3.1 * bump;
              const dzDx = sideSign * 3.1 * (-(Math.PI / (2 * 8.8)) * Math.sin(Math.PI * t));
              v.mesh.rotation.y = baseRot - Math.atan2(dzDx, 1);
            } else {
              v.mesh.position.z = baseZ;
              v.mesh.rotation.y = baseRot;
            }
          } else {
            v.mesh.position.z += v.dir * v.speed * delta;
            if (v.dir === 1 && v.mesh.position.z > v.max) v.mesh.position.z = v.min;
            if (v.dir === -1 && v.mesh.position.z < v.min) v.mesh.position.z = v.max;
          }
        });
      }

      renderer.render(scene, camera);
      updateFloatingLabels(container.clientWidth, container.clientHeight);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      controls.dispose();
      materials.dispose();
      envTarget.dispose();
      starGeo.dispose();
      starMat.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* Isolated WebGL canvas container */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Context lost fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-900/90 text-white p-6">
          <div className="max-w-sm text-center space-y-2">
            <h2 className="text-lg font-semibold">กำลังกู้คืนการแสดงผล 3 มิติ</h2>
            <p className="text-sm text-slate-300">
              กราฟิก WebGL ถูกพักชั่วคราว กรุณารอสักครู่หรือรีเฟรชหน้าเว็บ
            </p>
          </div>
        </div>
      )}

      {/* Floating Thai Building Labels (DOM Layer) */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {CAMPUS_LOCATIONS.map((loc) => {
          const isSelected = selectedId === loc.id;
          return (
            <button
              key={loc.id}
              ref={(el) => {
                labelRefs.current[loc.id] = el;
              }}
              type="button"
              onClick={() => onSelectLocation(loc.id)}
              style={{ opacity: 0 }}
              className={`absolute top-0 left-0 flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors duration-150 shadow-md border focus-visible:outline-2 focus-visible:outline-sky-500 ${
                isSelected
                  ? 'bg-sky-600 text-white border-sky-300 z-20'
                  : 'bg-white/95 text-slate-800 border-slate-200 hover:bg-sky-50 hover:border-sky-400'
              }`}
            >
              <span
                aria-hidden="true"
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: isSelected ? '#ffffff' : loc.accentColor }}
              />
              <span>{loc.shortName}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
