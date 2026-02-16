import { useRef, useMemo, useEffect } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 1.0);
  }
`;

const fragmentShader = `
  uniform float uTime;
  uniform vec2 uMouse;
  uniform vec2 uResolution;
  uniform vec3 uColor;
  uniform float uDarkMode;
  uniform float uScroll;
  varying vec2 vUv;

  vec3 permute(vec3 x) { return mod(((x*34.0)+1.0)*x, 289.0); }

  float snoise(vec2 v){
    const vec4 C = vec4(0.211324865405187, 0.366025403784439,
             -0.577350269189626, 0.024390243902439);
    vec2 i  = floor(v + dot(v, C.yy));
    vec2 x0 = v -   i + dot(i, C.xx);
    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;
    i = mod(i, 289.0);
    vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0))
      + i.x + vec3(0.0, i1.x, 1.0));
    vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
    m = m*m;
    m = m*m;
    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;
    m *= 1.79284291400159 - 0.85373472095314 * (a0*a0 + h*h);
    vec3 g;
    g.x  = a0.x  * x0.x  + h.x  * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
  }

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    vec2 st = gl_FragCoord.xy / uResolution.xy;
    float aspect = uResolution.x / uResolution.y;
    st.x *= aspect;

    float scrollSpeed = 1.0 + uScroll * 2.0;
    float t = uTime * 0.15 * scrollSpeed;

    // Mouse ripple
    vec2 mouse = uMouse;
    mouse.x *= aspect;
    float dist = distance(st, mouse);
    float ripple = sin(dist * 18.0 - uTime * 3.0) * exp(-dist * 4.0) * 0.15;
    float mouseInteraction = smoothstep(0.6, 0.0, dist) * 0.4 + ripple;

    // Multi-octave ink flow
    float n1 = snoise(st * 2.5 + t + mouseInteraction);
    float n2 = snoise(st * 5.0 - t * 1.5 + n1 * 0.5);
    float n3 = snoise(st * 8.0 + t * 0.8 + n2 * 0.3);
    float flow = n1 + n2 * 0.5 + n3 * 0.2;

    // Scroll-driven dissipation
    float dissipation = 1.0 - smoothstep(0.0, 1.0, uScroll * 1.5);

    vec3 color = vec3(0.0);
    float alpha = 0.0;

    if (uDarkMode > 0.5) {
      color = vec3(0.06, 0.04, 0.035);

      // Warm brand tones for dark mode
      vec3 warmGlow = uColor * vec3(1.2, 0.85, 0.7);
      vec3 amberTone = vec3(0.75, 0.45, 0.25);

      // Glowing data lines — warm cinnabar
      float lineFreq = 5.0 + sin(uTime * 0.3) * 1.5;
      float lines = step(0.94, fract(flow * lineFreq + st.y * 10.0));
      color += lines * warmGlow * 0.2;

      // Flowing particles — muted gold
      float particles = smoothstep(0.6, 0.7, snoise(st * 22.0 + t * 5.0));
      color += particles * amberTone * 0.18;

      // Firefly particles — warm ember glow
      float firefly1 = smoothstep(0.92, 0.95, snoise(st * 40.0 + vec2(t * 2.0, t * 1.5)));
      float firefly2 = smoothstep(0.93, 0.96, snoise(st * 35.0 - vec2(t * 1.8, t * 2.2)));
      float fireflyPulse = (sin(uTime * 2.0 + hash(floor(st * 20.0)) * 6.28) * 0.5 + 0.5);
      color += firefly1 * vec3(0.85, 0.55, 0.3) * 0.3 * fireflyPulse;
      color += firefly2 * warmGlow * 0.25 * (1.0 - fireflyPulse);

      alpha = (0.45 + lines * 0.15 + particles * 0.08) * dissipation;
    } else {
      color = vec3(0.96, 0.95, 0.94);

      // Ink blobs - more dynamic
      float ink = smoothstep(0.25, 0.6, flow);
      vec3 inkColor = mix(vec3(0.18), uColor, 0.35);
      color = mix(color, inkColor, ink * 0.35);

      // Secondary ink layer
      float ink2 = smoothstep(0.4, 0.7, n2 + n3 * 0.5);
      color = mix(color, inkColor * 0.7, ink2 * 0.12);

      alpha = (ink * 0.18 + ink2 * 0.06) * dissipation;
    }

    gl_FragColor = vec4(color, alpha);
  }
`;

const ShaderPlane = () => {
  const mesh = useRef<THREE.Mesh>(null);
  const material = useRef<THREE.ShaderMaterial>(null);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uResolution: { value: new THREE.Vector2(1, 1) },
      uColor: { value: new THREE.Color("#a43b2d") },
      uDarkMode: { value: 0 },
      uScroll: { value: 0 },
    }),
    []
  );

  useEffect(() => {
    const readBrandColor = () => {
      const raw = getComputedStyle(document.documentElement).getPropertyValue("--brand-500").trim();
      if (raw) uniforms.uColor.value.set(raw);
    };

    const isDark = document.documentElement.classList.contains("dark");
    uniforms.uDarkMode.value = isDark ? 1.0 : 0.0;
    readBrandColor();

    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.type === "attributes" && mutation.attributeName === "class") {
          const isDarkNow = document.documentElement.classList.contains("dark");
          uniforms.uDarkMode.value = isDarkNow ? 1.0 : 0.0;
          readBrandColor();
        }
      });
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    const handleScroll = () => {
      const scrollY = window.scrollY;
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      uniforms.uScroll.value = maxScroll > 0 ? Math.min(scrollY / maxScroll, 1.0) : 0;
    };

    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", handleScroll);
    };
  }, [uniforms]);

  useFrame((state) => {
    if (material.current) {
      material.current.uniforms.uTime.value = state.clock.getElapsedTime();

      const targetMouse = new THREE.Vector2(
        (state.pointer.x + 1) / 2,
        (state.pointer.y + 1) / 2
      );
      material.current.uniforms.uMouse.value.lerp(targetMouse, 0.08);

      material.current.uniforms.uResolution.value.set(
        state.size.width * state.viewport.dpr,
        state.size.height * state.viewport.dpr
      );
    }
  });

  return (
    <mesh ref={mesh}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={material}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        transparent={true}
        depthWrite={false}
      />
    </mesh>
  );
};

const HeroShader = () => {
  return (
    <div className="absolute inset-0 -z-10 h-full w-full overflow-hidden opacity-55 pointer-events-none mix-blend-multiply dark:mix-blend-screen transition-opacity duration-700">
      <Canvas
        dpr={[1, 2]}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: "high-performance"
        }}
        resize={{ scroll: false }}
      >
        <ShaderPlane />
      </Canvas>
    </div>
  );
};

export default HeroShader;
