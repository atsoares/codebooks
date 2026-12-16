import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  createBookclothBumpTexture,
  createCoverFrontTexture,
  createNotebookPageTexture,
  createPageEdgeTexture,
} from '../lib/threePageTexture';
import { COVER_THEMES, type CoverColorId, type NotebookPageData } from '../types/notebook';

interface ThreeCoverStageProps {
  mode: 'opening' | 'closing';
  coverColor: CoverColorId;
  leftPage: NotebookPageData | null;
  rightPage: NotebookPageData | null;
  spreadWidthPx: number;
  spreadHeightPx: number;
  spreadCenterYOffsetPx?: number;
  onComplete: () => void;
}

function easeHardcover(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/**
 * Creates a rounded-outer-corners 3D page block with normalized UVs so the
 * printed page texture maps 1:1 with concentric rounded corners (no square edges).
 */
function createRoundedPageGeometry(
  width: number,
  height: number,
  depth: number,
  radius: number,
  flipU = false
): THREE.ExtrudeGeometry {
  const shape = createRoundedCoverShape(width, height, radius);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 12,
  });

  const pos = geom.attributes.position;
  const uv = geom.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const rawU = pos.getX(i) / width;
    const u = flipU ? 1 - rawU : rawU;
    const v = (pos.getY(i) + height / 2) / height;
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  return geom;
}

/**
 * Creates a rounded-outer-corners flat plane with normalized UVs for the cover front art.
 */
function createRoundedPlaneGeometry(
  width: number,
  height: number,
  radius: number
): THREE.ShapeGeometry {
  const shape = createRoundedCoverShape(width, height, radius);
  const geom = new THREE.ShapeGeometry(shape, 12);
  const pos = geom.attributes.position;
  const uv = geom.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) / width, (pos.getY(i) + height / 2) / height);
  }
  uv.needsUpdate = true;
  return geom;
}
/**
 * Creates a rounded-right-corners shape for authentic Moleskine hardcover geometry.
 */
function createRoundedCoverShape(width: number, height: number, radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  const y0 = -height / 2;
  const y1 = height / 2;
  shape.moveTo(0, y0);
  shape.lineTo(width - radius, y0);
  shape.quadraticCurveTo(width, y0, width, y0 + radius);
  shape.lineTo(width, y1 - radius);
  shape.quadraticCurveTo(width, y1, width - radius, y1);
  shape.lineTo(0, y1);
  shape.closePath();
  return shape;
}

/**
 * Full WebGL / Three.js procedural 3D hardcover notebook open/close animation:
 * - Real bevelled hardcover thickness + articulated spine + 3D stacked page block
 * - Procedural PBR bookcloth/leather bump texture & real directional shadows
 * - Real written leftPage & rightPage content rendered onto high-DPI CanvasTextures
 * - Pixel-calibrated camera handoff to the live HTML StPageFlip spread
 */
