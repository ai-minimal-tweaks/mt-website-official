"use client";

import { useEffect, useRef } from "react";

// Plain WebGL, no three.js: the field is one full-screen triangle and one shader, so a 3D engine (~150 KB gzipped)
// bought nothing here. The shader and its output are unchanged.
const vertex = /* glsl */ `
  attribute vec2 position;
  varying vec2 vUv;
  void main() { vUv = position * 0.5 + 0.5; gl_Position = vec4(position, 0.0, 1.0); }
`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
  return shader;
}

// Domain-warped fbm in the brand's ember palette. uScroll pushes the glow upward as the section leaves,
// uPointer pulls a hot spot toward the cursor / touch point.
const fragment = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;
  uniform float uScroll;
  uniform vec2 uPointer;
  uniform vec2 uRes;
  uniform float uIntensity;
  uniform vec2 uBias;
  uniform float uWarm; // 0 off, 1 landscape, 2 portrait: the v2 homepage's warm colour balance

  // Soft elliptical glow in CSS coordinates (y down), like radial-gradient(r.x r.y at c, ... transparent outer).
  float glowAt(vec2 q, vec2 c, vec2 r, float outer){ return 1.0 - smoothstep(0.0, outer, length((q - c) / r)); }

  // Sin-free hash (Dave Hoskins). The classic fract(sin(x)*43758.5) hash loses precision on mobile GPUs and
  // turns the smooth light into blocky, polygon-like artifacts.
  float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float noise(vec2 p){
    vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
    i = mod(i, 289.0); // keep lattice coordinates small so the hash stays precise as time advances
    float a = hash12(i), b = hash12(i+vec2(1,0)), c = hash12(i+vec2(0,1)), d = hash12(i+vec2(1,1));
    return mix(mix(a,b,u.x), mix(c,d,u.x), u.y);
  }
  float fbm(vec2 p){ float v = 0.0; float a = 0.5; mat2 r = mat2(0.8,-0.6,0.6,0.8); for(int i=0;i<4;i++){ v += a*noise(p); p = r*p*2.02; a *= 0.5; } return v; }

  void main(){
    vec2 uv = vUv;
    float aspect = uRes.x / uRes.y;
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    float t = uTime * 0.06;

    // Low-frequency warp only: the design's light is soft and blurred, not fibrous.
    vec2 q = vec2(fbm(p*0.7 + vec2(0.0, t)), fbm(p*0.7 + vec2(5.2, -t)));
    vec2 r = vec2(fbm(p*0.8 + 1.6*q + vec2(1.7, 9.2) + t*0.6), fbm(p*0.8 + 1.6*q + vec2(8.3, 2.8) - t*0.4));
    float f = fbm(p*0.6 + 1.8*r);
    vec2 w = p + (r - 0.5) * 0.55; // warped coordinates make the plumes drift and billow

    vec2 pointer = (uPointer - 0.5) * vec2(aspect, 1.0);
    float hot = exp(-4.0 * length(p - pointer)) * 0.35;
    float lift = uScroll * 0.55;
    // Plume top-right (amber core), ember plume bottom-left, a faint stroke rising through the middle.
    float plumeR = exp(-3.4 * length((w - vec2(0.46*aspect, 0.46 + lift) + uBias) * vec2(0.85, 1.2)));
    float plumeL = exp(-4.2 * length((w - vec2(-0.1*aspect, -0.66 + lift) + uBias*0.5) * vec2(1.3, 0.9)));
    float streak = exp(-12.0 * abs(w.x - 0.2*aspect + 0.25*w.y)) * smoothstep(0.5, -0.3, w.y) * 0.3;

    float heat = clamp((plumeR*1.35 + plumeL*1.05 + streak) * (0.5 + 0.75*f) + hot, 0.0, 1.0) * uIntensity;

    vec3 black = vec3(0.012, 0.006, 0.003);
    vec3 ember = vec3(0.4, 0.07, 0.015);
    vec3 flame = vec3(0.97, 0.37, 0.07);
    vec3 amber = vec3(1.0, 0.74, 0.36);
    vec3 col = mix(black, ember, smoothstep(0.14, 0.45, heat));
    col = mix(col, flame, smoothstep(0.42, 0.74, heat));
    col = mix(col, amber, smoothstep(0.74, 1.0, heat));

    float vig = smoothstep(1.35, 0.25, length((uv-0.5)*vec2(aspect*0.85, 1.0)));
    col *= mix(0.55, 1.0, vig);
    // Warm balance from the design (was a CSS screen-blend layer; in the shader it costs no extra compositing).
    if (uWarm > 0.5) {
      vec2 q = vec2(uv.x, 1.0 - uv.y);
      vec3 w;
      if (uWarm < 1.5) {
        w  = vec3(1.0, 0.573, 0.204) * 0.85 * glowAt(q, vec2(0.88, 0.18), vec2(0.38, 0.60), 0.75);
        w += vec3(0.871, 0.329, 0.055) * 0.80 * glowAt(q, vec2(1.00, 0.72), vec2(0.32, 0.75), 0.72);
        w += vec3(0.588, 0.157, 0.031) * 0.45 * glowAt(q, vec2(0.70, 0.45), vec2(0.30, 0.55), 0.70);
        w += vec3(1.0, 0.471, 0.157) * 0.45 * glowAt(q, vec2(0.34, 1.00), vec2(0.14, 0.22), 0.75);
        w += vec3(0.549, 0.094, 0.039) * 0.40 * glowAt(q, vec2(0.32, 0.00), vec2(0.20, 0.30), 0.75);
        w += vec3(0.91, 0.392, 0.086) * 0.55 * smoothstep(0.48, 1.0, q.x);
      } else {
        w  = vec3(1.0, 0.573, 0.204) * 0.85 * glowAt(q, vec2(0.85, 0.06), vec2(0.90, 0.40), 0.80);
        w += vec3(0.871, 0.329, 0.055) * 0.55 * glowAt(q, vec2(1.00, 0.45), vec2(0.60, 0.40), 0.70);
        w += vec3(1.0, 0.471, 0.157) * 0.30 * glowAt(q, vec2(0.20, 1.00), vec2(0.50, 0.20), 0.75);
      }
      col = 1.0 - (1.0 - col) * (1.0 - clamp(w, 0.0, 1.0)); // screen
    }
    col += (hash12(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) * 0.035; // film grain to avoid banding
    gl_FragColor = vec4(col, 1.0);
  }
`;

type Props = {
  className?: string;
  /**
   * Hero light fields render on every device. Other fields (dark bands, footer) use the CSS gradient on phones and
   * tablets: each WebGL canvas costs GPU memory, and mobile Safari drops contexts when a page holds too many.
   */
  priority?: boolean;
  intensity?: number;
  /** Offsets the glow centres; lets each section frame the light differently. */
  bias?: [number, number];
  /** The v2 homepage's warm colour balance, matched to its design. */
  warm?: "landscape" | "portrait";
};

export function GradientField({ className = "", intensity = 1, bias = [0, 0], priority = false, warm }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    if (!priority && matchMedia("(max-width: 1023px), (pointer: coarse)").matches) return; // CSS fallback stays visible

    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl", {
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      powerPreference: "high-performance",
    });
    if (!gl) return; // CSS gradient fallback behind the canvas stays visible
    let program: WebGLProgram;
    try {
      // Like three.js: fall back to mediump on the rare GPU without highp in fragment shaders.
      const highp = (gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT)?.precision ?? 0) > 0;
      program = gl.createProgram()!;
      gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, vertex));
      gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, highp ? fragment : fragment.replace("highp", "mediump")));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "link");
    } catch {
      return;
    }
    gl.useProgram(program);
    // One triangle that covers the whole screen (cheaper than a two-triangle quad: no shared diagonal).
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, "position");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const mobile = matchMedia("(max-width: 767px)").matches;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Render below native resolution — the field is soft, so this is invisible and saves a lot of GPU.
    const scale = mobile ? 0.5 : 0.55;
    const pixelRatio = Math.min(window.devicePixelRatio, 2) * scale;
    canvas.className = "absolute inset-0 size-full";
    canvas.setAttribute("aria-hidden", "true");
    host.appendChild(canvas);
    // Context lost (GPU memory pressure): drop the canvas so the CSS gradient behind it shows instead.
    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      canvas.style.display = "none";
    });

    const u = (name: string) => gl.getUniformLocation(program, name);
    const uTime = u("uTime");
    const uScroll = u("uScroll");
    const uPointer = u("uPointer");
    const uRes = u("uRes");
    gl.uniform1f(u("uIntensity"), intensity);
    gl.uniform2f(u("uBias"), bias[0], bias[1]);
    gl.uniform1f(u("uWarm"), warm === "landscape" ? 1 : warm === "portrait" ? 2 : 0);
    let time = Math.random() * 100;
    const pointer = { x: 0.7, y: 0.65 };
    const draw = () => {
      gl.uniform1f(uTime, time);
      gl.uniform2f(uPointer, pointer.x, pointer.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const resize = () => {
      // Layout size, not getBoundingClientRect(): GSAP scales these hosts, and a transformed size is wrong (0 at scale 0).
      const width = host.clientWidth;
      const height = host.clientHeight;
      canvas.width = Math.floor(width * pixelRatio);
      canvas.height = Math.floor(height * pixelRatio);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, width, height);
      if (reduce) draw(); // resizing clears the canvas; animated fields redraw on the next frame anyway
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    const target = { x: 0.7, y: 0.65 };
    const onPointer = (e: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      target.x = (e.clientX - rect.left) / rect.width;
      target.y = 1 - (e.clientY - rect.top) / rect.height;
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    let visible = false;
    let raf = 0;
    let last = performance.now();
    const html = document.documentElement;
    const tick = (now: number) => {
      if (visible && !reduce) raf = requestAnimationFrame(tick);
      // The light drifts slowly, so 30 fps looks identical to 60 and halves the GPU work. Keeping the GPU cool is
      // what keeps the page smooth over time: at a constant full load laptops heat up and throttle.
      // Nothing is drawn while an overlay covers the hero (intro gate, form pop-up: html[data-bg-pause]).
      if (now - last < 32 || html.hasAttribute("data-bg-pause")) return;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      // Wrapped so shader inputs stay small (mobile float precision); an hour of drift before it wraps.
      time = (time + dt) % 3600;
      const k = 1 - Math.pow(0.02, dt);
      pointer.x += (target.x - pointer.x) * k;
      pointer.y += (target.y - pointer.y) * k;
      const rect = host.getBoundingClientRect();
      gl.uniform1f(uScroll, Math.min(Math.max(-rect.top / Math.max(rect.height, 1), 0), 1));
      draw();
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        cancelAnimationFrame(raf);
        if (visible) {
          last = performance.now();
          raf = requestAnimationFrame(tick);
        }
      },
      { rootMargin: "100px" },
    );
    io.observe(host);
    if (reduce) draw();

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("pointermove", onPointer);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.getExtension("WEBGL_lose_context")?.loseContext(); // free the GPU context now, like renderer.dispose()
      canvas.remove();
    };
  }, [intensity, bias[0], bias[1], priority, warm]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div
      ref={hostRef}
      aria-hidden
      className={`absolute inset-0 overflow-hidden bg-[radial-gradient(60%_70%_at_78%_30%,#f26a1b_0%,#7a1c05_38%,transparent_70%),radial-gradient(45%_55%_at_25%_85%,#c2410c_0%,transparent_70%),#050302] ${className}`}
    />
  );
}
