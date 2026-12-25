import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

export const ThreeConstellationBackground = () => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reducedMotion =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer;
    let animId;
    const geometriesToDispose = [];
    const materialsToDispose = [];

    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(window.innerWidth, window.innerHeight);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(
        55,
        window.innerWidth / window.innerHeight,
        0.1,
        100
      );
      camera.position.z = 16;

      const networkGroup = new THREE.Group();
      scene.add(networkGroup);

      // Outer wireframe geo-mesh
      const wireGeo = new THREE.IcosahedronGeometry(7.2, 2);
      const wireMat = new THREE.MeshBasicMaterial({
        color: 0x2f5d8a,
        wireframe: true,
        transparent: true,
        opacity: 0.22,
      });
      const wireMesh = new THREE.Mesh(wireGeo, wireMat);
      networkGroup.add(wireMesh);
      geometriesToDispose.push(wireGeo);
      materialsToDispose.push(wireMat);

      // Inner secondary lattice
      const innerGeo = new THREE.OctahedronGeometry(4.2, 1);
      const innerMat = new THREE.MeshBasicMaterial({
        color: 0x4f7cac,
        wireframe: true,
        transparent: true,
        opacity: 0.28,
      });
      const innerMesh = new THREE.Mesh(innerGeo, innerMat);
      networkGroup.add(innerMesh);
      geometriesToDispose.push(innerGeo);
      materialsToDispose.push(innerMat);

      // 3D Node vertices
      const posAttr = wireGeo.attributes.position;
      const ptsGeo = new THREE.BufferGeometry();
      ptsGeo.setAttribute('position', posAttr);
      const ptsMat = new THREE.PointsMaterial({
        color: 0x6e94bc,
        size: 0.14,
        transparent: true,
        opacity: 0.85,
      });
      networkGroup.add(new THREE.Points(ptsGeo, ptsMat));
      geometriesToDispose.push(ptsGeo);
      materialsToDispose.push(ptsMat);

      // Saffron hub markers
      const hubGeo = new THREE.BufferGeometry();
      hubGeo.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(
          [2.5, 4.1, 3.2, -4.2, 1.8, 3.8, 1.2, -4.8, 2.9, -2.9, -2.2, -4.6, 4.4, -1.2, -3.5],
          3
        )
      );
      const hubMat = new THREE.PointsMaterial({
        color: 0xd9962b,
        size: 0.24,
        transparent: true,
        opacity: 0.9,
      });
      networkGroup.add(new THREE.Points(hubGeo, hubMat));
      geometriesToDispose.push(hubGeo);
      materialsToDispose.push(hubMat);

      let targetRotX = 0;
      let targetRotY = 0;

      const handleMouseMove = (e) => {
        targetRotY = (e.clientX / window.innerWidth - 0.5) * 0.35;
        targetRotX = (e.clientY / window.innerHeight - 0.5) * 0.25;
      };

      const handleResize = () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
      };

      window.addEventListener('mousemove', handleMouseMove, { passive: true });
      window.addEventListener('resize', handleResize);

      const clock = new THREE.Clock();
      const animateBg = () => {
        animId = requestAnimationFrame(animateBg);
        const t = reducedMotion ? 0 : clock.getElapsedTime();
        const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const scrollRatio = Math.min(1, (window.scrollY || 0) / maxScroll);
        networkGroup.rotation.y = t * 0.08 + scrollRatio * 1.6 + targetRotY;
        networkGroup.rotation.x = t * 0.04 + scrollRatio * 0.5 + targetRotX;
        innerMesh.rotation.y = -t * 0.12;
        camera.position.z = 16 - scrollRatio * 3.5;
        renderer.render(scene, camera);
      };
      animateBg();

      return () => {
        if (animId) cancelAnimationFrame(animId);
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('resize', handleResize);
        geometriesToDispose.forEach((g) => g?.dispose());
        materialsToDispose.forEach((m) => m?.dispose());
        renderer?.dispose();
      };
    } catch {
      return undefined;
    }
  }, []);

  return (
    <canvas
      id="bg-three-canvas"
      ref={canvasRef}
      className="fixed inset-0 w-full h-full pointer-events-none z-0"
      aria-hidden="true"
    />
  );
};

export default ThreeConstellationBackground;
