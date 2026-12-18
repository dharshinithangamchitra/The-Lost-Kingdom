import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { getCharacterById, getCostumeForCharacter } from '../game/characters';
import { buildExplorerMesh, ExplorerRig, updateExplorerPose } from '../game/models';

interface CharacterTurntableProps {
  characterId: string;
  costumeId?: string;
}

export function CharacterTurntable({ characterId, costumeId }: CharacterTurntableProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<ExplorerRig | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth || 300, container.clientHeight || 320);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      42,
      (container.clientWidth || 300) / (container.clientHeight || 320),
      0.1,
      50
    );
    camera.position.set(0, 1.45, 3.6);
    camera.lookAt(0, 0.95, 0);

    const hemi = new THREE.HemisphereLight(0xfde68a, 0x1e293b, 1.1);
    const key = new THREE.DirectionalLight(0xfffbeb, 2.2);
    key.position.set(3, 5, 4);
    scene.add(hemi, key);

    // Ancient stone pedestal
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 1.1, 0.25, 16),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75, metalness: 0.2 })
    );
    pedestal.position.y = -0.13;
    scene.add(pedestal);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.03, 8, 32),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 0.8,
      })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.01;
    scene.add(ring);

    let destroyed = false;
    let frameId = 0;
    const clock = new THREE.Clock();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (destroyed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (destroyed) return;
      const elapsed = clock.getElapsedTime();
      if (rigRef.current) {
        rigRef.current.root.rotation.y = elapsed * 0.65;
        updateExplorerPose(rigRef.current, 'idle', elapsed, 0);
      }
      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    const ro = new ResizeObserver(() => {
      if (destroyed) return;
      const w = container.clientWidth || 300;
      const h = container.clientHeight || 320;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    tick();

    return () => {
      destroyed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (rigRef.current) {
      scene.remove(rigRef.current.root);
    }
    const char = getCharacterById(characterId);
    const costume = getCostumeForCharacter(characterId, costumeId);
    const rig = buildExplorerMesh(char, costume);
    rig.root.position.set(0, 0, 0);
    scene.add(rig.root);
    rigRef.current = rig;
  }, [characterId, costumeId]);

  return (
    <div
      ref={mountRef}
      className="w-full h-72 rounded-xl bg-[#0d121a] border border-stone-800 overflow-hidden"
    />
  );
}
