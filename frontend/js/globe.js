/**
 * Interactive 3D-Projected Canvas Globe representing global NLP language hubs.
 */
(function () {
  const LANGUAGE_HUBS = [
    { label: "English", native: "Hello", lat: 51.5, lon: -0.1, color: "#22d3ee" },
    { label: "ಕನ್ನಡ", native: "ನಮಸ್ಕಾರ", lat: 12.97, lon: 77.59, color: "#34d399" },
    { label: "हिन्दी", native: "नमस्ते", lat: 28.61, lon: 77.2, color: "#a855f7" },
    { label: "தமிழ்", native: "வணக்கம்", lat: 13.08, lon: 80.27, color: "#60a5fa" },
    { label: "తెలుగు", native: "నమస్కారం", lat: 17.38, lon: 78.48, color: "#38bdf8" },
    { label: "മലയാളം", native: "നമസ്കാരം", lat: 9.93, lon: 76.26, color: "#2dd4bf" },
    { label: "বাংলা", native: "নমস্কার", lat: 22.57, lon: 88.36, color: "#c084fc" },
    { label: "Français", native: "Bonjour", lat: 48.85, lon: 2.35, color: "#60a5fa" },
    { label: "Deutsch", native: "Hallo", lat: 52.52, lon: 13.4, color: "#22d3ee" },
    { label: "Español", native: "Hola", lat: 40.41, lon: -3.7, color: "#c084fc" },
    { label: "العربية", native: "مرحبا", lat: 30.04, lon: 31.23, color: "#34d399" },
    { label: "Русский", native: "Привет", lat: 55.75, lon: 37.61, color: "#38bdf8" },
    { label: "中文", native: "你好", lat: 39.9, lon: 116.4, color: "#f472b6" },
    { label: "日本語", native: "こんにちは", lat: 35.67, lon: 139.65, color: "#22d3ee" },
    { label: "한국어", native: "안녕하세요", lat: 37.56, lon: 126.97, color: "#a855f7" },
    { label: "Português", native: "Olá", lat: -23.55, lon: -46.63, color: "#60a5fa" },
  ];

  function toRadians(deg) {
    return (deg * Math.PI) / 180;
  }

  function projectPoint(latDeg, lonDeg, rotY, rotX, radius, cx, cy) {
    const lat = toRadians(latDeg);
    const lon = toRadians(lonDeg) + rotY;

    let x = radius * Math.cos(lat) * Math.sin(lon);
    let y = radius * Math.sin(lat);
    let z = radius * Math.cos(lat) * Math.cos(lon);

    // Tilt around X axis
    const cosX = Math.cos(rotX);
    const sinX = Math.sin(rotX);
    const y2 = y * cosX - z * sinX;
    const z2 = y * sinX + z * cosX;

    return {
      x: cx + x,
      y: cy - y2,
      z: z2,
      visible: z2 > -radius * 0.12,
      depth: (z2 + radius) / (2 * radius),
    };
  }

  window.initLanguageGlobe = function (canvas) {
    if (!canvas) return function () {};
    const ctx = canvas.getContext("2d");
    let animId = null;
    let rotY = -1.1;
    let rotX = 0.28;
    let isDragging = false;
    let lastX = 0;
    let lastY = 0;
    let tick = 0;

    // Generate subtle background sphere dots
    const sphereDots = [];
    for (let i = 0; i < 160; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / 160);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      sphereDots.push({
        lat: 90 - (phi * 180) / Math.PI,
        lon: ((theta * 180) / Math.PI) % 360,
      });
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(300, Math.floor(rect.width * dpr));
      canvas.height = Math.max(300, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();
    window.addEventListener("resize", resize);

    function onPointerDown(e) {
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    }

    function onPointerMove(e) {
      if (!isDragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      rotY += dx * 0.008;
      rotX = Math.max(-0.8, Math.min(0.8, rotX + dy * 0.006));
      lastX = e.clientX;
      lastY = e.clientY;
    }

    function onPointerUp() {
      isDragging = false;
    }

    canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);

    function draw() {
      tick += 0.016;
      if (!isDragging) {
        rotY += 0.0042;
      }

      const width = canvas.clientWidth || 440;
      const height = canvas.clientHeight || 440;
      const cx = width / 2;
      const cy = height / 2;
      const radius = Math.min(width, height) * 0.35;

      ctx.clearRect(0, 0, width, height);

      // Outer atmospheric glow
      const halo = ctx.createRadialGradient(cx, cy, radius * 0.55, cx, cy, radius * 1.45);
      halo.addColorStop(0, "rgba(34, 211, 238, 0.14)");
      halo.addColorStop(0.55, "rgba(59, 130, 246, 0.09)");
      halo.addColorStop(1, "rgba(4, 7, 20, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.45, 0, Math.PI * 2);
      ctx.fill();

      // Core sphere fill
      const core = ctx.createRadialGradient(
        cx - radius * 0.28,
        cy - radius * 0.28,
        radius * 0.1,
        cx,
        cy,
        radius
      );
      core.addColorStop(0, "rgba(30, 58, 138, 0.42)");
      core.addColorStop(0.7, "rgba(10, 17, 45, 0.84)");
      core.addColorStop(1, "rgba(4, 7, 20, 0.96)");
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      // Globe rim
      ctx.strokeStyle = "rgba(103, 232, 249, 0.32)";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Latitude parallels
      for (let lat = -60; lat <= 60; lat += 30) {
        ctx.beginPath();
        let started = false;
        for (let lon = -180; lon <= 180; lon += 10) {
          const p = projectPoint(lat, lon, rotY, rotX, radius, cx, cy);
          if (p.z > 0) {
            if (!started) {
              ctx.moveTo(p.x, p.y);
              started = true;
            } else {
              ctx.lineTo(p.x, p.y);
            }
          } else {
            started = false;
          }
        }
        ctx.strokeStyle = lat === 0 ? "rgba(34, 211, 238, 0.28)" : "rgba(56, 189, 248, 0.12)";
        ctx.lineWidth = lat === 0 ? 1.2 : 0.8;
        ctx.stroke();
      }

      // Longitude meridians
      for (let lon = 0; lon < 360; lon += 30) {
        ctx.beginPath();
        let started = false;
        for (let lat = -85; lat <= 85; lat += 8) {
          const p = projectPoint(lat, lon, rotY, rotX, radius, cx, cy);
          if (p.z > 0) {
            if (!started) {
              ctx.moveTo(p.x, p.y);
              started = true;
            } else {
              ctx.lineTo(p.x, p.y);
            }
          } else {
            started = false;
          }
        }
        ctx.strokeStyle = "rgba(168, 85, 247, 0.14)";
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }

      // Fibonacci surface dots
      for (let i = 0; i < sphereDots.length; i++) {
        const d = sphereDots[i];
        const p = projectPoint(d.lat, d.lon, rotY, rotX, radius, cx, cy);
        if (p.z > 0) {
          ctx.fillStyle = `rgba(148, 163, 184, ${(0.12 + p.depth * 0.25).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 1.15, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Project language hubs
      const projectedHubs = LANGUAGE_HUBS.map((hub) => ({
        hub,
        p: projectPoint(hub.lat, hub.lon, rotY, rotX, radius, cx, cy),
      }));

      // Animated connection arcs between visible hubs
      for (let i = 0; i < projectedHubs.length; i++) {
        const a = projectedHubs[i];
        const b = projectedHubs[(i + 3) % projectedHubs.length];
        if (a.p.z > 0 && b.p.z > 0) {
          const midX = (a.p.x + b.p.x) / 2;
          const midY = (a.p.y + b.p.y) / 2 - 22;
          ctx.beginPath();
          ctx.moveTo(a.p.x, a.p.y);
          ctx.quadraticCurveTo(midX, midY, b.p.x, b.p.y);
          ctx.strokeStyle = "rgba(34, 211, 238, 0.18)";
          ctx.lineWidth = 1;
          ctx.stroke();

          // Traveling signal dot
          const t = (tick * 0.45 + i * 0.21) % 1;
          const qx = (1 - t) * (1 - t) * a.p.x + 2 * (1 - t) * t * midX + t * t * b.p.x;
          const qy = (1 - t) * (1 - t) * a.p.y + 2 * (1 - t) * t * midY + t * t * b.p.y;
          ctx.fillStyle = a.hub.color;
          ctx.beginPath();
          ctx.arc(qx, qy, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Draw hub beacons & script labels
      projectedHubs.sort((u, v) => u.p.z - v.p.z);
      for (let i = 0; i < projectedHubs.length; i++) {
        const { hub, p } = projectedHubs[i];
        if (!p.visible) continue;

        const alpha = Math.max(0.25, Math.min(1, p.depth * 1.15));
        ctx.save();
        ctx.globalAlpha = alpha;

        // Beacon pulse
        const pulse = 3.5 + Math.sin(tick * 3 + i) * 1.3;
        ctx.fillStyle = hub.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = hub.color;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, pulse + 2.5, 0, Math.PI * 2);
        ctx.stroke();

        if (p.z > radius * 0.18) {
          ctx.font = "600 11.5px Inter, system-ui, sans-serif";
          ctx.fillStyle = "#f1f5f9";
          ctx.fillText(hub.label, p.x + 8, p.y + 4);
        }

        ctx.restore();
      }

      // Orbiting satellite ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.22);
      ctx.scale(1, 0.34);
      ctx.beginPath();
      ctx.arc(0, 0, radius * 1.24, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(168, 85, 247, 0.24)";
      ctx.setLineDash([5, 7]);
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();

      animId = requestAnimationFrame(draw);
    }

    draw();

    return function cleanup() {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  };
})();