export function ThreeCoverStage({
  mode,
  coverColor,
  leftPage,
  rightPage,
  spreadWidthPx,
  spreadHeightPx,
  spreadCenterYOffsetPx = 0,
  onComplete,
}: ThreeCoverStageProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const reducedMotion = Boolean(
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    );
    const mount = mountRef.current;

    if (reducedMotion || !mount || mount.clientWidth <= 0 || mount.clientHeight <= 0) {
      const id = window.setTimeout(onComplete, 16);
      return () => window.clearTimeout(id);
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      const id = window.setTimeout(onComplete, 16);
      return () => window.clearTimeout(id);
    }

    const viewportW = mount.clientWidth;
    const viewportH = mount.clientHeight;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(viewportW, viewportH);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.VSMShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Physical book proportions calibrated 1:1 to .notebook-shell (padding: 10px 12px, radii: 14px / 10px)
    const safeSpreadW = Math.max(480, spreadWidthPx);
    const safeSpreadH = Math.max(320, spreadHeightPx);
    const htmlPageW = Math.max(220, safeSpreadW / 2 - 12);
    const htmlPageH = Math.max(280, safeSpreadH - 20);
    const pageW = 1.0;
    const pageH = (htmlPageH / htmlPageW) * pageW;
    const pxToWorld = pageW / htmlPageW;
    const bevelSize = 0.004;
    const coverPadX = Math.max(0.014, 12 * pxToWorld - bevelSize);
    const coverPadY = Math.max(0.012, 10 * pxToWorld - bevelSize);
    const coverW = pageW + coverPadX;
    const coverH = pageH + coverPadY * 2;
    const coverCornerRadius = Math.max(0.022, 14 * pxToWorld - bevelSize);
    const pageCornerRadius = Math.max(0.018, 10 * pxToWorld);
    const coverThick = 0.026;
    const pageBlockThick = 0.088;

    // Align vertical position to match the exact HTML notebook top/center pixel coordinate
    const centerYWorld = -(spreadCenterYOffsetPx / safeSpreadH) * coverH;

    // Calibrate camera Z so at rest (top-down) the 3D spread matches the HTML spread pixel-for-pixel
    const fovDeg = 32;
    const camera = new THREE.PerspectiveCamera(fovDeg, viewportW / viewportH, 0.1, 30);
    const fovRad = THREE.MathUtils.degToRad(fovDeg);
    const baseCamZ =
      (coverH / 2 / Math.tan(fovRad / 2)) * (viewportH / safeSpreadH);
    camera.position.set(0, -centerYWorld, baseCamZ);
    camera.lookAt(0, -centerYWorld, 0);

    // Neutral calibrated overhead studio lighting (matches CSS cover & paper sRGB 1:1)
    const ambientLight = new THREE.AmbientLight(0xffffff, 2.35);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xfffaf2, 0.85);
    keyLight.position.set(-0.55, 0.55, 5.4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.radius = 6;
    keyLight.shadow.blurSamples = 16;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 12;
    keyLight.shadow.camera.left = -2.0;
    keyLight.shadow.camera.right = 2.0;
    keyLight.shadow.camera.top = 1.8;
    keyLight.shadow.camera.bottom = -1.8;
    keyLight.shadow.bias = -0.0008;
    scene.add(keyLight);

    // Soft warm desk contact shadow plane (matches ClosedCover's subtle CSS shadow)
    const deskPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 8),
      new THREE.ShadowMaterial({ color: 0x261b10, opacity: 0.16 })
    );
    deskPlane.position.z = -coverThick - 0.004;
    deskPlane.receiveShadow = true;
    scene.add(deskPlane);

    // Materials & procedural PBR textures
    const theme = COVER_THEMES.find((t) => t.id === coverColor) ?? COVER_THEMES[0];
    const bumpTex = createBookclothBumpTexture();
    const coverFrontTex = createCoverFrontTexture(theme);
    const pageEdgeTex = createPageEdgeTexture();
    const rightPageTex = createNotebookPageTexture(rightPage, 'right');
    const leftPageTex = createNotebookPageTexture(leftPage, 'left');

    // Pure matte Lambert materials for cover face & paper sheets:
    // zero milky dielectric specular glare -> 100% crisp dark ink, crisp grid, and exact sRGB cover match
    const clothMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(theme.base),
      roughness: 0.95,
      metalness: 0,
      bumpMap: bumpTex,
      bumpScale: 0.0025,
    });

    const frontFaceMat = new THREE.MeshLambertMaterial({
      map: coverFrontTex,
      bumpMap: bumpTex,
      bumpScale: 0.002,
    });

    const pageEdgeMat = new THREE.MeshLambertMaterial({
      map: pageEdgeTex,
    });

    const rightPageTopMat = new THREE.MeshLambertMaterial({
      map: rightPageTex,
    });

    const leftPageTopMat = new THREE.MeshLambertMaterial({
      map: leftPageTex,
    });

    const bookGroup = new THREE.Group();
    scene.add(bookGroup);

    // Bevelled hardcover geometry shared by back and front boards
    const coverShape = createRoundedCoverShape(coverW, coverH, coverCornerRadius);
    const boardGeom = new THREE.ExtrudeGeometry(coverShape, {
      depth: coverThick,
      bevelEnabled: true,
      bevelThickness: bevelSize,
      bevelSize,
      bevelSegments: 2,
    });

    // 1. Back Hardcover Board (sits on right half, flat on desk)
    const backBoard = new THREE.Mesh(boardGeom, clothMat);
    backBoard.position.set(0, 0, -coverThick);
    backBoard.castShadow = true;
    backBoard.receiveShadow = true;
    bookGroup.add(backBoard);

    // 2. Slim 3D Spine Cap along x = 0 (tucks cleanly behind pages as book opens — never pokes between pages)
    const spineGeom = new THREE.BoxGeometry(
      0.022,
      coverH + 0.004,
      pageBlockThick + coverThick * 1.4
    );
    const spineMesh = new THREE.Mesh(spineGeom, clothMat);
    spineMesh.position.set(-0.01, 0, pageBlockThick / 2);
    spineMesh.castShadow = true;
    spineMesh.receiveShadow = true;
    bookGroup.add(spineMesh);

    // 3. 3D Right Page Block with concentric rounded outer corners (matches HTML 10px radius)
    const rightBlockGeom = createRoundedPageGeometry(
      pageW,
      pageH,
      pageBlockThick,
      pageCornerRadius,
      false
    );
    const rightBlock = new THREE.Mesh(rightBlockGeom, [rightPageTopMat, pageEdgeMat]);
    rightBlock.position.set(0, 0, 0);
    rightBlock.castShadow = true;
    rightBlock.receiveShadow = true;
    bookGroup.add(rightBlock);

    // 4. Front Hardcover Pivot hinged at the spine (x = 0, z = pageBlockThick)
    const frontPivot = new THREE.Group();
    frontPivot.position.set(0, 0, pageBlockThick);
    bookGroup.add(frontPivot);

    // Rigid front hardcover board with real 3D thickness & bevels
    const frontBoard = new THREE.Mesh(boardGeom, clothMat);
    frontBoard.position.set(0, 0, 0);
    frontBoard.castShadow = true;
    frontBoard.receiveShadow = true;
    frontPivot.add(frontBoard);

    // High-DPI debossed title plane with matching rounded corners flush on outer front face (+Z)
    const frontArtGeom = createRoundedPlaneGeometry(
      coverW - 0.006,
      coverH - 0.006,
      Math.max(0.018, coverCornerRadius - 0.003)
    );
    const frontArtPlane = new THREE.Mesh(frontArtGeom, frontFaceMat);
    frontArtPlane.position.set(0.003, 0, coverThick + bevelSize + 0.0012);
    frontArtPlane.receiveShadow = true;
    frontPivot.add(frontArtPlane);

    // Real written Left Page with concentric rounded outer corners attached on inside (-Z) of front cover
    const leftLeafThick = 0.014;
    const innerLeftBlockGeom = createRoundedPageGeometry(
      pageW,
      pageH,
      leftLeafThick,
      pageCornerRadius,
      true
    );
    const innerLeftBlock = new THREE.Mesh(innerLeftBlockGeom, [leftPageTopMat, pageEdgeMat]);
    innerLeftBlock.position.set(0, 0, -leftLeafThick);
    innerLeftBlock.castShadow = true;
    innerLeftBlock.receiveShadow = true;
    frontPivot.add(innerLeftBlock);

    // Animation loop (60fps physical hardcover swing + subtle 3D camera arc)
    const durationMs = mode === 'opening' ? 920 : 860;
    const startTime = performance.now();
    let rafId = 0;

    const renderFrame = (now: number) => {
      const rawT = Math.min(1, (now - startTime) / durationMs);
      const eased = easeHardcover(rawT);
      const openAmount = mode === 'opening' ? eased : 1 - eased;

      // 1. Hardcover swings 0 -> -PI around the spine hinge (elastic already slipped off!)
      const swingP = openAmount;
      const openAngle = swingP * Math.PI;
      frontPivot.rotation.y = -openAngle;

      // Smoothly bring both hardcovers and both page surfaces onto the EXACT same Z-plane when flat open
      // so there is zero perspective step/break at the top or bottom of the center seam
      const rightScaleZ = 1 - swingP * (1 - leftLeafThick / pageBlockThick);
      rightBlock.scale.z = rightScaleZ;
      frontPivot.position.z = pageBlockThick * (1 - swingP);

      // Keep spine tucked cleanly behind the paper seam (scale Z down & tuck below as cover opens past 90deg)
      const spineTuck = Math.max(0, (swingP - 0.45) / 0.55);
      spineMesh.scale.z = Math.max(0.15, 1 - spineTuck * 0.85);
      spineMesh.position.z = (pageBlockThick / 2) * (1 - spineTuck) - coverThick * spineTuck;
      spineMesh.visible = spineTuck < 0.96;

      // 3. Center book smoothly on desk: closed = -pageW/2, open = 0
      bookGroup.position.x = -(1 - openAmount) * (pageW / 2);

      // 4. Subtle 3D camera arc preserving exact top-edge vertical alignment at start & end
      const arc = Math.sin(openAmount * Math.PI);
      camera.position.set(0, -centerYWorld - arc * 0.56, baseCamZ + arc * 0.16);
      camera.lookAt(0, -centerYWorld, 0);

      renderer.render(scene, camera);

      if (rawT < 1) {
        rafId = requestAnimationFrame(renderFrame);
      } else {
        onComplete();
      }
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      boardGeom.dispose();
      spineGeom.dispose();
      rightBlockGeom.dispose();
      frontArtGeom.dispose();
      innerLeftBlockGeom.dispose();
      bumpTex.dispose();
      coverFrontTex.dispose();
      pageEdgeTex.dispose();
      rightPageTex.dispose();
      leftPageTex.dispose();
      clothMat.dispose();
      frontFaceMat.dispose();
      pageEdgeMat.dispose();
      rightPageTopMat.dispose();
      leftPageTopMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [
    mode,
    coverColor,
    leftPage,
    rightPage,
    spreadWidthPx,
    spreadHeightPx,
    spreadCenterYOffsetPx,
    onComplete,
  ]);

  return (
    <div
      ref={mountRef}
      className="three-cover-stage"
      data-testid={`three-cover-${mode}`}
      aria-hidden="true"
    />
  );
}
