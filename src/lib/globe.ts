// globe.ts — the 3D map. A field instrument, not a HUD (docs/DESIGN.md).
//
// Earth is a matte sphere with a thin graticule, no photoreal texture and no glow.
// Catalog objects are small points that rest in a muted ink tone and earn colour
// only when they are tracked or flagged in a close approach (color = risk, ADR-008).
// Coordinates are ECI (north pole +Z); the Earth mesh rotates by GMST underneath.

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { ObjectRole, RiskState } from './types';

const KM = 1 / 1000;             // 1 scene unit = 1000 km
const EARTH_R = 6371 * KM;

type GeoLand = { features: { geometry: { type: string; coordinates: number[][][] | number[][][][] } }[] };

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#888888';
}

interface Tokens {
  base: string; surface: string; surface2: string; ink: string; inkMuted: string; hairline: string;
  nominal: string; advisory: string; warning: string; critical: string;
}
function readTokens(): Tokens {
  return {
    base: cssVar('--base'), surface: cssVar('--surface'), surface2: cssVar('--surface-2'),
    ink: cssVar('--ink'), inkMuted: cssVar('--ink-muted'), hairline: cssVar('--hairline'),
    nominal: cssVar('--nominal'), advisory: cssVar('--advisory'),
    warning: cssVar('--warning'), critical: cssVar('--critical'),
  };
}

export interface GlobeCallbacks {
  onPick?: (index: number | null) => void;
}

export class OrbitGlobe {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private earth = new THREE.Group();
  private points?: THREE.Points;
  private trackedPoints?: THREE.Points;
  private conflictPoints?: THREE.Points;
  private conflictLines?: THREE.LineSegments;
  private conflictIdx: number[] = [];
  private conflictPairs: [number, number][] = [];
  private orbitLines: THREE.Line[] = [];
  private coastlines?: THREE.LineSegments;
  private landGeo?: GeoLand;
  private raycaster = new THREE.Raycaster();
  private tokens: Tokens;
  private roles: ObjectRole[] = [];
  private count = 0;
  private trackedIdx: number[] = [];
  private cb: GlobeCallbacks;
  private raf = 0;

  constructor(canvas: HTMLCanvasElement, cb: GlobeCallbacks = {}) {
    this.canvas = canvas;
    this.cb = cb;
    this.tokens = readTokens();

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 1000);
    this.camera.up.set(0, 0, 1);            // +Z is north
    this.camera.position.set(14, -16, 10);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = EARTH_R + 0.5;
    this.controls.maxDistance = 90;
    this.controls.rotateSpeed = 0.6;

    // pick radius in world units. The catalog is sparse on a huge shell, so a
    // tight ray misses every point; 0.5 (~500 km) reliably grabs the nearest.
    this.raycaster.params.Points = { threshold: 0.5 };

    this.buildEarth();
    this.resize();
    window.addEventListener('resize', this.resize);
    canvas.addEventListener('pointerdown', this.onPointerDown);

