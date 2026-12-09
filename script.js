document.addEventListener("DOMContentLoaded", () => {
  const BEST_CASH_KEY = "gta3d_neo_best_cash_v1";
  const WORLD_LIMIT = 210;
  const BLOCK_STEP = 60;
  const ROAD_HALF_WIDTH = 9.5;

  const container = document.getElementById("gameContainer");
  const modeLabel = document.getElementById("modeLabel");
  const cashDisplay = document.getElementById("cashDisplay");
  const bestCashDisplay = document.getElementById("bestCashDisplay");
  const wantedStarsEl = document.getElementById("wantedStars");
  const hpText = document.getElementById("hpText");
  const hpFill = document.getElementById("hpFill");
  const nitroText = document.getElementById("nitroText");
  const nitroFill = document.getElementById("nitroFill");
  const soundToggleBtn = document.getElementById("soundToggleBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const restartBtn = document.getElementById("restartBtn");
  const missionStepBadge = document.getElementById("missionStepBadge");
  const missionText = document.getElementById("missionText");
  const missionTimer = document.getElementById("missionTimer");
  const contextPrompt = document.getElementById("contextPrompt");
  const radarCanvas = document.getElementById("radarCanvas");
  const radarCtx = radarCanvas ? radarCanvas.getContext("2d") : null;

  const overlayModal = document.getElementById("overlayModal");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlayDesc = document.getElementById("overlayDesc");
  const startGameBtn = document.getElementById("startGameBtn");

  // Web Audio API sintezator
  class NeoAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }
    ensure() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }
    tone(freq, dur = 0.14, type = "triangle", gainVal = 0.08) {
      const ctx = this.ensure();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(gainVal, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    }
    pickup() {
      this.tone(520, 0.1, "sine", 0.09);
      setTimeout(() => this.tone(780, 0.16, "sine", 0.09), 80);
    }
    missionComplete() {
      this.tone(440, 0.12, "triangle", 0.1);
      setTimeout(() => this.tone(660, 0.12, "triangle", 0.1), 100);
      setTimeout(() => this.tone(880, 0.24, "triangle", 0.11), 200);
    }
    crash() {
      this.tone(110, 0.2, "sawtooth", 0.09);
    }
    carDoor() {
      this.tone(240, 0.09, "square", 0.06);
    }
  }
  const sfx = new NeoAudio();

  // Three.js tekshiruvi
  if (typeof THREE === "undefined") {
    overlayTitle.textContent = "Three.js yuklanmadi";
    overlayDesc.textContent = "Internet ulanishini tekshiring va sahifani qayta yuklang.";
    return;
  }

  // Sahna, kamera va renderer
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070b14);
  scene.fog = new THREE.FogExp2(0x070b14, 0.0055);

  const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 600);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  // Yoritish
  const hemiLight = new THREE.HemisphereLight(0x38bdf8, 0x0f172a, 0.85);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xfef3c7, 1.15);
  dirLight.position.set(95, 160, 85);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 10;
  dirLight.shadow.camera.far = 420;
  const d = 180;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  scene.add(dirLight);

  // Yer va asfalt yo'llar
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.92 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const roadMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.82 });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });

  const roadCoords = [-180, -120, -60, 0, 60, 120, 180];
  roadCoords.forEach((pos) => {
    const hRoad = new THREE.Mesh(new THREE.PlaneGeometry(440, ROAD_HALF_WIDTH * 2), roadMat);
    hRoad.rotation.x = -Math.PI / 2;
    hRoad.position.set(0, 0.03, pos);
    hRoad.receiveShadow = true;
    scene.add(hRoad);

    const vRoad = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF_WIDTH * 2, 440), roadMat);
    vRoad.rotation.x = -Math.PI / 2;
    vRoad.position.set(pos, 0.04, 0);
    vRoad.receiveShadow = true;
    scene.add(vRoad);

    for (let s = -195; s <= 195; s += 16) {
      const dashH = new THREE.Mesh(new THREE.PlaneGeometry(7, 0.45), lineMat);
      dashH.rotation.x = -Math.PI / 2;
      dashH.position.set(s, 0.06, pos);
      scene.add(dashH);

      const dashV = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 7), lineMat);
      dashV.rotation.x = -Math.PI / 2;
      dashV.position.set(pos, 0.06, s);
      scene.add(dashV);
    }
  });

  // Binolar (AABB to'qnashuv ro'yxati) va park daraxtlari
  const buildings = [];
  const buildingPalette = [0x172554, 0x1e1b4b, 0x0f172a, 0x164e63, 0x1f2937];
  const neonStrips = [0x22d3ee, 0xf59e0b, 0xf43f5e, 0x10b981];

  function addTree(x, z) {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.6, 3.2, 8),
      new THREE.MeshStandardMaterial({ color: 0x451a03 })
    );
    trunk.position.set(x, 1.6, z);
    const crown = new THREE.Mesh(
      new THREE.ConeGeometry(2.6, 5.5, 9),
      new THREE.MeshStandardMaterial({ color: 0x059669 })
    );
    crown.position.set(x, 5.2, z);
    crown.castShadow = true;
    scene.add(trunk, crown);
  }

  let blockIdx = 0;
  for (let gx = -150; gx <= 150; gx += BLOCK_STEP) {
    for (let gz = -150; gz <= 150; gz += BLOCK_STEP) {
      blockIdx++;
      // Markaziy park bloki
      if (gx === 30 && gz === 30) {
        const park = new THREE.Mesh(
          new THREE.PlaneGeometry(36, 36),
          new THREE.MeshStandardMaterial({ color: 0x064e3b })
        );
        park.rotation.x = -Math.PI / 2;
        park.position.set(gx, 0.05, gz);
        scene.add(park);
        addTree(gx - 10, gz - 10);
        addTree(gx + 10, gz - 8);
        addTree(gx - 8, gz + 10);
        addTree(gx + 9, gz + 9);
        continue;
      }

      const w = 24 + ((blockIdx * 7) % 10);
      const dSize = 24 + ((blockIdx * 11) % 10);
      const h = 14 + ((blockIdx * 13) % 28);
      const color = buildingPalette[blockIdx % buildingPalette.length];
      const neonColor = neonStrips[blockIdx % neonStrips.length];

      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, dSize),
        new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.25 })
      );
      mesh.position.set(gx, h / 2, gz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);

      const roofTrim = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.4, 0.55, dSize + 0.4),
        new THREE.MeshBasicMaterial({ color: neonColor })
      );
      roofTrim.position.set(gx, h - 0.5, gz);
      scene.add(roofTrim);

      buildings.push({
        minX: gx - w / 2,
        maxX: gx + w / 2,
        minZ: gz - dSize / 2,
        maxZ: gz + dSize / 2
      });
    }
  }

  // O'yinchi 3D modeli (Piyoda)
  const playerGroup = new THREE.Group();
  const bodyMesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.65, 1.2, 6, 12),
    new THREE.MeshStandardMaterial({ color: 0x22d3ee, roughness: 0.4 })
  );
  bodyMesh.position.y = 1.3;
  bodyMesh.castShadow = true;

  const headMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 14, 14),
    new THREE.MeshStandardMaterial({ color: 0xfde68a })
  );
  headMesh.position.y = 2.55;
  playerGroup.add(bodyMesh, headMesh);
  scene.add(playerGroup);

  // Mashina yaratish yordamchisi
  function createCarMesh(bodyColor, isPolice = false) {
    const group = new THREE.Group();
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 1.05, 5.0),
      new THREE.MeshStandardMaterial({ color: bodyColor, metalness: 0.45, roughness: 0.35 })
    );
    chassis.position.y = 0.85;
    chassis.castShadow = true;

    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(2.15, 0.85, 2.55),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.2 })
    );
    cabin.position.set(0, 1.72, -0.2);

    const headL = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.24, 0.12),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    headL.position.set(-0.82, 0.85, 2.52);

    const headR = headL.clone();
    headR.position.x = 0.82;

    const tailL = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.22, 0.12),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e })
    );
    tailL.position.set(-0.8, 0.88, -2.52);

    const tailR = tailL.clone();
    tailR.position.x = 0.8;

    group.add(chassis, cabin, headL, headR, tailL, tailR);

    let sirenRed = null;
    let sirenBlue = null;
    if (isPolice) {
      sirenRed = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.24, 0.35),
        new THREE.MeshBasicMaterial({ color: 0xef4444 })
      );
      sirenRed.position.set(-0.4, 2.24, -0.2);

      sirenBlue = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.24, 0.35),
        new THREE.MeshBasicMaterial({ color: 0x3b82f6 })
      );
      sirenBlue.position.set(0.4, 2.24, -0.2);
      group.add(sirenRed, sirenBlue);
    }

    return { group, sirenRed, sirenBlue };
  }

  // Shahar mashinalari
  const vehicles = [];
  const carConfigs = [
    { x: 0, z: 14, rot: 0, color: 0xf59e0b },
    { x: 60, z: -18, rot: Math.PI / 2, color: 0x22d3ee },
    { x: -60, z: 24, rot: -Math.PI / 2, color: 0xf43f5e },
    { x: 120, z: 0, rot: Math.PI, color: 0x10b981 },
    { x: -120, z: -60, rot: 0, color: 0xa855f7 },
    { x: 0, z: -120, rot: Math.PI / 2, color: 0x38bdf8 }
  ];

  carConfigs.forEach((cfg, idx) => {
    const built = createCarMesh(cfg.color, false);
    built.group.position.set(cfg.x, 0, cfg.z);
    built.group.rotation.y = cfg.rot;
    scene.add(built.group);
    vehicles.push({
      id: idx + 1,
      mesh: built.group,
      x: cfg.x,
      z: cfg.z,
      angle: cfg.rot,
      speed: 0,
      maxSpeed: 42 + (idx % 3) * 5
    });
  });

  // Politsiya mashinalari
  const policeCars = [];
  for (let i = 0; i < 3; i++) {
    const pBuilt = createCarMesh(0x1e293b, true);
    pBuilt.group.position.set(-180 + i * 180, 0, -180);
    scene.add(pBuilt.group);
    policeCars.push({
      mesh: pBuilt.group,
      sirenRed: pBuilt.sirenRed,
      sirenBlue: pBuilt.sirenBlue,
      x: -180 + i * 180,
      z: -180,
      angle: 0,
      speed: 0
    });
  }

  // Missiya nishon halqasi (3D nurli ustun)
  const markerGroup = new THREE.Group();
  const ringMesh = new THREE.Mesh(
    new THREE.RingGeometry(2.2, 3.2, 32),
    new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide })
  );
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.15;

  const beaconMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.1, 16, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.25, side: THREE.DoubleSide })
  );
  beaconMesh.position.y = 8;
  markerGroup.add(ringMesh, beaconMesh);
  scene.add(markerGroup);

  // O'yin holati
  const keys = {};
  let bestCash = 500;
  try {
    const savedBest = Number(localStorage.getItem(BEST_CASH_KEY));
    if (!Number.isNaN(savedBest) && savedBest > 500) bestCash = savedBest;
  } catch (e) {
    // ignore
  }

  const state = {
    started: false,
    paused: false,
    gameOver: false,
    cash: 500,
    hp: 100,
    nitro: 100,
    wanted: 0,
    wantedDecayTimer: 0,
    playerX: 0,
    playerZ: 4,
    playerAngle: 0,
    jumpY: 0,
    jumpVel: 0,
    currentVehicle: null,
    missionNumber: 1,
    missionPhase: "pickup", // "pickup" -> "dropoff"
    targetX: 60,
    targetZ: 60,
    missionTimeLeft: 60,
    rewardAmount: 350,
    sirenFlash: 0
  };

  function pickRoadIntersection(excludeX, excludeZ) {
    let rx = 0;
    let rz = 0;
    for (let attempt = 0; attempt < 15; attempt++) {
      rx = roadCoords[Math.floor(Math.random() * roadCoords.length)];
      rz = roadCoords[Math.floor(Math.random() * roadCoords.length)];
      if (Math.hypot(rx - excludeX, rz - excludeZ) >= 90) break;
    }
    return { x: rx, z: rz };
  }

  function setupNewMission(resetNumber = false) {
    if (resetNumber) state.missionNumber = 1;
    const pos = pickRoadIntersection(state.playerX, state.playerZ);
    state.missionPhase = "pickup";
    state.targetX = pos.x;
    state.targetZ = pos.z;
    state.missionTimeLeft = 65;
    state.rewardAmount = 300 + state.missionNumber * 100;

    ringMesh.material.color.setHex(0x10b981);
    beaconMesh.material.color.setHex(0x10b981);
    markerGroup.position.set(state.targetX, 0, state.targetZ);

    missionStepBadge.textContent = `MISSIYA #${state.missionNumber}`;
    missionText.textContent = "Yashil nuqtaga borib maxfiy paketni oling!";
  }

  function addCash(amount) {
    state.cash += amount;
    if (state.cash > bestCash) {
      bestCash = state.cash;
      try {
        localStorage.setItem(BEST_CASH_KEY, String(bestCash));
      } catch (e) {
        // ignore
      }
    }
  }

  function increaseWanted() {
    if (state.wanted < 5) {
      state.wanted += 1;
    }
    state.wantedDecayTimer = 14;
  }

  function resetGame() {
    state.started = true;
    state.paused = false;
    state.gameOver = false;
    state.cash = 500;
    state.hp = 100;
    state.nitro = 100;
    state.wanted = 0;
    state.wantedDecayTimer = 0;
    state.playerX = 0;
    state.playerZ = 4;
    state.playerAngle = 0;
    state.jumpY = 0;
    state.jumpVel = 0;
    state.currentVehicle = null;
    playerGroup.visible = true;

    carConfigs.forEach((cfg, idx) => {
      if (vehicles[idx]) {
        vehicles[idx].x = cfg.x;
        vehicles[idx].z = cfg.z;
        vehicles[idx].angle = cfg.rot;
        vehicles[idx].speed = 0;
        vehicles[idx].mesh.position.set(cfg.x, 0, cfg.z);
        vehicles[idx].mesh.rotation.y = cfg.rot;
      }
    });

    policeCars.forEach((pc, idx) => {
      pc.x = -180 + idx * 180;
      pc.z = -180;
      pc.speed = 0;
      pc.mesh.position.set(pc.x, 0, pc.z);
    });

    setupNewMission(true);
    overlayModal.classList.add("hidden");
    updateHud();
  }

  function toggleEnterExitVehicle() {
    if (!state.started || state.paused || state.gameOver) return;

    if (state.currentVehicle) {
      const car = state.currentVehicle;
      state.currentVehicle = null;
      state.playerX = car.x + Math.cos(car.angle) * 3.1;
      state.playerZ = car.z - Math.sin(car.angle) * 3.1;
      playerGroup.visible = true;
      sfx.carDoor();
      return;
    }

    let nearest = null;
    let bestDist = 6.2;
    vehicles.forEach((car) => {
      const dist = Math.hypot(car.x - state.playerX, car.z - state.playerZ);
      if (dist < bestDist) {
        bestDist = dist;
        nearest = car;
      }
    });

    if (nearest) {
      state.currentVehicle = nearest;
      playerGroup.visible = false;
      sfx.carDoor();
    }
  }

  function resolveBuildingCollision(x, z, radius) {
    let nx = Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, x));
    let nz = Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, z));
    let hit = false;

    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      const closestX = Math.max(b.minX, Math.min(nx, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(nz, b.maxZ));
      const dx = nx - closestX;
      const dz = nz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        hit = true;
        const dist = Math.sqrt(distSq) || 0.001;
        const overlap = radius - dist;
        nx += (dx / dist) * overlap;
        nz += (dz / dist) * overlap;
      }
    }
    return { x: nx, z: nz, hit };
  }

  function updateHud() {
    cashDisplay.textContent = `$${state.cash.toLocaleString("en-US")}`;
    bestCashDisplay.textContent = `$${bestCash.toLocaleString("en-US")}`;
    modeLabel.textContent = state.currentVehicle
      ? `Rejim: Avtomobil #${state.currentVehicle.id}`
      : "Rejim: Piyoda";

    const stars = wantedStarsEl.querySelectorAll("span");
    stars.forEach((star, i) => {
      star.classList.toggle("active", i < state.wanted);
    });

    const hpClamped = Math.max(0, Math.round(state.hp));
    const nitroClamped = Math.max(0, Math.round(state.nitro));
    hpText.textContent = `${hpClamped}%`;
    hpFill.style.width = `${hpClamped}%`;
    nitroText.textContent = `${nitroClamped}%`;
    nitroFill.style.width = `${nitroClamped}%`;
    missionTimer.textContent = `${Math.max(0, Math.ceil(state.missionTimeLeft))}s`;
  }

  function triggerGameOver(reasonText) {
    state.gameOver = true;
    overlayTitle.textContent = "OʻYIN TUGADI";
    overlayDesc.textContent = `${reasonText} Sizning jamgʻarmangiz: $${state.cash.toLocaleString("en-US")}.`;
    startGameBtn.textContent = "Qayta oʻynash";
    overlayModal.classList.remove("hidden");
  }

  function updateSimulation(dt) {
    if (!state.started || state.paused || state.gameOver) return;

    const up = keys["KeyW"] || keys["ArrowUp"];
    const down = keys["KeyS"] || keys["ArrowDown"];
    const left = keys["KeyA"] || keys["ArrowLeft"];
    const right = keys["KeyD"] || keys["ArrowRight"];
    const boost = keys["ShiftLeft"] || keys["ShiftRight"];
    const actionSpace = keys["Space"];

    // Missiya taymeri
    state.missionTimeLeft -= dt;
    if (state.missionTimeLeft <= 0) {
      sfx.crash();
      setupNewMission(false);
      missionText.textContent = "Vaqt tugadi! Yangi yashil nuqtaga boring.";
    }

    // Wanted pasayishi
    if (state.wanted > 0) {
      state.wantedDecayTimer -= dt;
      if (state.wantedDecayTimer <= 0) {
        state.wanted -= 1;
        state.wantedDecayTimer = 12;
      }
    }

    if (state.currentVehicle) {
      const car = state.currentVehicle;
      const useNitro = boost && state.nitro > 4;
      if (useNitro) {
        state.nitro = Math.max(0, state.nitro - 28 * dt);
      } else {
        state.nitro = Math.min(100, state.nitro + 14 * dt);
      }

      const topSpeed = useNitro ? car.maxSpeed * 1.38 : car.maxSpeed;
      if (up) {
        car.speed += 36 * dt;
      } else if (down) {
        car.speed -= 42 * dt;
      } else {
        car.speed *= Math.pow(0.25, dt);
      }

      if (actionSpace) {
        car.speed *= Math.pow(0.08, dt);
      }

      car.speed = Math.max(-18, Math.min(topSpeed, car.speed));

      if (Math.abs(car.speed) > 0.6) {
        const turnRate = (actionSpace ? 3.2 : 2.35) * (car.speed >= 0 ? 1 : -1);
        if (left) car.angle += turnRate * dt;
        if (right) car.angle -= turnRate * dt;
      }

      const nextX = car.x + Math.sin(car.angle) * car.speed * dt;
      const nextZ = car.z + Math.cos(car.angle) * car.speed * dt;
      const col = resolveBuildingCollision(nextX, nextZ, 2.3);

      if (col.hit && Math.abs(car.speed) > 14) {
        state.hp -= Math.abs(car.speed) * 0.28;
        car.speed *= -0.35;
        sfx.crash();
        increaseWanted();
      }

      car.x = col.x;
      car.z = col.z;
      car.mesh.position.set(car.x, 0, car.z);
      car.mesh.rotation.y = car.angle;

      state.playerX = car.x;
      state.playerZ = car.z;
      state.playerAngle = car.angle;
      contextPrompt.classList.add("hidden");
    } else {
      // Piyoda harakati
      let moveX = 0;
      let moveZ = 0;
      if (up) moveZ -= 1;
      if (down) moveZ += 1;
      if (left) moveX -= 1;
      if (right) moveX += 1;

      const isSprinting = boost && state.nitro > 4 && (moveX !== 0 || moveZ !== 0);
      if (isSprinting) {
        state.nitro = Math.max(0, state.nitro - 22 * dt);
      } else {
        state.nitro = Math.min(100, state.nitro + 18 * dt);
      }

      const walkSpeed = isSprinting ? 19 : 11.5;
      if (moveX !== 0 || moveZ !== 0) {
        const len = Math.hypot(moveX, moveZ);
        moveX /= len;
        moveZ /= len;
        state.playerAngle = Math.atan2(moveX, moveZ);
        const col = resolveBuildingCollision(
          state.playerX + moveX * walkSpeed * dt,
          state.playerZ + moveZ * walkSpeed * dt,
          0.9
        );
        state.playerX = col.x;
        state.playerZ = col.z;
      }

      if (actionSpace && state.jumpY === 0) {
        state.jumpVel = 9.5;
      }
      if (state.jumpY > 0 || state.jumpVel > 0) {
        state.jumpY += state.jumpVel * dt;
        state.jumpVel -= 26 * dt;
        if (state.jumpY <= 0) {
          state.jumpY = 0;
          state.jumpVel = 0;
        }
      }

      playerGroup.position.set(state.playerX, state.jumpY, state.playerZ);
      playerGroup.rotation.y = state.playerAngle;

      // Yaqin mashina tekshiruvi
      const nearCar = vehicles.some(
        (c) => Math.hypot(c.x - state.playerX, c.z - state.playerZ) < 6.2
      );
      contextPrompt.classList.toggle("hidden", !nearCar);
    }

    // Politsiya ta'qibi
    state.sirenFlash += dt * 10;
    policeCars.forEach((pc, idx) => {
      const flashOn = Math.floor(state.sirenFlash + idx) % 2 === 0;
      if (pc.sirenRed && pc.sirenBlue) {
        pc.sirenRed.visible = state.wanted > 0 ? flashOn : false;
        pc.sirenBlue.visible = state.wanted > 0 ? !flashOn : false;
      }

      if (state.wanted > 0) {
        const dx = state.playerX - pc.x;
        const dz = state.playerZ - pc.z;
        const dist = Math.hypot(dx, dz) || 1;
        const targetAngle = Math.atan2(dx, dz);
        pc.angle = targetAngle;
        const chaseSpeed = 22 + state.wanted * 3.5;
        const col = resolveBuildingCollision(
          pc.x + Math.sin(pc.angle) * chaseSpeed * dt,
          pc.z + Math.cos(pc.angle) * chaseSpeed * dt,
          2.2
        );
        pc.x = col.x;
        pc.z = col.z;
        pc.mesh.position.set(pc.x, 0, pc.z);
        pc.mesh.rotation.y = pc.angle;

        if (dist < 4.2) {
          state.hp -= (8 + state.wanted * 3) * dt;
        }
      }
    });

    // Missiya zonasiga kirish tekshiruvi
    beaconMesh.rotation.y += dt * 1.8;
    const distToTarget = Math.hypot(state.targetX - state.playerX, state.targetZ - state.playerZ);
    if (distToTarget < 5.2) {
      if (state.missionPhase === "pickup") {
        state.missionPhase = "dropoff";
        const drop = pickRoadIntersection(state.playerX, state.playerZ);
        state.targetX = drop.x;
        state.targetZ = drop.z;
        state.missionTimeLeft = 55;
        ringMesh.material.color.setHex(0xf43f5e);
        beaconMesh.material.color.setHex(0xf43f5e);
        markerGroup.position.set(state.targetX, 0, state.targetZ);
        missionText.textContent = `Paket olindi! Qizil zonaga yetkazing (+$${state.rewardAmount})`;
        sfx.pickup();
        increaseWanted();
      } else {
        addCash(state.rewardAmount);
        state.hp = Math.min(100, state.hp + 20);
        state.missionNumber += 1;
        sfx.missionComplete();
        setupNewMission(false);
      }
    }

    if (state.hp <= 0) {
      state.hp = 0;
      updateHud();
      triggerGameOver("Transport yoki sogʻliq tugadi!");
      return;
    }

    updateHud();
  }

  function updateCamera(dt) {
    const dist = state.currentVehicle ? 19 : 14;
    const height = state.currentVehicle ? 11.5 : 9;
    const targetCamX = state.playerX - Math.sin(state.playerAngle) * dist;
    const targetCamZ = state.playerZ - Math.cos(state.playerAngle) * dist;

    camera.position.x += (targetCamX - camera.position.x) * Math.min(1, dt * 6.5);
    camera.position.y += (height - camera.position.y) * Math.min(1, dt * 6.5);
    camera.position.z += (targetCamZ - camera.position.z) * Math.min(1, dt * 6.5);
    camera.lookAt(state.playerX, 1.5, state.playerZ);
  }

  function renderRadar() {
    if (!radarCtx) return;
    const w = radarCanvas.width;
    const h = radarCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const scale = 0.36;

    radarCtx.clearRect(0, 0, w, h);
    radarCtx.fillStyle = "#050912";
    radarCtx.fillRect(0, 0, w, h);

    // Yo'l chiziqlari
    radarCtx.strokeStyle = "#1e293b";
    radarCtx.lineWidth = 4;
    roadCoords.forEach((pos) => {
      const rx = cx + (pos - state.playerX) * scale;
      const rz = cy + (pos - state.playerZ) * scale;
      radarCtx.beginPath();
      radarCtx.moveTo(0, rz);
      radarCtx.lineTo(w, rz);
      radarCtx.stroke();

      radarCtx.beginPath();
      radarCtx.moveTo(rx, 0);
      radarCtx.lineTo(rx, h);
      radarCtx.stroke();
    });

    // Mashinalar
    radarCtx.fillStyle = "#f59e0b";
    vehicles.forEach((c) => {
      const vx = cx + (c.x - state.playerX) * scale;
      const vz = cy + (c.z - state.playerZ) * scale;
      radarCtx.fillRect(vx - 2.5, vz - 2.5, 5, 5);
    });

    // Politsiya
    if (state.wanted > 0) {
      radarCtx.fillStyle = "#3b82f6";
      policeCars.forEach((pc) => {
        const px = cx + (pc.x - state.playerX) * scale;
        const pz = cy + (pc.z - state.playerZ) * scale;
        radarCtx.beginPath();
        radarCtx.arc(px, pz, 3.5, 0, Math.PI * 2);
        radarCtx.fill();
      });
    }

    // Missiya nuqtasi
    const tx = cx + (state.targetX - state.playerX) * scale;
    const tz = cy + (state.targetZ - state.playerZ) * scale;
    radarCtx.fillStyle = state.missionPhase === "pickup" ? "#10b981" : "#f43f5e";
    radarCtx.beginPath();
    radarCtx.arc(
      Math.max(8, Math.min(w - 8, tx)),
      Math.max(8, Math.min(h - 8, tz)),
      5,
      0,
      Math.PI * 2
    );
    radarCtx.fill();

    // O'yinchi markazda
    radarCtx.fillStyle = "#22d3ee";
    radarCtx.beginPath();
    radarCtx.arc(cx, cy, 4.5, 0, Math.PI * 2);
    radarCtx.fill();
  }

  // Hodisalar
  window.addEventListener("keydown", (e) => {
    keys[e.code] = true;

    if (e.code === "KeyE" || e.code === "KeyF") {
      toggleEnterExitVehicle();
    } else if ((e.code === "KeyP" || e.code === "Escape") && state.started && !state.gameOver) {
      state.paused = !state.paused;
      if (state.paused) {
        overlayTitle.textContent = "PAUZA";
        overlayDesc.textContent = "Oʻyin vaqtincha toʻxtatildi. Davom etish uchun tugmani bosing.";
        startGameBtn.textContent = "Davom etish";
        overlayModal.classList.remove("hidden");
      } else {
        overlayModal.classList.add("hidden");
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
  });

  window.addEventListener("blur", () => {
    Object.keys(keys).forEach((k) => {
      keys[k] = false;
    });
  });

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  startGameBtn.addEventListener("click", () => {
    sfx.ensure();
    if (state.paused && !state.gameOver) {
      state.paused = false;
      overlayModal.classList.add("hidden");
      return;
    }
    resetGame();
  });

  pauseBtn.addEventListener("click", () => {
    if (!state.started || state.gameOver) return;
    state.paused = !state.paused;
    if (state.paused) {
      overlayTitle.textContent = "PAUZA";
      overlayDesc.textContent = "Oʻyin vaqtincha toʻxtatildi.";
      startGameBtn.textContent = "Davom etish";
      overlayModal.classList.remove("hidden");
    } else {
      overlayModal.classList.add("hidden");
    }
  });

  restartBtn.addEventListener("click", () => {
    sfx.ensure();
    resetGame();
  });

  soundToggleBtn.addEventListener("click", () => {
    sfx.muted = !sfx.muted;
    soundToggleBtn.textContent = sfx.muted ? "🔇 Jim" : "🔊 Ovoz";
  });

  // Sensor tugmalar
  document.querySelectorAll("[data-key]").forEach((btn) => {
    const code = btn.getAttribute("data-key");
    btn.addEventListener("pointerdown", () => {
      keys[code] = true;
    });
    btn.addEventListener("pointerup", () => {
      keys[code] = false;
    });
    btn.addEventListener("pointerleave", () => {
      keys[code] = false;
    });
  });

  const touchEnterBtn = document.getElementById("touchEnterBtn");
  if (touchEnterBtn) {
    touchEnterBtn.addEventListener("click", toggleEnterExitVehicle);
  }

  setupNewMission(true);
  updateHud();

  let lastTime = performance.now();
  function animate(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    updateSimulation(dt);
    updateCamera(dt);
    renderRadar();
    renderer.render(scene, camera);

    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
});
