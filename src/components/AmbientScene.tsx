import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

// Bảng màu đồng bộ DNA ForumFlash (Teal, Mint, Mustard, Coral dịu)
const COLORS = ['#0D6E6B', '#2AC8BB', '#4CC8BB', '#F6AD29', '#EF8585', '#175251', '#38B2A6', '#E5A93C'];
const COUNT = 8;

/** Texture tròn mềm (gradient xuyên tâm) → bong bóng mờ nhẹ ăn khớp lớp Glassmorphism. */
function makeSoftTexture(color: string) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, color + 'B8');
  grad.addColorStop(0.45, color + '66');
  grad.addColorStop(0.8, color + '1C');
  grad.addColorStop(1, color + '00');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function Bubbles() {
  const refs = useRef<(THREE.Sprite | null)[]>([]);
  const { viewport } = useThree();
  const items = useMemo(
    () =>
      Array.from({ length: COUNT }, (_, i) => {
        const size = 2.0 + Math.random() * 3.8;
        const ang = Math.random() * Math.PI * 2;
        const speed = 0.22 + Math.random() * 0.36;
        return {
          tex: makeSoftTexture(COLORS[i % COLORS.length]),
          size,
          x: (Math.random() - 0.5) * 14,
          y: (Math.random() - 0.5) * 9,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          turn: 0.25 + Math.random() * 0.5,
          seed: Math.random() * 100,
          z: -Math.random() * 3,
          opacity: 0.24 + Math.random() * 0.14,
        };
      }),
    []
  );

  useEffect(() => {
    return () => {
      items.forEach((it) => it.tex.dispose());
    };
  }, [items]);

  useFrame(({ clock }, dt) => {
    const t = clock.getElapsedTime();
    const d = Math.min(dt, 0.05);
    items.forEach((it, i) => {
      const s = refs.current[i];
      if (!s) return;
      const a = Math.sin(t * it.turn + it.seed) + Math.sin(t * it.turn * 0.37 + it.seed * 2.1);
      const c = Math.cos(a * d);
      const sn = Math.sin(a * d);
      const vx = it.vx * c - it.vy * sn;
      const vy = it.vx * sn + it.vy * c;
      it.vx = vx;
      it.vy = vy;
      it.x += vx * d;
      it.y += vy * d;
      const hw = viewport.width / 2 + it.size * 0.6;
      const hh = viewport.height / 2 + it.size * 0.6;
      if (it.x > hw) it.x = -hw;
      else if (it.x < -hw) it.x = hw;
      if (it.y > hh) it.y = -hh;
      else if (it.y < -hh) it.y = hh;
      s.position.set(it.x, it.y, it.z);
      const k = 1 + Math.sin(t * 0.45 + it.seed) * 0.07;
      s.scale.set(it.size * k, it.size * k, 1);
    });
  });

  return (
    <>
      {items.map((it, i) => (
        <sprite key={i} ref={(el) => (refs.current[i] = el)}>
          <spriteMaterial map={it.tex} transparent opacity={it.opacity} depthWrite={false} />
        </sprite>
      ))}
    </>
  );
}

export default function AmbientScene() {
  return (
    <Canvas
      dpr={[1, 1.25]}
      camera={{ position: [0, 0, 8], fov: 50 }}
      gl={{ alpha: true, antialias: false, powerPreference: 'low-power' }}
      style={{ background: 'transparent' }}
    >
      <Bubbles />
    </Canvas>
  );
}
