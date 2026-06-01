import * as THREE from 'three';
import { CONFIG } from './config.js';

const easeOutCubic = (t) => 1 - (1 - t) ** 3;

class CrowdManager {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.fans = [];
  }

  createFan(color, x, y, z, index) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.4, 0.1),
      new THREE.MeshLambertMaterial({ color })
    );
    mesh.position.set(x, y, z);
    mesh.userData.baseY = y;
    mesh.userData.index = index;
    this.group.add(mesh);
    this.fans.push(mesh);
  }

  addStandCrowd(config, startIndex = 0) {
    const { minX, maxX, minY, maxY, z, depthAxis = 'z', x, minZ, maxZ } = config;
    let index = startIndex;

    if (depthAxis === 'z') {
      for (let row = 0; row < 10; row += 1) {
        for (let col = 0; col < 10; col += 1) {
          const px = THREE.MathUtils.lerp(minX, maxX, col / 9);
          const py = THREE.MathUtils.lerp(minY, maxY, row / 9);
          const pz = z + (row % 2 === 0 ? 0.18 : -0.18);
          const color = CONFIG.crowd.fanColors[Math.floor(Math.random() * CONFIG.crowd.fanColors.length)];
          this.createFan(color, px, py, pz, index);
          index += 1;
        }
      }
    } else {
      for (let row = 0; row < 10; row += 1) {
        for (let col = 0; col < 10; col += 1) {
          const pz = THREE.MathUtils.lerp(minZ, maxZ, col / 9);
          const py = THREE.MathUtils.lerp(minY, maxY, row / 9);
          const px = x + (row % 2 === 0 ? 0.18 : -0.18);
          const color = CONFIG.crowd.fanColors[Math.floor(Math.random() * CONFIG.crowd.fanColors.length)];
          this.createFan(color, px, py, pz, index);
          index += 1;
        }
      }
    }

    return index;
  }

  init() {
    let index = 0;
    index = this.addStandCrowd({ minX: -10, maxX: 10, minY: 1.2, maxY: 8.4, z: -19.5 }, index);
    index = this.addStandCrowd({ minX: -10, maxX: 10, minY: 1.2, maxY: 7.6, z: 10.7 }, index);
    index = this.addStandCrowd({ depthAxis: 'x', x: -13.5, minZ: -18, maxZ: 6, minY: 1, maxY: 7.4 }, index);
    this.addStandCrowd({ depthAxis: 'x', x: 13.5, minZ: -18, maxZ: 6, minY: 1, maxY: 7.4 }, index);
    this.scene.add(this.group);
  }

  animate(time) {
    this.fans.forEach((fan) => {
      fan.position.y = fan.userData.baseY + Math.sin(time * 2.6 + fan.userData.index * 0.17) * 0.08;
    });
  }
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    this.scene = new THREE.Scene();
    this.clock = new THREE.Clock();

    this.cameras = {
      shooter: new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 100),
      goalkeeper: new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 100),
      replay: new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 100),
    };
    this.activeCamera = this.cameras.shooter;
    this.activeView = 'shooter';

    this.ballTrailHistory = [];
    this.lights = [];
    this.particleMeshes = [];
    this.replayOrbitTime = 0;
  }

  init() {
    this.scene.fog = new THREE.Fog(0x80c6ff, 18, 55);
    this.buildPitch();
    this.buildGoal();
    this.buildBall();
    this.buildGoalkeeper();
    this.buildStadium();
    this.buildPlayers();
    this.setCamera('shooter');
    this.setStadium('day');
    this.handleResize();
    window.addEventListener('resize', () => this.handleResize());
  }

  handleResize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.renderer.setSize(width, height, false);
    Object.values(this.cameras).forEach((camera) => {
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    });
  }

  buildPitch() {
    const pitch = new THREE.Mesh(
      new THREE.PlaneGeometry(CONFIG.field.width, CONFIG.field.depth),
      new THREE.MeshLambertMaterial({ color: CONFIG.field.grassColor })
    );
    pitch.rotation.x = -Math.PI / 2;
    pitch.position.set(0, 0, CONFIG.field.positionZ);
    pitch.receiveShadow = true;
    this.scene.add(pitch);

    const lineMaterial = new THREE.LineBasicMaterial({ color: 0xffffff });

    const goalLineGeom = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-15, 0.01, CONFIG.field.goalLineZ),
      new THREE.Vector3(15, 0.01, CONFIG.field.goalLineZ),
    ]);
    this.scene.add(new THREE.Line(goalLineGeom, lineMaterial));

    const points = [];
    for (let i = 0; i <= 60; i += 1) {
      const angle = (i / 60) * Math.PI;
      points.push(new THREE.Vector3(
        Math.sin(angle) * CONFIG.field.dCircleRadius,
        0.01,
        CONFIG.field.goalLineZ + Math.cos(angle) * CONFIG.field.dCircleRadius
      ));
    }
    const dCircleGeometry = new THREE.BufferGeometry().setFromPoints(points);
    const dCircle = new THREE.Line(dCircleGeometry, lineMaterial);
    this.scene.add(dCircle);

    const penaltySpot = new THREE.Mesh(
      new THREE.RingGeometry(0.08, 0.16, 24),
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
    );
    penaltySpot.rotation.x = -Math.PI / 2;
    penaltySpot.position.set(0, 0.011, CONFIG.field.penaltySpotZ);
    this.scene.add(penaltySpot);

    const injectionMarks = [
      [-2.5, -11.35],
      [2.5, -11.35],
      [-2.5, -12.65],
      [2.5, -12.65],
    ];

    injectionMarks.forEach(([x, z]) => {
      const geom = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(x - 0.35, 0.01, z),
        new THREE.Vector3(x + 0.35, 0.01, z),
      ]);
      this.scene.add(new THREE.Line(geom, lineMaterial));
    });
  }

  buildGoal() {
    const postMaterial = new THREE.MeshPhongMaterial({ color: 0xffffff });
    const goal = new THREE.Group();
    const postThickness = CONFIG.goal.postThickness;

    const createPost = (x, z) => {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(postThickness, CONFIG.goal.height, postThickness),
        postMaterial
      );
      post.castShadow = true;
      post.position.set(x, CONFIG.goal.height / 2, z);
      goal.add(post);
    };

    createPost(-CONFIG.goal.halfWidth, CONFIG.goal.frontZ);
    createPost(CONFIG.goal.halfWidth, CONFIG.goal.frontZ);
    createPost(-CONFIG.goal.halfWidth, CONFIG.goal.backZ);
    createPost(CONFIG.goal.halfWidth, CONFIG.goal.backZ);

    const crossbar = new THREE.Mesh(
      new THREE.BoxGeometry(CONFIG.goal.width + 0.16, postThickness, postThickness),
      postMaterial
    );
    crossbar.castShadow = true;
    crossbar.position.set(0, CONFIG.goal.height, CONFIG.goal.frontZ);
    goal.add(crossbar);

    const backCrossbar = crossbar.clone();
    backCrossbar.position.z = CONFIG.goal.backZ;
    goal.add(backCrossbar);

    const sideLength = CONFIG.goal.depth;
    const sideGeom = new THREE.BoxGeometry(postThickness, postThickness, sideLength);
    const sideTopLeft = new THREE.Mesh(sideGeom, postMaterial);
    sideTopLeft.position.set(-CONFIG.goal.halfWidth, CONFIG.goal.height, CONFIG.goal.frontZ - sideLength / 2);
    const sideTopRight = sideTopLeft.clone();
    sideTopRight.position.x = CONFIG.goal.halfWidth;
    const sideBottomLeft = new THREE.Mesh(sideGeom, postMaterial);
    sideBottomLeft.position.set(-CONFIG.goal.halfWidth, 0.04, CONFIG.goal.frontZ - sideLength / 2);
    const sideBottomRight = sideBottomLeft.clone();
    sideBottomRight.position.x = CONFIG.goal.halfWidth;
    [sideTopLeft, sideTopRight, sideBottomLeft, sideBottomRight].forEach((mesh) => {
      mesh.castShadow = true;
      goal.add(mesh);
    });

    const netMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.25,
      wireframe: true,
      side: THREE.DoubleSide,
    });

    const backNet = new THREE.Mesh(new THREE.PlaneGeometry(CONFIG.goal.width, CONFIG.goal.height), netMaterial);
    backNet.position.set(0, CONFIG.goal.height / 2, CONFIG.goal.frontZ - CONFIG.goal.depth / 2);
    goal.add(backNet);

    const bottomNet = new THREE.Mesh(new THREE.PlaneGeometry(CONFIG.goal.width, CONFIG.goal.depth), netMaterial);
    bottomNet.rotation.x = -Math.PI / 2;
    bottomNet.position.set(0, 0.02, CONFIG.goal.frontZ - CONFIG.goal.depth / 2);
    goal.add(bottomNet);

    const leftNet = new THREE.Mesh(new THREE.PlaneGeometry(CONFIG.goal.depth, CONFIG.goal.height), netMaterial);
    leftNet.rotation.y = Math.PI / 2;
    leftNet.position.set(-CONFIG.goal.halfWidth, CONFIG.goal.height / 2, CONFIG.goal.frontZ - CONFIG.goal.depth / 2);
    const rightNet = leftNet.clone();
    rightNet.position.x = CONFIG.goal.halfWidth;
    goal.add(leftNet, rightNet);

    this.scene.add(goal);
    this.goalGroup = goal;
  }

  buildBall() {
    this.ball = new THREE.Mesh(
      new THREE.SphereGeometry(CONFIG.ball.radius, 16, 16),
      new THREE.MeshPhongMaterial({ color: 0xffffff, shininess: 100 })
    );
    this.ball.castShadow = true;
    this.scene.add(this.ball);

    const trailPositions = new Float32Array(CONFIG.ball.trailLength * 3);
    const trailColors = new Float32Array(CONFIG.ball.trailLength * 3);
    for (let i = 0; i < CONFIG.ball.trailLength; i += 1) {
      const brightness = 1 - i / CONFIG.ball.trailLength;
      trailColors[i * 3] = brightness;
      trailColors[i * 3 + 1] = brightness;
      trailColors[i * 3 + 2] = brightness;
    }
    this.ballTrailGeometry = new THREE.BufferGeometry();
    this.ballTrailGeometry.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
    this.ballTrailGeometry.setAttribute('color', new THREE.BufferAttribute(trailColors, 3));
    this.ballTrail = new THREE.Points(
      this.ballTrailGeometry,
      new THREE.PointsMaterial({ size: 0.18, vertexColors: true, transparent: true, opacity: 0.55, sizeAttenuation: true })
    );
    this.scene.add(this.ballTrail);
  }

  buildGoalkeeper() {
    const material = new THREE.MeshPhongMaterial({ color: CONFIG.goalkeeper.color });
    const helmetMaterial = new THREE.MeshPhongMaterial({ color: CONFIG.goalkeeper.helmetColor });
    const group = new THREE.Group();

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.0, 0.25), material);
    body.position.y = 0.7;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 16), new THREE.MeshPhongMaterial({ color: 0xfff2bf }));
    head.position.y = 1.55;
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 16), helmetMaterial);
    helmet.position.y = 1.55;
    const leftPad = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.7, 0.2), material);
    leftPad.position.set(-0.2, 0.2, 0.02);
    const rightPad = leftPad.clone();
    rightPad.position.x = 0.2;
    const leftGlove = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.6, 0.18), material);
    leftGlove.position.set(-0.45, 0.85, 0.02);
    const rightGlove = leftGlove.clone();
    rightGlove.position.x = 0.45;

    [body, head, helmet, leftPad, rightPad, leftGlove, rightGlove].forEach((mesh) => {
      mesh.castShadow = true;
      group.add(mesh);
    });

    group.position.set(
      CONFIG.goalkeeper.position.x,
      CONFIG.goalkeeper.position.y,
      CONFIG.goalkeeper.position.z
    );
    group.userData.diveState = 'center';

    this.scene.add(group);
    this.goalkeeper = group;
  }

  buildStadium() {
    const standMaterial = new THREE.MeshLambertMaterial({ color: 0x73777f });
    const stands = [
      { size: [24, 12, 5], position: [0, 6, -22] },
      { size: [5, 10, 32], position: [-16, 5, -8] },
      { size: [5, 10, 32], position: [16, 5, -8] },
      { size: [24, 10, 4], position: [0, 5, 12] },
    ];

    stands.forEach(({ size, position }) => {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(...size), standMaterial);
      stand.position.set(...position);
      stand.receiveShadow = true;
      this.scene.add(stand);
    });

    const tunnel = new THREE.Mesh(
      new THREE.BoxGeometry(6, 4, 4),
      new THREE.MeshLambertMaterial({ color: 0x474c52 })
    );
    tunnel.position.set(0, 2, 14.5);
    this.scene.add(tunnel);

    this.crowdManager = new CrowdManager(this.scene);
    this.crowdManager.init();
    this.buildPlayers();
  }

  clearLights() {
    this.lights.forEach((light) => this.scene.remove(light));
    this.lights = [];
  }

  setStadium(preset) {
    const key = CONFIG.stadiumPresets[preset] ? preset : 'day';
    const config = CONFIG.stadiumPresets[key];
    this.clearLights();
    this.scene.background = new THREE.Color(config.background);
    this.scene.fog.color = new THREE.Color(config.background);

    const ambient = new THREE.AmbientLight(0xffffff, config.ambient);
    this.scene.add(ambient);
    this.lights.push(ambient);

    if (key === 'day') {
      const dir = new THREE.DirectionalLight(0xffffff, config.directional);
      dir.position.set(10, 20, 10);
      dir.castShadow = true;
      dir.shadow.mapSize.set(2048, 2048);
      dir.shadow.camera.left = -25;
      dir.shadow.camera.right = 25;
      dir.shadow.camera.top = 25;
      dir.shadow.camera.bottom = -25;
      this.scene.add(dir);
      this.lights.push(dir);
    }

    if (key === 'night') {
      const floodPositions = [
        [-12, 10, 8],
        [12, 10, 8],
        [-12, 10, -22],
        [12, 10, -22],
      ];
      floodPositions.forEach((position) => {
        const light = new THREE.PointLight(0xf4f0d8, config.floodlights, 65, 2);
        light.position.set(...position);
        this.scene.add(light);
        this.lights.push(light);
      });
    }

    if (key === 'indoor') {
      const overheadPositions = [
        [-8, 12, -10],
        [0, 12, -10],
        [8, 12, -10],
      ];
      overheadPositions.forEach((position) => {
        const light = new THREE.PointLight(0xffffff, config.overhead, 50, 2);
        light.position.set(...position);
        this.scene.add(light);
        this.lights.push(light);
      });
    }
  }

  setCamera(view) {
    this.activeView = view;
    this.activeCamera = this.cameras[view] || this.cameras.shooter;
    if (view !== 'replay') {
      const config = CONFIG.cameras[view] || CONFIG.cameras.shooter;
      this.activeCamera.position.set(...config.position);
      this.activeCamera.lookAt(...config.lookAt);
    } else {
      this.replayOrbitTime = 0;
    }
  }

  updateTrail(position) {
    this.ballTrailHistory.unshift(position.clone());
    this.ballTrailHistory = this.ballTrailHistory.slice(0, CONFIG.ball.trailLength);
    const positions = this.ballTrailGeometry.attributes.position.array;

    for (let i = 0; i < CONFIG.ball.trailLength; i += 1) {
      const point = this.ballTrailHistory[i] || position;
      positions[i * 3] = point.x;
      positions[i * 3 + 1] = point.y;
      positions[i * 3 + 2] = point.z;
    }
    this.ballTrailGeometry.attributes.position.needsUpdate = true;
  }

  mapBallProgress(progress, shotParams) {
    if (!shotParams.hasAnticipation) {
      return progress;
    }

    if (progress < 0.12) {
      return THREE.MathUtils.lerp(0, 0.06, progress / 0.12);
    }
    if (progress < 0.42) {
      return 0.06;
    }
    return THREE.MathUtils.lerp(0.06, 1, (progress - 0.42) / 0.58);
  }

  animateBall(progress, shotParams) {
    const mapped = THREE.MathUtils.clamp(this.mapBallProgress(progress, shotParams), 0, 1);
    const x = shotParams.startX + (shotParams.endX - shotParams.startX) * mapped + shotParams.curl * Math.sin(mapped * Math.PI);
    const y = shotParams.startY + (shotParams.endY - shotParams.startY) * mapped + shotParams.maxHeight * Math.sin(mapped * Math.PI);
    const z = shotParams.startZ + (shotParams.endZ - shotParams.startZ) * mapped;
    this.ball.position.set(x, y, z);
    this.updateTrail(this.ball.position);
  }

  animateGoalkeeper(action = 'center', progress = 0) {
    const t = easeOutCubic(THREE.MathUtils.clamp(progress, 0, 1));
    this.goalkeeper.position.set(
      CONFIG.goalkeeper.position.x,
      CONFIG.goalkeeper.position.y,
      CONFIG.goalkeeper.position.z
    );
    this.goalkeeper.rotation.set(0, 0, 0);
    this.goalkeeper.userData.diveState = action;

    if (action === 'left') {
      this.goalkeeper.position.x -= CONFIG.goalkeeper.diveDistance * t;
      this.goalkeeper.position.y += 0.15 * t;
      this.goalkeeper.rotation.z = 0.68 * t;
      this.goalkeeper.rotation.y = 0.15 * t;
    } else if (action === 'right') {
      this.goalkeeper.position.x += CONFIG.goalkeeper.diveDistance * t;
      this.goalkeeper.position.y += 0.15 * t;
      this.goalkeeper.rotation.z = -0.68 * t;
      this.goalkeeper.rotation.y = -0.15 * t;
    }
  }

  animateCrowd(time) {
    this.crowdManager?.animate(time);
  }

  spawnGoalParticles(position) {
    const geometry = new THREE.PlaneGeometry(0.14, 0.14);
    for (let i = 0; i < CONFIG.particles.count; i += 1) {
      const material = new THREE.MeshBasicMaterial({
        color: [0xffd700, 0xff8f00, 0x00e5ff][i % 3],
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
      });
      const particle = new THREE.Mesh(geometry, material);
      particle.position.copy(position);
      particle.userData.velocity = new THREE.Vector3(
        (Math.random() - 0.5) * 4,
        Math.random() * 3.2,
        (Math.random() - 0.5) * 2.5
      );
      particle.userData.life = CONFIG.particles.life;
      this.scene.add(particle);
      this.particleMeshes.push(particle);
    }
  }

  updateEffects(deltaTime, time) {
    this.animateCrowd(time);

    if (this.activeView === 'replay') {
      this.replayOrbitTime += deltaTime * 0.45;
      const radius = 8;
      const x = Math.cos(this.replayOrbitTime) * radius;
      const z = -12 + Math.sin(this.replayOrbitTime) * 4.2;
      this.activeCamera.position.set(x, 3, z);
      this.activeCamera.lookAt(0, 1, -12);
    }

    this.particleMeshes = this.particleMeshes.filter((particle) => {
      particle.userData.life -= deltaTime;
      if (particle.userData.life <= 0) {
        this.scene.remove(particle);
        particle.material.dispose();
        return false;
      }
      particle.position.addScaledVector(particle.userData.velocity, deltaTime);
      particle.userData.velocity.y -= 4 * deltaTime;
      particle.material.opacity = Math.max(0, particle.userData.life / CONFIG.particles.life);
      return true;
    });
  }

  getBallPosition() {
    return this.ball.position.clone();
  }

  resetPositions() {
    const { x, y, z } = CONFIG.ball.start;
    this.ball.position.set(x, y, z);
    this.ballTrailHistory = Array.from({ length: CONFIG.ball.trailLength }, () => new THREE.Vector3(x, y, z));
    this.updateTrail(this.ball.position);
    this.animateGoalkeeper('center', 0);
    this.particleMeshes.forEach((particle) => {
      this.scene.remove(particle);
      particle.material.dispose();
    });
    this.particleMeshes = [];
    this.resetCornerPlayers();
  }

  // ── Player figures ────────────────────────────────────────────────────────

  createPlayerFigure(kitColor, x, y, z, name) {
    const kitMat = new THREE.MeshPhongMaterial({ color: kitColor });
    const skinMat = new THREE.MeshPhongMaterial({ color: 0xffd5a8 });
    const stickMat = new THREE.MeshPhongMaterial({ color: 0x3d1f00 });
    const group = new THREE.Group();

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.65, 0.2), kitMat);
    torso.position.y = 0.85;
    torso.castShadow = true;
    group.add(torso);

    // Head
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), skinMat);
    head.position.y = 1.5;
    head.castShadow = true;
    group.add(head);

    // Legs
    const legGeo = new THREE.BoxGeometry(0.15, 0.52, 0.14);
    [-0.11, 0.11].forEach((lx) => {
      const leg = new THREE.Mesh(legGeo, kitMat);
      leg.position.set(lx, 0.27, 0);
      leg.castShadow = true;
      group.add(leg);
    });

    // Arms
    const armGeo = new THREE.BoxGeometry(0.12, 0.44, 0.12);
    [-0.27, 0.27].forEach((ax) => {
      const arm = new THREE.Mesh(armGeo, kitMat);
      arm.position.set(ax, 0.82, 0);
      arm.castShadow = true;
      group.add(arm);
    });

    // Hockey stick (held at right side)
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.88, 6), stickMat);
    stick.rotation.z = 0.38;
    stick.position.set(0.36, 0.46, 0.08);
    group.add(stick);

    group.position.set(x, y, z);
    group.name = name;
    this.scene.add(group);
    return group;
  }

  buildPlayers() {
    const attackerColor = 0x1a5fb4; // deep blue
    const defenderColor = 0xf0f0f0; // white

    // Injector on the backline, right side
    const ip = CONFIG.corner.injectorPos;
    this.injector = this.createPlayerFigure(attackerColor, ip.x, ip.y, ip.z, 'injector');
    // Face toward stopper (pitch center)
    this.injector.rotation.y = Math.atan2(ip.x, Math.abs(ip.z - CONFIG.corner.stopperPos.z));

    // Stopper at the top of the D
    const sp = CONFIG.corner.stopperPos;
    this.stopper = this.createPlayerFigure(attackerColor, sp.x, sp.y, sp.z, 'stopper');
    // Face toward goal
    this.stopper.rotation.y = Math.PI;

    // Four field defenders starting behind the goal
    this.defenders = CONFIG.corner.defenderStart.map((pos, i) => {
      const d = this.createPlayerFigure(defenderColor, pos.x, 0, pos.z, `defender${i}`);
      // Face outward toward the shooter
      d.rotation.y = 0;
      return d;
    });
  }

  animateInjection(progress) {
    const t = THREE.MathUtils.clamp(progress, 0, 1);
    const ip = CONFIG.corner.injectorPos;
    const sp = CONFIG.corner.stopperPos;
    // Ball travels on the ground from injector to stopper with a gentle roll
    const x = ip.x + (sp.x - ip.x) * t;
    const z = ip.z + (sp.z - ip.z) * t;
    // Slight bounce to sell the ground pass
    const y = CONFIG.ball.start.y + Math.sin(t * Math.PI * 4) * 0.04;
    this.ball.position.set(x, y, z);
    this.updateTrail(this.ball.position);
  }

  animateDefenderRush(progress) {
    const t = easeOutCubic(THREE.MathUtils.clamp(progress, 0, 1));
    this.defenders.forEach((defender, i) => {
      const start = CONFIG.corner.defenderStart[i];
      const end = CONFIG.corner.defenderEnd[i];
      const x = start.x + (end.x - start.x) * t;
      const z = start.z + (end.z - start.z) * t;
      defender.position.set(x, 0, z);
      // Lean forward while sprinting, upright when stopped
      defender.rotation.x = t < 0.95 ? -0.18 * (1 - t) : 0;
    });
  }

  animateStopTrap(progress) {
    const t = THREE.MathUtils.clamp(progress, 0, 1);
    // Settling bounce at the stopper position (decays quickly)
    const decay = Math.max(0, 1 - t * 2.2);
    const bounce = Math.sin(t * Math.PI * 3.5) * 0.14 * decay;
    const { x, y, z } = CONFIG.ball.start;
    this.ball.position.set(x, y + bounce, z);
    this.updateTrail(this.ball.position);

    // Stopper bends to trap the ball at the start, straightens up
    this.stopper.rotation.x = -0.3 * Math.max(0, 1 - t * 3);
  }

  resetCornerPlayers() {
    if (!this.injector) return;
    const ip = CONFIG.corner.injectorPos;
    this.injector.position.set(ip.x, ip.y, ip.z);
    this.injector.rotation.set(0, Math.atan2(ip.x, Math.abs(ip.z - CONFIG.corner.stopperPos.z)), 0);

    const sp = CONFIG.corner.stopperPos;
    this.stopper.position.set(sp.x, sp.y, sp.z);
    this.stopper.rotation.set(0, Math.PI, 0);

    CONFIG.corner.defenderStart.forEach((pos, i) => {
      this.defenders[i].position.set(pos.x, 0, pos.z);
      this.defenders[i].rotation.set(0, 0, 0);
    });
  }

  render() {
    this.renderer.render(this.scene, this.activeCamera);
  }
}