    this.loop();
  }

  private buildEarth() {
    // Solid dark ocean sphere. Geography is drawn as coastline vector lines on top
    // (addLand) — no texture, so no equirectangular pole singularity ever.
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(EARTH_R, 96, 64),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(this.tokens.surface2) }),
    );
    this.earth.add(body);
    this.scene.add(this.earth);
  }

  /** lon/lat (degrees) to a point on a sphere of radius r, in our Z-up frame */
  private lonLatToXYZ(lon: number, lat: number, r: number): [number, number, number] {
    const la = (lat * Math.PI) / 180, lo = (lon * Math.PI) / 180;
    return [r * Math.cos(la) * Math.cos(lo), r * Math.cos(la) * Math.sin(lo), r * Math.sin(la)];
  }

  /** roles drive the resting (non-risk) colour of each point */
  setCatalog(roles: ObjectRole[]) {
    this.roles = roles;
    this.count = roles.length;
    if (this.points) { this.scene.remove(this.points); this.points.geometry.dispose(); }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.count * 3), 3));
    const colors = new Float32Array(this.count * 3);
    for (let i = 0; i < this.count; i++) this.writeRestColor(colors, i);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 2.2, sizeAttenuation: false, vertexColors: true,
      transparent: true, opacity: 0.92, depthWrite: false,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.scene.add(this.points);

    // tracked overlay: a few larger points drawn on top
    const tgeo = new THREE.BufferGeometry();
    tgeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(8 * 3), 3));
    tgeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(8 * 3), 3));
    tgeo.setDrawRange(0, 0);
    const tmat = new THREE.PointsMaterial({ size: 7, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false });
    this.trackedPoints = new THREE.Points(tgeo, tmat);
    this.trackedPoints.frustumCulled = false;
    this.scene.add(this.trackedPoints);

    // conflict overlay: larger risk-coloured points + links for objects in approaches
    const CAP = 256;
    const cgeo = new THREE.BufferGeometry();
    cgeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(CAP * 3), 3));
    cgeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(CAP * 3), 3));
    cgeo.setDrawRange(0, 0);
    const cmat = new THREE.PointsMaterial({ size: 6, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false });
    this.conflictPoints = new THREE.Points(cgeo, cmat);
    this.conflictPoints.frustumCulled = false;
    this.scene.add(this.conflictPoints);

    const lgeo = new THREE.BufferGeometry();
    lgeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(CAP * 3), 3));
    lgeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(CAP * 3), 3));
    lgeo.setDrawRange(0, 0);
    this.conflictLines = new THREE.LineSegments(lgeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85 }));
    this.conflictLines.frustumCulled = false;
    this.scene.add(this.conflictLines);
  }

  /**
   * Professional SSA look (LeoLabs / STK / Cesium-without-imagery): a dark ocean
   * globe whose geography is carried by crisp coastline vector lines, with only a
   * whisper of land fill for depth. Lines have no texture/pole singularity, so the
   * map is clean and recognizable at every angle. No graticule, no polar caps.
   */
  addLand(geo: GeoLand) {
    this.landGeo = geo;
    // Crisp coastline vector lines on the dark ocean sphere. No texture, no fill,
    // no pole singularity. Recognizable continents, clean at every angle.
    if (this.coastlines) { this.earth.remove(this.coastlines); this.coastlines.geometry.dispose(); }
    const R = EARTH_R * 1.003;
    const pts: number[] = [];
    for (const f of geo.features) {
      const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates as number[][][]] : (f.geometry.coordinates as number[][][][]);
      for (const poly of polys) for (const ring of poly) {
        for (let i = 0; i < ring.length - 1; i++) {
          const a = this.lonLatToXYZ(ring[i][0], ring[i][1], R);
          const b = this.lonLatToXYZ(ring[i + 1][0], ring[i + 1][1], R);
          pts.push(a[0], a[1], a[2], b[0], b[1], b[2]);
        }
      }
    }
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const coastColor = new THREE.Color(this.tokens.surface2).lerp(new THREE.Color(this.tokens.inkMuted), 0.8);
    this.coastlines = new THREE.LineSegments(cg, new THREE.LineBasicMaterial({ color: coastColor, transparent: true, opacity: 0.75 }));
    this.coastlines.renderOrder = 1;
    this.earth.add(this.coastlines);
  }

  private restColorFor(role: ObjectRole): THREE.Color {
    const t = this.tokens;
    // resting points stay calm but read distinctly by role: payload cool,
    // rocket-body neutral-bright, debris a warm muted tone, unknown quiet.
    const base = new THREE.Color(t.inkMuted);
    if (role === 'payload') return base.clone().lerp(new THREE.Color(t.nominal), 0.5);
    if (role === 'rocket-body') return base.clone().lerp(new THREE.Color(t.ink), 0.4);
    if (role === 'debris') return base.clone().lerp(new THREE.Color(t.advisory), 0.4).multiplyScalar(0.92);
    return base;
  }
  private writeRestColor(colors: Float32Array, i: number) {
    const c = this.restColorFor(this.roles[i] ?? 'unknown');
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }

  /** worker positions are ECI km; scale into scene units */
  updatePositions(eciKm: Float32Array, gmst: number) {
    if (!this.points) return;
    const pos = this.points.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const n = Math.min(this.count * 3, eciKm.length);
    for (let i = 0; i < n; i++) arr[i] = eciKm[i] * KM;
    pos.needsUpdate = true;
    this.earth.rotation.z = gmst;

    // keep tracked overlay glued to live positions
    if (this.trackedPoints && this.trackedIdx.length) {
      const tp = this.trackedPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const ta = tp.array as Float32Array;
      this.trackedIdx.forEach((idx, k) => {
        ta[k * 3] = eciKm[idx * 3] * KM;
        ta[k * 3 + 1] = eciKm[idx * 3 + 1] * KM;
        ta[k * 3 + 2] = eciKm[idx * 3 + 2] * KM;
      });
      tp.needsUpdate = true;
    }
    // keep conflict overlay + links glued to live positions
    if (this.conflictPoints && this.conflictIdx.length) {
      const cp = this.conflictPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const cpa = cp.array as Float32Array;
      this.conflictIdx.forEach((idx, k) => {
        cpa[k * 3] = eciKm[idx * 3] * KM; cpa[k * 3 + 1] = eciKm[idx * 3 + 1] * KM; cpa[k * 3 + 2] = eciKm[idx * 3 + 2] * KM;
      });
      cp.needsUpdate = true;
    }
    if (this.conflictLines && this.conflictPairs.length) {
      const lp = this.conflictLines.geometry.getAttribute('position') as THREE.BufferAttribute;
      const la = lp.array as Float32Array;
      this.conflictPairs.forEach(([a, b], k) => {
        la[k * 6] = eciKm[a * 3] * KM; la[k * 6 + 1] = eciKm[a * 3 + 1] * KM; la[k * 6 + 2] = eciKm[a * 3 + 2] * KM;
        la[k * 6 + 3] = eciKm[b * 3] * KM; la[k * 6 + 4] = eciKm[b * 3 + 1] * KM; la[k * 6 + 5] = eciKm[b * 3 + 2] * KM;
      });
      lp.needsUpdate = true;
    }
  }

  setTracked(indices: number[]) {
    this.trackedIdx = indices.slice(0, 8);
    if (!this.trackedPoints) return;
    const colAttr = this.trackedPoints.geometry.getAttribute('color') as THREE.BufferAttribute;
    const ca = colAttr.array as Float32Array;
    const c = new THREE.Color(this.tokens.ink);
    this.trackedIdx.forEach((_, k) => { ca[k * 3] = c.r; ca[k * 3 + 1] = c.g; ca[k * 3 + 2] = c.b; });
    colAttr.needsUpdate = true;
    this.trackedPoints.geometry.setDrawRange(0, this.trackedIdx.length);
  }

  /** colour every object in an approach by risk (both ends), with a link per pair */
  setApproaches(list: { primaryIndex: number; secondaryIndex: number; state: RiskState }[]) {
    if (!this.points) return;
    const colAttr = this.points.geometry.getAttribute('color') as THREE.BufferAttribute;
    const colors = colAttr.array as Float32Array;
    for (let i = 0; i < this.count; i++) this.writeRestColor(colors, i);

    const stateColor: Record<RiskState, THREE.Color> = {
      nominal: new THREE.Color(this.tokens.nominal),
      advisory: new THREE.Color(this.tokens.advisory),
      warning: new THREE.Color(this.tokens.warning),
      critical: new THREE.Color(this.tokens.critical),
    };
    const rank: Record<RiskState, number> = { nominal: 0, advisory: 1, warning: 2, critical: 3 };

    const capped = list.slice(0, 128);
    const worst = new Map<number, RiskState>();
    const pairs: [number, number][] = [];
    for (const ap of capped) {
      pairs.push([ap.primaryIndex, ap.secondaryIndex]);
      for (const idx of [ap.primaryIndex, ap.secondaryIndex]) {
        const prev = worst.get(idx);
        if (!prev || rank[ap.state] > rank[prev]) worst.set(idx, ap.state);
      }
    }
    // base points
    for (const [idx, st] of worst) { const c = stateColor[st]; colors[idx * 3] = c.r; colors[idx * 3 + 1] = c.g; colors[idx * 3 + 2] = c.b; }
    colAttr.needsUpdate = true;

    // overlay points (larger, on top)
    this.conflictIdx = [...worst.keys()];
    const states = [...worst.values()];
    if (this.conflictPoints) {
      const cc = this.conflictPoints.geometry.getAttribute('color') as THREE.BufferAttribute;
      const ca = cc.array as Float32Array;
      this.conflictIdx.forEach((_, k) => { const c = stateColor[states[k]]; ca[k * 3] = c.r; ca[k * 3 + 1] = c.g; ca[k * 3 + 2] = c.b; });
      cc.needsUpdate = true;
      this.conflictPoints.geometry.setDrawRange(0, Math.min(this.conflictIdx.length, 256));
    }
    // one link segment per pair
    this.conflictPairs = pairs;
    if (this.conflictLines) {
      const lc = this.conflictLines.geometry.getAttribute('color') as THREE.BufferAttribute;
      const la = lc.array as Float32Array;
      capped.forEach((ap, k) => {
        const c = stateColor[ap.state];
        la[k * 6] = c.r; la[k * 6 + 1] = c.g; la[k * 6 + 2] = c.b;
        la[k * 6 + 3] = c.r; la[k * 6 + 4] = c.g; la[k * 6 + 5] = c.b;
      });
      lc.needsUpdate = true;
      this.conflictLines.geometry.setDrawRange(0, Math.min(pairs.length * 2, 256));
    }
  }

  /**
   * Draw one orbit path per object in the ECI frame (not parented to the Earth,
   * so the loop stays inertial while the globe turns underneath). Each `path` is a
   * flat ECI-km array; `colors` are resolved CSS colour strings, one per path.
   * Points that did not propagate (NaN) break the line cleanly.
   */
  setOrbits(paths: Float32Array[], colors: string[]) {
    this.clearOrbits();
    paths.forEach((path, k) => {
      const pts: number[] = [];
      for (let i = 0; i < path.length; i += 3) {
        if (!isFinite(path[i])) continue;
        pts.push(path[i] * KM, path[i + 1] * KM, path[i + 2] * KM);
      }
      if (pts.length < 6) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      const m = new THREE.LineBasicMaterial({
        color: new THREE.Color(colors[k] || this.tokens.inkMuted),
        transparent: true,
        opacity: 0.55,
      });
      const line = new THREE.Line(g, m);
      line.frustumCulled = false;
      this.scene.add(line);
      this.orbitLines.push(line);
    });
  }

  clearOrbits() {
    for (const l of this.orbitLines) {
      this.scene.remove(l);
      l.geometry.dispose();
      (l.material as THREE.Material).dispose();
    }
    this.orbitLines = [];
  }

  private onPointerDown = (e: PointerEvent) => {
    if (!this.points) return;
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);

    // Positions stream in from the worker after the geometry is created, so the
    // cached bounding sphere is stale (computed while points were at the origin)
    // and its early-out would reject the ray. Refresh it before picking.
    this.points.geometry.computeBoundingSphere();
    if (this.conflictPoints) this.conflictPoints.geometry.computeBoundingSphere();

    // Prefer the conflict overlay: it is what the user is aiming at, and a flagged
    // object deserves a forgiving hit target. Overlay vertex k maps to catalog index.
    if (this.conflictPoints && this.conflictIdx.length) {
      this.raycaster.params.Points = { threshold: 1.0 };
      const ch = this.raycaster.intersectObject(this.conflictPoints, false);
      this.raycaster.params.Points = { threshold: 0.5 };
      if (ch.length && ch[0].index != null && ch[0].index < this.conflictIdx.length) {
        this.cb.onPick?.(this.conflictIdx[ch[0].index]);
        return;
      }
    }
    const hits = this.raycaster.intersectObject(this.points, false);
    this.cb.onPick?.(hits.length ? (hits[0].index ?? null) : null);
  };

  refreshTheme() {
    this.tokens = readTokens();
    // rebuild earth meshes with the new tokens
    this.earth.clear();
    this.buildEarth();
    if (this.landGeo) this.addLand(this.landGeo); // repaint land + coastline in the new theme
    if (this.points) {
      const colors = (this.points.geometry.getAttribute('color') as THREE.BufferAttribute);
      const arr = colors.array as Float32Array;
      for (let i = 0; i < this.count; i++) this.writeRestColor(arr, i);
      colors.needsUpdate = true;
    }
  }

  resize = () => {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (w === 0 || h === 0) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  };

  private loop = () => {
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.raf = requestAnimationFrame(this.loop);
  };

  dispose() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.resize);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.clearOrbits();
    this.renderer.dispose();
  }
}
