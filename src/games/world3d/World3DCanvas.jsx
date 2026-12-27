import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  createEnvironmentLighting,
  applySeasonTheme,
  createSeasonalParticles3D,
  buildTerrainAndScenery,
  buildLandmarkBuilding,
  buildNpcAndTrigger,
  buildRoamingAmbientNpcs,
  createStylizedCharacter,
  disposeObject3D
} from './townBuilders3D';
import { createPaperDollAvatar, animatePaperDollLimbs } from './avatarBuilder3D';
import { DEFAULT_AVATAR_OUTFIT } from './avatarCatalog';
import { buildClassroomInterior } from './classroomBuilders3D';
import { buildHomeInterior } from './homeBuilders3D';
import { buildBookstoreInterior } from './bookstoreBuilders3D';
import { buildSupermarketInterior, createShoppingCartMesh } from './supermarketBuilders3D';
import { buildCinemaInterior, createPopcornBucketMesh } from './cinemaBuilders3D';
import { buildClinicInterior } from './clinicBuilders3D';
import { buildStationInterior } from './stationBuilders3D';
import { buildParkInterior } from './parkBuilders3D';
import { buildPlazaInterior } from './plazaBuilders3D';
import { buildSydneyOperaScene } from './sydneyBuilders3D';
import { buildLondonWestminsterScene } from './londonBuilders3D';
import { RemotePlayerPool } from './remotePlayers3D';
import { createOverheadQuestMarker, updateOverheadQuestMarker } from './questMarker3D';
import { buildTeacherFurnitureMesh } from './teacherFurnitureCatalog';
import {
  createTagDisguiseMesh,
  createGhostOverheadMarker,
  updateGhostOverheadMarker,
  createTagCountdownSprite,
  updateTagCountdownSprite,
  applyAvatarProtectionOpacity
} from './tagVisuals3D';

const IS_TOUCH_DEVICE =
  typeof window !== 'undefined' &&
  (Boolean(window.matchMedia?.('(pointer: coarse)')?.matches) ||
    ('ontouchstart' in window && window.innerWidth < 1024));

const toExitSpawn = (b) => ({
  x: b.exitSpawnPoint[0],
  z: b.exitSpawnPoint[1],
  yaw: b.exitYaw ?? 0,
  camYaw: Math.PI
});

/**
 * Reusable 3D Interactive World Canvas Engine (Three.js).
 * Supports both outdoor towns ('outdoor') and indoor rooms ('indoor'):
 * - 3rd-person chase orbit camera & 1st-person free-look camera
 * - Cinematic smooth camera focus during NPC dialogue
 * - Patrolling NPCs (e.g., Principal walking inside the classroom)
 * - Interactive seats (sitting pose at student desks) & clickable blackboards
 * - Outdoor <-> Indoor building entry and exit door mat transitions
 */
export const World3DCanvas = ({
  worldManifest,
  spawnOverride = null,
  locationsById,
  visitingTeacherLocationId,
  visitingTeacherId = 'mario',
  hasMetTeacherToday,
  isDark,
  season = 'summer',
  cameraMode = 'third',
  isDialogueOpen = false,
  activeLocationId = null,
  teleportRequest = null,
  standUpSignal = 0,
  seatDeniedSignal = 0,
  joystickRef,
  remotePlayers = [],
  myQuestStatus = 'none',
  avatarOutfit = DEFAULT_AVATAR_OUTFIT,
  isZh = true,
  placedFurniture = [],
  teacherBuildProp = null,
  inTagMode = false,
  tagState = null,
  tagSpeedMult = 1,
  isTagFrozen = false,
  isLocalGhost = false,
  localTagProtectedUntil = 0,
  activeDisguiseProp = null,
  localTagDisguise = null,
  activeChatBubbles = {},
  selfPlayerId = '',
  onTagDisguiseChange,
  onInteractVisitingTeacher,
  onPlaceFurniture,
  onRemoveFurniture,
  onNearestLocationChange,
  onInteractLocation,
  onEnterIndoor,
  onExitIndoor,
  onBlackboardSpeak,
  onHomePropInteract,
  onOpenQuestWall,
  onSeatChange,
  onPositionUpdate,
  onSceneLoadProgress,
  onSceneLoaded,
  hasShoppingCart = false,
  supermarketSeasonMonth = null,
  onToggleShoppingCart,
  hasCinemaTicket = false,
  hasPopcorn = false,
  onOpenCinemaTicketModal,
  onTicketRequiredBounce,
  jumpSignal = 0,
  remoteJumpEvent = null,
  onJump,
  hasJumpButton = false
}) => {
  const mountRef = useRef(null);
  const [projectedLabels, setProjectedLabels] = useState([]);
  const [projectedBubbles, setProjectedBubbles] = useState([]);
  const [nearestAction, setNearestAction] = useState(null); // { type: 'npc'|'enter'|'exit'|'seat', id, label }
  const isTouchDevice = IS_TOUCH_DEVICE;
  const labelElRefs = useRef({});
  const bubbleElRefs = useRef({});
  const lastLabelSigRef = useRef('');
  const lastBubbleSigRef = useRef('');
  const lastNearestSigRef = useRef('');
  const lastBounceToastAtRef = useRef(0);

  const isIndoor = worldManifest.sceneType === 'indoor';
  const remotePoolRef = useRef(null);
  const playerMeshRef = useRef(null);
  const furnitureGroupRef = useRef(null);
  const furnitureMeshesRef = useRef([]);
  const occupiedSeatsRef = useRef(new Set());

  const propsRef = useRef({});
  propsRef.current = {
    cameraMode,
    isDialogueOpen,
    activeLocationId,
    hasMetTeacherToday,
    teacherBuildProp,
    myQuestStatus,
    avatarOutfit,
    isZh,
    inTagMode,
    tagState,
    tagSpeedMult,
    isTagFrozen,
    isLocalGhost,
    localTagProtectedUntil,
    activeDisguiseProp,
    localTagDisguise,
    activeChatBubbles,
    selfPlayerId,
    onTagDisguiseChange,
    onInteractVisitingTeacher,
    onPlaceFurniture,
    onRemoveFurniture,
    onNearestLocationChange,
    onInteractLocation,
    onEnterIndoor,
    onExitIndoor,
    onBlackboardSpeak,
    onHomePropInteract,
    onOpenQuestWall,
    onSeatChange,
    onPositionUpdate,
    onSceneLoadProgress,
    onSceneLoaded,
    hasShoppingCart,
    onToggleShoppingCart,
    hasCinemaTicket,
    hasPopcorn,
    onOpenCinemaTicketModal,
    onTicketRequiredBounce,
    onJump
  };

  const envRefsRef = useRef(null);
  const sceneRef = useRef(null);
  const seasonalParticlesRef = useRef(null);
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;
  const seasonRef = useRef(season);
  seasonRef.current = season;

  const initialX = spawnOverride?.x ?? worldManifest.spawnPoint[0];
  const initialZ = spawnOverride?.z ?? worldManifest.spawnPoint[1];
  const initialCamYaw = spawnOverride?.camYaw ?? worldManifest.spawnYaw ?? 0;

  const playerStateRef = useRef({
    x: initialX,
    z: initialZ,
    yaw: spawnOverride?.yaw ?? Math.PI,
    camYaw: initialCamYaw,
    camPitch: worldManifest.defaultCamPitch ?? (isIndoor ? 0.36 : 0.34),
    camDistance: worldManifest.defaultCamDistance ?? ((worldManifest.indoorKind === 'supermarket' || worldManifest.indoorKind === 'cinema') ? 8.8 : isIndoor ? 6.2 : 9.5),
    walkPhase: 0,
    targetPoint: null, // { x, z, autoInteractLocationId?, autoEnterBuilding?, autoExitIndoor?, autoSeat? }
    nearestId: null,
    nearestSeat: null,
    seatedSeat: null
  });

  // Reset player spawn whenever worldManifest switches (outdoor <-> indoor)
  useEffect(() => {
    const st = playerStateRef.current;
    st.x = spawnOverride?.x ?? worldManifest.spawnPoint[0];
    st.z = spawnOverride?.z ?? worldManifest.spawnPoint[1];
    st.yaw = spawnOverride?.yaw ?? Math.PI;
    st.camYaw = spawnOverride?.camYaw ?? worldManifest.spawnYaw ?? 0;
    st.camPitch = worldManifest.defaultCamPitch ?? (worldManifest.sceneType === 'indoor' ? 0.36 : 0.34);
    st.camDistance = worldManifest.defaultCamDistance ?? ((worldManifest.indoorKind === 'supermarket' || worldManifest.indoorKind === 'cinema') ? 8.8 : worldManifest.sceneType === 'indoor' ? 6.2 : 9.5);
    st.targetPoint = null;
    st.nearestId = null;
    st.nearestSeat = null;
    st.seatedSeat = null;
    st.jumpStartedAt = 0;
    lastLabelSigRef.current = '';
    lastNearestSigRef.current = '';
    setProjectedLabels([]);
    setNearestAction(null);
    propsRef.current.onSeatChange?.(null);
  }, [worldManifest, spawnOverride]);

  // Stand up on explicit HUD button click
  useEffect(() => {
    if (standUpSignal > 0 && playerStateRef.current.seatedSeat) {
      playerStateRef.current.seatedSeat = null;
      propsRef.current.onSeatChange?.(null);
    }
  }, [standUpSignal]);

  useEffect(() => {
    if (seatDeniedSignal > 0 && playerStateRef.current.seatedSeat) {
      playerStateRef.current.seatedSeat = null;
      propsRef.current.onSeatChange?.(null);
    }
  }, [seatDeniedSignal]);

  useEffect(() => {
    if (!jumpSignal) return;
    const st = playerStateRef.current;
    if (st.seatedSeat || propsRef.current.isTagFrozen || propsRef.current.isDialogueOpen) return;
    const perfNow = performance.now();
    if (st.jumpStartedAt && perfNow - st.jumpStartedAt < 420) return;
    st.jumpStartedAt = perfNow;
    propsRef.current.onJump?.();
  }, [jumpSignal]);

  useEffect(() => {
    if (!remoteJumpEvent?.id) return;
    remotePoolRef.current?.triggerJump?.(remoteJumpEvent.id);
  }, [remoteJumpEvent]);

  // Day/Night & Seasonal reactive lighting + 3D falling sprites
  useEffect(() => {
    const hasSeasonalWeather = worldManifest.worldId === 'wutai' || Boolean(worldManifest.isOutdoorPark);
    const activeTownSeason = hasSeasonalWeather ? season : 'summer';
    if (envRefsRef.current && !worldManifest.customThemeLighting) {
      applySeasonTheme(envRefsRef.current, activeTownSeason, isDark);
    }
    if (sceneRef.current && hasSeasonalWeather) {
      if (seasonalParticlesRef.current && seasonalParticlesRef.current.season !== season) {
        seasonalParticlesRef.current.dispose();
        seasonalParticlesRef.current = null;
      }
      if (!seasonalParticlesRef.current && season !== 'summer') {
        seasonalParticlesRef.current = createSeasonalParticles3D(sceneRef.current, season, isTouchDevice);
      }
    }
  }, [isDark, season, worldManifest.worldId, worldManifest.isOutdoorPark, worldManifest.customThemeLighting, isTouchDevice]);

  // Swap local player paper-doll mesh when avatarOutfit changes
  useEffect(() => {
    const pMesh = playerMeshRef.current;
    if (!pMesh) return;
    if (pMesh.userData.doll) {
      pMesh.remove(pMesh.userData.doll);
    }
    const nextDoll = createPaperDollAvatar(avatarOutfit, {
      castShadow: !isTouchDevice,
      useShadowDisc: isTouchDevice
    });
    nextDoll.visible = !propsRef.current.localTagDisguise;
    pMesh.add(nextDoll);
    pMesh.userData.doll = nextDoll;
  }, [avatarOutfit]);

  // Swap local disguise 3D prop mesh when localTagDisguise toggles
  useEffect(() => {
    const pMesh = playerMeshRef.current;
    if (!pMesh) return;
    if (pMesh.userData.disguiseMesh) {
      pMesh.remove(pMesh.userData.disguiseMesh);
      pMesh.userData.disguiseMesh = null;
    }
    if (localTagDisguise) {
      const dMesh = createTagDisguiseMesh(localTagDisguise);
      pMesh.add(dMesh);
      pMesh.userData.disguiseMesh = dMesh;
      if (pMesh.userData.doll) pMesh.userData.doll.visible = false;
    } else if (pMesh.userData.doll) {
      pMesh.userData.doll.visible = true;
    }
  }, [localTagDisguise]);

  // Sync 30-player remote avatar pool & seat occupancy without recreating WebGL context
  useEffect(() => {
    const occ = new Set();
    remotePlayers.forEach((p) => {
      if (p.sceneId === worldManifest.worldId && p.seatId) {
        occ.add(p.seatId);
      }
    });
    occupiedSeatsRef.current = occ;
    if (remotePoolRef.current) {
      remotePoolRef.current.sync(remotePlayers, worldManifest.worldId, { inTagMode, tagState });
    }
  }, [remotePlayers, worldManifest.worldId, inTagMode, tagState]);

  // Sync teacher-placed white-listed furniture props
  useEffect(() => {
    const fGroup = furnitureGroupRef.current;
    if (!fGroup) return;
    while (fGroup.children.length > 0) {
      const child = fGroup.children[0];
      fGroup.remove(child);
      disposeObject3D(child);
    }
    const nextMeshes = [];
    placedFurniture
      .filter((item) => item.sceneId === worldManifest.worldId)
      .forEach((item) => {
        const meshGroup = buildTeacherFurnitureMesh(item);
        fGroup.add(meshGroup);
        meshGroup.traverse((obj) => {
          if (obj.isMesh) nextMeshes.push(obj);
        });
      });
    furnitureMeshesRef.current = nextMeshes;
  }, [placedFurniture, worldManifest.worldId]);

  // Quick Teleport (outdoor landmarks or 5-room 3D home rooms)
  useEffect(() => {
    if (!teleportRequest) return;
    if (worldManifest.indoorKind === 'home' && teleportRequest.roomId) {
      const rm = worldManifest.rooms?.find((r) => r.id === teleportRequest.roomId);
      if (!rm) return;
      const st = playerStateRef.current;
      st.seatedSeat = null;
      st.nearestId = null;
      st.nearestSeat = null;
      lastNearestSigRef.current = '';
      setNearestAction(null);
      st.x = rm.center[0];
      st.z = rm.center[1];
      st.targetPoint = null;
      return;
    }
    if (worldManifest.sceneType === 'indoor') return;
    const b = worldManifest.buildings?.find((item) => item.locationId === teleportRequest.locationId);
    if (!b) return;
    const [nx, nz] = b.npcPosition;
    const dirLen = Math.hypot(nx, nz) || 1;
    const px = nx - (nx / dirLen) * 2.3;
    const pz = nz - (nz / dirLen) * 2.3;
    const faceYaw = Math.atan2(nx - px, nz - pz);

    const st = playerStateRef.current;
    st.seatedSeat = null;
    st.nearestId = null;
    st.nearestSeat = null;
    lastNearestSigRef.current = '';
    setNearestAction(null);
    st.x = px;
    st.z = pz;
    st.yaw = faceYaw;
    st.camYaw = Math.atan2(-(nx - px), -(nz - pz));
    st.targetPoint = null;
  }, [teleportRequest, worldManifest]);

  const handleLabelClick = (lbl) => {
    const st = playerStateRef.current;
    st.seatedSeat = null;
    propsRef.current.onSeatChange?.(null);

    const tagOnly = Boolean(propsRef.current.inTagMode);
    if (tagOnly && lbl.actionType !== 'exit_indoor' && lbl.actionType !== 'enter_indoor') {
      return;
    }

    if (lbl.actionType === 'quest_wall') {
      propsRef.current.onOpenQuestWall?.();
      return;
    }

    if (lbl.actionType === 'visiting_teacher_indoor') {
      propsRef.current.onInteractVisitingTeacher?.();
      return;
    }

    if (lbl.actionType === 'home_room' && lbl.roomCenter) {
      st.targetPoint = { x: lbl.roomCenter[0], z: lbl.roomCenter[1] };
      return;
    }

    if (lbl.actionType === 'exit_indoor') {
      const ex = worldManifest.exitDoor;
      if (Math.hypot(st.x - ex.position[0], st.z - ex.position[1]) <= ex.triggerRadius + 0.5) {
        propsRef.current.onExitIndoor?.();
      } else {
        st.targetPoint = { x: ex.position[0], z: ex.position[1] - 0.8, autoExitIndoor: true };
      }
      return;
    }

    if (lbl.actionType === 'cart_station') {
      const cs = worldManifest.cartStation;
      if (cs && Math.hypot(st.x - cs.position[0], st.z - cs.position[1]) <= cs.triggerRadius + 0.5) {
        propsRef.current.onToggleShoppingCart?.();
      } else if (cs) {
        st.targetPoint = { x: cs.position[0], z: cs.position[1] + 1.0, autoToggleCart: true };
      }
      return;
    }

    if (lbl.actionType === 'exit_landmark') {
      const rp = worldManifest.returnPier;
      if (rp && Math.hypot(st.x - rp.position[0], st.z - rp.position[1]) <= rp.triggerRadius + 0.5) {
        propsRef.current.onExitIndoor?.();
      } else if (rp) {
        st.targetPoint = { x: rp.position[0], z: rp.position[1] - 0.6, autoExitIndoor: true };
      }
      return;
    }

    if (lbl.actionType === 'enter_indoor') {
      const b = worldManifest.buildings?.find((item) => item.locationId === lbl.id);
      if (!b) return;
      const dist = Math.hypot(st.x - b.npcPosition[0], st.z - b.npcPosition[1]);
      if (dist <= b.triggerRadius + 0.5) {
        propsRef.current.onEnterIndoor?.(b.indoorWorldId, toExitSpawn(b));
      } else {
        const dirLen = Math.hypot(b.npcPosition[0], b.npcPosition[1]) || 1;
        st.targetPoint = {
          x: b.npcPosition[0] - (b.npcPosition[0] / dirLen) * 1.9,
          z: b.npcPosition[1] - (b.npcPosition[1] / dirLen) * 1.9,
          autoEnterBuilding: b
        };
      }
      return;
    }

    if (lbl.actionType === 'principal_indoor') {
      if (worldManifest.indoorKind === 'cinema' && lbl.id === 'cinema') {
        propsRef.current.onOpenCinemaTicketModal?.();
      } else {
        propsRef.current.onInteractLocation?.(lbl.id);
      }
      return;
    }

    // Standard outdoor NPC walk & interact
    const b = worldManifest.buildings?.find((item) => item.locationId === lbl.id);
    if (!b) return;
    const distToNpc = Math.hypot(st.x - b.npcPosition[0], st.z - b.npcPosition[1]);
    if (distToNpc <= b.triggerRadius + 0.4) {
      propsRef.current.onInteractLocation?.(lbl.id);
      return;
    }
    const dirLen = Math.hypot(b.npcPosition[0], b.npcPosition[1]) || 1;
    st.targetPoint = {
      x: b.npcPosition[0] - (b.npcPosition[0] / dirLen) * 1.9,
      z: b.npcPosition[1] - (b.npcPosition[1] / dirLen) * 1.9,
      autoInteractLocationId: lbl.id
    };
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    const camera = new THREE.PerspectiveCamera(56, width / height, 0.1, worldManifest.cameraFar ?? 180);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isTouchDevice,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(
      isTouchDevice
        ? Math.min(window.devicePixelRatio || 1, 1.25)
        : Math.min(window.devicePixelRatio || 1, 1.5)
    );
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isTouchDevice;
    if (!isTouchDevice) {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    container.appendChild(renderer.domElement);

    const envRefs = createEnvironmentLighting(scene, isDarkRef.current);
    envRefsRef.current = envRefs;

    // Scene-specific geometry setup
    const circleColliders = [];
    const boxColliders = [];
    let clickableMeshes = [];
    const npcEntries = [];
    let totemCrown = null;
    let parkWindmill = null;
    let ambientCtx = null;
    let indoorCtx = null;
    let sydneyCtx = null;

    if (worldManifest.sceneType === 'indoor') {
      indoorCtx = worldManifest.indoorKind === 'home'
        ? buildHomeInterior(worldManifest, envRefs, isDarkRef.current)
        : worldManifest.indoorKind === 'bookstore'
        ? buildBookstoreInterior(worldManifest, envRefs, isDarkRef.current)
        : worldManifest.indoorKind === 'supermarket'
        ? buildSupermarketInterior(worldManifest, envRefs, isDarkRef.current, {
            seasonMonthOverride: supermarketSeasonMonth
          })
        : worldManifest.indoorKind === 'cinema'
        ? buildCinemaInterior(worldManifest, envRefs, isDarkRef.current)
        : worldManifest.indoorKind === 'clinic'
        ? buildClinicInterior(worldManifest, envRefs, isDarkRef.current)
        : worldManifest.indoorKind === 'station'
        ? buildStationInterior(worldManifest, envRefs, isDarkRef.current)
        : worldManifest.indoorKind === 'park'
        ? buildParkInterior(worldManifest, envRefs, isDarkRef.current)
        : worldManifest.indoorKind === 'plaza'
        ? buildPlazaInterior(worldManifest, envRefs, isDarkRef.current)
        : buildClassroomInterior(worldManifest, envRefs, isDarkRef.current, {
            showVisitingTeacher: Boolean(hasMetTeacherToday),
            visitingTeacherId
          });
      if (
        !hasMetTeacherToday &&
        visitingTeacherLocationId &&
        indoorCtx?.principal?.cfg?.locationId === visitingTeacherLocationId
      ) {
        const pPos = indoorCtx.principal.group.position;
        const dailyTeacherMesh = createStylizedCharacter({
          bodyColor: 0xf59e0b,
          headColor: 0xfef3c7,
          accentColor: 0xfef08a,
          hasHat: true,
          locationId: visitingTeacherLocationId
        });
        dailyTeacherMesh.position.set(pPos.x + 1.35, 0, pPos.z + 0.25);
        dailyTeacherMesh.rotation.y = indoorCtx.principal.group.rotation.y;
        indoorCtx.group.add(dailyTeacherMesh);
        dailyTeacherMesh.traverse((obj) => {
          if (obj.isMesh) indoorCtx.interactiveMeshes.push(obj);
        });
        indoorCtx.dailyTeacher = {
          group: dailyTeacherMesh,
          locationId: visitingTeacherLocationId,
          triggerRadius: Math.max(3.2, Number(indoorCtx.principal.cfg.triggerRadius) || 3.2)
        };
      }
      scene.add(indoorCtx.group);
      clickableMeshes = [...indoorCtx.groundTargets, ...indoorCtx.interactiveMeshes];
      boxColliders.push(...indoorCtx.boxColliders);
      if (worldManifest.isOutdoorPark) {
        applySeasonTheme(envRefs, seasonRef.current, isDarkRef.current);
        if (scene.fog && isDarkRef.current) {
          scene.fog.density = 0.0045;
        }
        seasonalParticlesRef.current = createSeasonalParticles3D(scene, seasonRef.current, isTouchDevice);
      }
    } else if (worldManifest.sceneType === 'glb_landmark') {
      propsRef.current.onSceneLoadProgress?.(5);
      const glbCallbacks = {
        onProgress: (pct) => propsRef.current.onSceneLoadProgress?.(pct),
        onLoaded: () => propsRef.current.onSceneLoaded?.(),
        onError: () => propsRef.current.onSceneLoaded?.()
      };
      sydneyCtx = worldManifest.landmarkKind === 'london_westminster'
        ? buildLondonWestminsterScene(worldManifest, envRefs, isDarkRef.current, { ...glbCallbacks, renderer, isTouch: isTouchDevice })
        : buildSydneyOperaScene(worldManifest, envRefs, isDarkRef.current, glbCallbacks);
      scene.add(sydneyCtx.group);
      clickableMeshes = [...sydneyCtx.groundTargets];
      boxColliders.push(...sydneyCtx.boxColliders);
    } else {
      const { group: terrainGroup, groundTargets, totemCrown: crown } = buildTerrainAndScenery(worldManifest, envRefs);
      totemCrown = crown;
      scene.add(terrainGroup);
      clickableMeshes.push(...groundTargets);

      worldManifest.buildings.forEach((b) => {
        const { building: buildingMesh, parkWindmill: windmill } = buildLandmarkBuilding(b, envRefs);
        if (windmill) parkWindmill = windmill;
        scene.add(buildingMesh);
        buildingMesh.traverse((obj) => {
          if (obj.isMesh) clickableMeshes.push(obj);
        });

        const isTeacherHere = Boolean(b.locationId === visitingTeacherLocationId && !hasMetTeacherToday);
        const { group: npcGroup, ring, npcMesh, teacherMesh } = buildNpcAndTrigger(b, isTeacherHere);
        scene.add(npcGroup);
        npcGroup.traverse((obj) => {
          if (obj.isMesh) clickableMeshes.push(obj);
        });

        npcEntries.push({ cfg: b, npcGroup, ring, npcMesh, teacherMesh, isTeacherHere });

        const [bw, , bd] = b.size;
        circleColliders.push({ x: b.position[0], z: b.position[1], radius: Math.max(bw, bd) * 0.56 });
      });

      // Pure client-side roaming villagers & cats/dogs (no nameplates, no dialogue, zero network)
      ambientCtx = buildRoamingAmbientNpcs();
      scene.add(ambientCtx.group);

      if (worldManifest.worldId === 'wutai') {
        applySeasonTheme(envRefs, seasonRef.current, isDarkRef.current);
        seasonalParticlesRef.current = createSeasonalParticles3D(scene, seasonRef.current, isTouchDevice);
      }
    }

    // Player Avatar (Paper-Doll 3D Engine) + Overhead Markers
    const playerMesh = new THREE.Group();
    const playerDoll = createPaperDollAvatar(propsRef.current.avatarOutfit, {
      castShadow: !isTouchDevice,
      useShadowDisc: isTouchDevice
    });
    const localQuestMarker = createOverheadQuestMarker();
    const localGhostMarker = createGhostOverheadMarker();
    const localCountdownSprite = createTagCountdownSprite();
    playerMesh.add(playerDoll, localQuestMarker.root, localGhostMarker.root, localCountdownSprite.sprite);
    playerMesh.userData.doll = playerDoll;
    if (propsRef.current.localTagDisguise) {
      const initDisguise = createTagDisguiseMesh(propsRef.current.localTagDisguise);
      playerMesh.add(initDisguise);
      playerMesh.userData.disguiseMesh = initDisguise;
      playerDoll.visible = false;
    }
    playerMeshRef.current = playerMesh;
    scene.add(playerMesh);

    const cartMesh = worldManifest.indoorKind === 'supermarket' ? createShoppingCartMesh() : null;
    if (cartMesh) {
      cartMesh.visible = false;
      scene.add(cartMesh);
    }

    const popcornMesh = worldManifest.indoorKind === 'cinema' ? createPopcornBucketMesh() : null;
    if (popcornMesh) {
      popcornMesh.position.set(-0.34, 0.92, 0.28);
      popcornMesh.visible = false;
      playerMesh.add(popcornMesh);
    }

    // Remote Players & Teacher-Placed Furniture Groups
    const remotePool = new RemotePlayerPool(scene);
    remotePoolRef.current = remotePool;
    const furnitureGroup = new THREE.Group();
    scene.add(furnitureGroup);
    furnitureGroupRef.current = furnitureGroup;

    // Tap-to-move destination indicator ring
    const destRingGeo = new THREE.RingGeometry(0.32, 0.5, 24);
    destRingGeo.rotateX(-Math.PI / 2);
    const destRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide
    });
    const destRing = new THREE.Mesh(destRingGeo, destRingMat);
    destRing.visible = false;
    destRing.position.y = 0.08;
    scene.add(destRing);

    // Patrol state for indoor Principal & Visiting Teacher
    const patrolState = {
      wpIndex: 1,
      pauseLeft: 1.5,
      walkPhase: 0
    };
    const vtPatrolState = {
      wpIndex: 1,
      pauseLeft: 1.2,
      walkPhase: 0
    };
    let tagIdleSeconds = 0;
    let lastDisguiseSent = null;

    // Input state
    const keys = {};
    const raycaster = new THREE.Raycaster();
    let isDragging = false;
    let pointerDownPos = { x: 0, y: 0 };
    let lastPointerPos = { x: 0, y: 0 };
    let dragMovedDist = 0;

    let nearestHomeProp = null;

    const triggerContextualAction = () => {
      const st = playerStateRef.current;
      const tagOnly = Boolean(propsRef.current.inTagMode);
      if (worldManifest.sceneType === 'indoor') {
        const ex = worldManifest.exitDoor;
        if (Math.hypot(st.x - ex.position[0], st.z - ex.position[1]) <= ex.triggerRadius) {
          propsRef.current.onExitIndoor?.();
          return;
        }
        if (tagOnly) return;
        const cs = worldManifest.cartStation;
        if (cs && Math.hypot(st.x - cs.position[0], st.z - cs.position[1]) <= cs.triggerRadius) {
          propsRef.current.onToggleShoppingCart?.();
          return;
        }
        const tb = worldManifest.ticketBooth;
        if (tb && Math.hypot(st.x - tb.position[0], st.z - tb.position[1]) <= tb.triggerRadius) {
          propsRef.current.onOpenCinemaTicketModal?.();
          return;
        }
        if (nearestHomeProp) {
          propsRef.current.onHomePropInteract?.(nearestHomeProp);
          return;
        }
        if (st.nearestId === 'visiting_teacher') {
          propsRef.current.onInteractVisitingTeacher?.();
          return;
        }
        if (st.nearestId) {
          if (worldManifest.indoorKind === 'cinema' && st.nearestId === 'cinema') {
            propsRef.current.onOpenCinemaTicketModal?.();
          } else {
            propsRef.current.onInteractLocation?.(st.nearestId);
          }
          return;
        }
        if (st.nearestSeat && !st.seatedSeat) {
          st.seatedSeat = st.nearestSeat;
          st.targetPoint = null;
          propsRef.current.onSeatChange?.(st.nearestSeat);
        }
        return;
      }

      if (worldManifest.sceneType === 'glb_landmark') {
        const rp = worldManifest.returnPier;
        if (rp && Math.hypot(st.x - rp.position[0], st.z - rp.position[1]) <= rp.triggerRadius) {
          propsRef.current.onExitIndoor?.();
        }
        return;
      }

      if (st.nearestId) {
        const b = worldManifest.buildings.find((item) => item.locationId === st.nearestId);
        if (b?.indoorWorldId) {
          propsRef.current.onEnterIndoor?.(b.indoorWorldId, toExitSpawn(b));
        } else if (!tagOnly) {
          propsRef.current.onInteractLocation?.(st.nearestId);
        }
      }
    };

    const handleKeyDown = (e) => {
      const k = e.key.toLowerCase();
      keys[k] = true;
      if ((e.code === 'Space' || k === ' ') && !propsRef.current.isDialogueOpen) {
        const tag = String(e.target?.tagName || '').toUpperCase();
        if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable) return;
        e.preventDefault();
        const st = playerStateRef.current;
        if (st.seatedSeat || propsRef.current.isTagFrozen) return;
        const perfNow = performance.now();
        if (st.jumpStartedAt && perfNow - st.jumpStartedAt < 420) return;
        st.jumpStartedAt = perfNow;
        propsRef.current.onJump?.();
        return;
      }
      if ((k === 'e' || k === 'enter' || k === 'f') && !propsRef.current.isDialogueOpen) {
        if (k === 'f' && playerStateRef.current.nearestSeat && !playerStateRef.current.seatedSeat) {
          const seat = playerStateRef.current.nearestSeat;
          playerStateRef.current.seatedSeat = seat;
          playerStateRef.current.targetPoint = null;
          propsRef.current.onSeatChange?.(seat);
          return;
        }
        triggerContextualAction();
      }
    };

    const handleKeyUp = (e) => {
      keys[e.key.toLowerCase()] = false;
    };

    const handlePointerDown = (e) => {
      if (propsRef.current.isDialogueOpen) return;
      isDragging = true;
      dragMovedDist = 0;
      pointerDownPos = { x: e.clientX, y: e.clientY };
      lastPointerPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerMove = (e) => {
      if (!isDragging || propsRef.current.isDialogueOpen) return;
      const dx = e.clientX - lastPointerPos.x;
      const dy = e.clientY - lastPointerPos.y;
      dragMovedDist += Math.hypot(dx, dy);
      lastPointerPos = { x: e.clientX, y: e.clientY };

      const st = playerStateRef.current;
      st.camYaw -= dx * 0.006;
      const minPitch = propsRef.current.cameraMode === 'first'
        ? (worldManifest.minFirstPitch ?? -0.45)
        : (worldManifest.minThirdPitch ?? 0.14);
      const maxPitch = propsRef.current.cameraMode === 'first' ? 0.45 : (worldManifest.sceneType === 'indoor' ? 0.92 : 1.05);
      st.camPitch = THREE.MathUtils.clamp(st.camPitch + dy * 0.005, minPitch, maxPitch);
    };

    const handlePointerUp = (e) => {
      if (!isDragging) return;
      isDragging = false;
      if (propsRef.current.isDialogueOpen) return;

      if (dragMovedDist < 7 && Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) < 7) {
        const rect = renderer.domElement.getBoundingClientRect();
        const ndc = new THREE.Vector2(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          -((e.clientY - rect.top) / rect.height) * 2 + 1
        );
        raycaster.setFromCamera(ndc, camera);
        const allTargets = [...clickableMeshes, ...furnitureMeshesRef.current];
        const hits = raycaster.intersectObjects(allTargets, false);
        if (hits.length > 0) {
          const hit = hits[0];
          const ud = hit.object.userData || {};
          const tagOnly = Boolean(propsRef.current.inTagMode);

          if (ud.placedFurnitureId && propsRef.current.teacherBuildProp && !tagOnly) {
            propsRef.current.onRemoveFurniture?.(ud.placedFurnitureId);
            return;
          }

          if (ud.actionType === 'blackboard') {
            if (!tagOnly) propsRef.current.onBlackboardSpeak?.(ud.textEn);
            return;
          }

          if (ud.actionType === 'quest_wall') {
            if (!tagOnly) propsRef.current.onOpenQuestWall?.();
            return;
          }

          if (ud.actionType === 'visiting_teacher_indoor') {
            if (!tagOnly) propsRef.current.onInteractVisitingTeacher?.();
            return;
          }

          if (ud.actionType === 'home_prop' && ud.propData) {
            if (!tagOnly) propsRef.current.onHomePropInteract?.(ud.propData);
            return;
          }

          if (ud.actionType === 'exit_indoor') {
            const ex = worldManifest.exitDoor;
            if (Math.hypot(playerStateRef.current.x - ex.position[0], playerStateRef.current.z - ex.position[1]) <= ex.triggerRadius + 0.5) {
              propsRef.current.onExitIndoor?.();
            } else {
              playerStateRef.current.seatedSeat = null;
              propsRef.current.onSeatChange?.(null);
              playerStateRef.current.targetPoint = {
                x: ex.position[0],
                z: ex.position[1] - 0.8,
                autoExitIndoor: true
              };
            }
            return;
          }

          if (ud.actionType === 'cart_station') {
            const cs = worldManifest.cartStation;
            if (cs && Math.hypot(playerStateRef.current.x - cs.position[0], playerStateRef.current.z - cs.position[1]) <= cs.triggerRadius + 0.5) {
              propsRef.current.onToggleShoppingCart?.();
            } else if (cs) {
              playerStateRef.current.seatedSeat = null;
              propsRef.current.onSeatChange?.(null);
              playerStateRef.current.targetPoint = {
                x: cs.position[0],
                z: cs.position[1] + 1.0,
                autoToggleCart: true
              };
            }
            return;
          }

          if (ud.actionType === 'cinema_ticket') {
            const tb = worldManifest.ticketBooth;
            if (!tagOnly && tb && Math.hypot(playerStateRef.current.x - tb.position[0], playerStateRef.current.z - tb.position[1]) <= tb.triggerRadius + 0.5) {
              propsRef.current.onOpenCinemaTicketModal?.();
            } else if (!tagOnly && tb) {
              playerStateRef.current.seatedSeat = null;
              propsRef.current.onSeatChange?.(null);
              playerStateRef.current.targetPoint = {
                x: tb.position[0],
                z: tb.position[1] + 1.4,
                autoOpenCinemaTicket: true
              };
            }
            return;
          }

          const resolvedSeat = (ud.instancedSeatMap && typeof hit.instanceId === 'number')
            ? ud.instancedSeatMap[hit.instanceId]
            : (ud.seatId && indoorCtx ? indoorCtx.seats.find((s) => s.id === ud.seatId) : null);

          if (resolvedSeat && !tagOnly) {
            if (worldManifest.indoorKind === 'cinema' && !propsRef.current.hasCinemaTicket) {
              propsRef.current.onTicketRequiredBounce?.();
              return;
            }
            if (occupiedSeatsRef.current.has(resolvedSeat.id)) {
              return;
            }
            const st = playerStateRef.current;
            if (Math.hypot(st.x - resolvedSeat.position[0], st.z - resolvedSeat.position[1]) <= 2.4) {
              st.seatedSeat = resolvedSeat;
              st.targetPoint = null;
              propsRef.current.onSeatChange?.(resolvedSeat);
            } else {
              st.seatedSeat = null;
              propsRef.current.onSeatChange?.(null);
              st.targetPoint = {
                x: resolvedSeat.position[0],
                z: resolvedSeat.position[1] + 0.25,
                autoSeat: resolvedSeat
              };
            }
            return;
          }

          if (ud.locationId && !tagOnly) {
            if (worldManifest.sceneType === 'indoor') {
              propsRef.current.onInteractLocation?.(ud.locationId);
              return;
            }
            const b = worldManifest.buildings.find((item) => item.locationId === ud.locationId);
            if (b) {
              const dist = Math.hypot(
                playerStateRef.current.x - b.npcPosition[0],
                playerStateRef.current.z - b.npcPosition[1]
              );
              if (dist <= b.triggerRadius + 0.6) {
                if (b.indoorWorldId) {
                  propsRef.current.onEnterIndoor?.(b.indoorWorldId, toExitSpawn(b));
                } else {
                  propsRef.current.onInteractLocation?.(ud.locationId);
                }
              } else {
                const dirLen = Math.hypot(b.npcPosition[0], b.npcPosition[1]) || 1;
                playerStateRef.current.targetPoint = {
                  x: b.npcPosition[0] - (b.npcPosition[0] / dirLen) * 1.8,
                  z: b.npcPosition[1] - (b.npcPosition[1] / dirLen) * 1.8,
                  autoEnterBuilding: b.indoorWorldId ? b : null,
                  autoInteractLocationId: b.indoorWorldId ? null : ud.locationId
                };
              }
              return;
            }
          }

          if (ud.locationId && tagOnly && worldManifest.sceneType !== 'indoor') {
            const b = worldManifest.buildings.find((item) => item.locationId === ud.locationId);
            if (b?.indoorWorldId) {
              const dist = Math.hypot(
                playerStateRef.current.x - b.npcPosition[0],
                playerStateRef.current.z - b.npcPosition[1]
              );
              if (dist <= b.triggerRadius + 0.6) {
                propsRef.current.onEnterIndoor?.(b.indoorWorldId, toExitSpawn(b));
              } else {
                const dirLen = Math.hypot(b.npcPosition[0], b.npcPosition[1]) || 1;
                playerStateRef.current.targetPoint = {
                  x: b.npcPosition[0] - (b.npcPosition[0] / dirLen) * 1.8,
                  z: b.npcPosition[1] - (b.npcPosition[1] / dirLen) * 1.8,
                  autoEnterBuilding: b
                };
              }
              return;
            }
          }

          // Teacher Build Mode: click floor to place selected prop
          const pt = hit.point;
          if (propsRef.current.teacherBuildProp) {
            propsRef.current.onPlaceFurniture?.(propsRef.current.teacherBuildProp, worldManifest.worldId, pt.x, pt.z);
            return;
          }

          // Walk to clicked floor/ground point
          playerStateRef.current.seatedSeat = null;
          propsRef.current.onSeatChange?.(null);

          if (worldManifest.sceneType === 'indoor') {
            const hw = worldManifest.roomSize.width / 2 - 0.8;
            const hd = worldManifest.roomSize.depth / 2 - 0.8;
            playerStateRef.current.targetPoint = {
              x: THREE.MathUtils.clamp(pt.x, -hw, hw),
              z: THREE.MathUtils.clamp(pt.z, -hd, hd)
            };
          } else if (worldManifest.sceneType === 'glb_landmark' && worldManifest.walkBounds) {
            const wb = worldManifest.walkBounds;
            playerStateRef.current.targetPoint = {
              x: THREE.MathUtils.clamp(pt.x, wb.minX, wb.maxX),
              z: THREE.MathUtils.clamp(pt.z, wb.minZ, wb.maxZ)
            };
          } else {
            const r = Math.hypot(pt.x, pt.z);
            const maxR = worldManifest.worldRadius - 2;
            const scale = r > maxR ? maxR / r : 1;
            playerStateRef.current.targetPoint = {
              x: pt.x * scale,
              z: pt.z * scale
            };
          }
        }
      }
    };

    const handleWheel = (e) => {
      if (propsRef.current.cameraMode === 'first' || propsRef.current.isDialogueOpen) return;
      const st = playerStateRef.current;
      const minD = worldManifest.sceneType === 'indoor' ? 3.8 : 4.5;
      const maxD = worldManifest.isOutdoorPark
        ? 26
        : (worldManifest.indoorKind === 'supermarket' || worldManifest.indoorKind === 'cinema')
        ? 14.5
        : worldManifest.sceneType === 'indoor'
        ? 9.5
        : worldManifest.sceneType === 'glb_landmark'
        ? 26
        : 18;
      st.camDistance = THREE.MathUtils.clamp(st.camDistance + e.deltaY * 0.006, minD, maxD);
    };

    const handleResize = () => {
      if (!container) return;
      const nw = container.clientWidth || window.innerWidth;
      const nh = container.clientHeight || window.innerHeight;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('resize', handleResize);
    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    domEl.addEventListener('wheel', handleWheel, { passive: true });

    let animId = 0;
    let lastTime = performance.now();
    let labelFrameCounter = 0;
    const camTargetPos = new THREE.Vector3();
    const camLookAtPos = new THREE.Vector3();
    const initSt = playerStateRef.current;
    const initHoriz = Math.cos(initSt.camPitch) * initSt.camDistance;
    const initVert = Math.sin(initSt.camPitch) * initSt.camDistance + 1.5;
    const currentCamPos = new THREE.Vector3(
      initSt.x + Math.sin(initSt.camYaw) * initHoriz,
      initVert,
      initSt.z + Math.cos(initSt.camYaw) * initHoriz
    );
    const currentLookAt = new THREE.Vector3(initSt.x, 1.35, initSt.z);
    const projVec = new THREE.Vector3();
    let smoothGroundY = 0;

    const resolveCollisions = (nx, nz) => {
      let rx = nx;
      let rz = nz;
      const pad = 0.42;

      for (let i = 0; i < circleColliders.length; i++) {
        const c = circleColliders[i];
        const dx = rx - c.x;
        const dz = rz - c.z;
        const dist = Math.hypot(dx, dz);
        const minD = c.radius + 0.55;
        if (dist < minD && dist > 0.0001) {
          rx = c.x + (dx / dist) * minD;
          rz = c.z + (dz / dist) * minD;
        }
      }

      const resolveBoxList = (tx, tz, radiusPad) => {
        let outX = tx;
        let outZ = tz;
        for (let i = 0; i < boxColliders.length; i++) {
          const b = boxColliders[i];
          if (b.disabled) continue;
          const closestX = THREE.MathUtils.clamp(outX, b.minX, b.maxX);
          const closestZ = THREE.MathUtils.clamp(outZ, b.minZ, b.maxZ);
          const dx = outX - closestX;
          const dz = outZ - closestZ;
          const distSq = dx * dx + dz * dz;
          if (distSq < radiusPad * radiusPad) {
            if (distSq > 0.00001) {
              const dist = Math.sqrt(distSq);
              outX = closestX + (dx / dist) * radiusPad;
              outZ = closestZ + (dz / dist) * radiusPad;
            } else {
              outX = b.maxX + radiusPad;
            }
          }
        }
        return [outX, outZ];
      };

      [rx, rz] = resolveBoxList(rx, rz, pad);

      if (worldManifest.sceneType === 'indoor') {
        const hw = worldManifest.roomSize.width / 2 - 0.65;
        const hd = worldManifest.roomSize.depth / 2 - 0.65;
        if (propsRef.current.hasShoppingCart && worldManifest.indoorKind === 'supermarket') {
          const stYaw = playerStateRef.current.yaw;
          const cartDist = 0.90;
          const cx = rx + Math.sin(stYaw) * cartDist;
          const cz = rz + Math.cos(stYaw) * cartDist;
          const [rcx, rcz] = resolveBoxList(cx, cz, 0.44);
          rx += (rcx - cx);
          rz += (rcz - cz);
          const clampedCx = THREE.MathUtils.clamp(rx + Math.sin(stYaw) * cartDist, -hw, hw);
          const clampedCz = THREE.MathUtils.clamp(rz + Math.cos(stYaw) * cartDist, -hd, hd);
          rx += clampedCx - (rx + Math.sin(stYaw) * cartDist);
          rz += clampedCz - (rz + Math.cos(stYaw) * cartDist);
          [rx, rz] = resolveBoxList(rx, rz, pad);
        }
        if (worldManifest.indoorKind === 'cinema' && worldManifest.theaterGateZ != null && (propsRef.current.inTagMode || !propsRef.current.hasCinemaTicket)) {
          if (rz < worldManifest.theaterGateZ + 0.35) {
            rz = worldManifest.theaterGateZ + 0.55;
            playerStateRef.current.targetPoint = null;
            if (!propsRef.current.inTagMode) {
              const nowMs = Date.now();
              if (nowMs - lastBounceToastAtRef.current > 1800) {
                lastBounceToastAtRef.current = nowMs;
                propsRef.current.onTicketRequiredBounce?.();
              }
            }
          }
        }
        rx = THREE.MathUtils.clamp(rx, -hw, hw);
        rz = THREE.MathUtils.clamp(rz, -hd, hd);
      } else if (worldManifest.sceneType === 'glb_landmark' && worldManifest.walkBounds) {
        const wb = worldManifest.walkBounds;
        rx = THREE.MathUtils.clamp(rx, wb.minX, wb.maxX);
        rz = THREE.MathUtils.clamp(rz, wb.minZ, wb.maxZ);
      } else {
        const maxR = worldManifest.worldRadius - 1.5;
        const r = Math.hypot(rx, rz);
        if (r > maxR) {
          rx = (rx / r) * maxR;
          rz = (rz / r) * maxR;
        }
      }
      return [rx, rz];
    };

    const animate = (now) => {
      animId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const tSec = now * 0.001;

      const st = playerStateRef.current;
      const {
        cameraMode: mode,
        isDialogueOpen: inDialogue,
        activeLocationId: activeLoc,
        inTagMode: isTagActive,
        tagState: liveTagState,
        tagSpeedMult: liveTagSpeedMult,
        isTagFrozen: tagFrozen,
        isLocalGhost: localGhost,
        localTagProtectedUntil: localProtUntil,
        activeDisguiseProp: disguisePropCfg,
        localTagDisguise: curLocalDisguise
      } = propsRef.current;
      const wallNow = Date.now();

      // 1. Movement input
      let moveX = 0;
      let moveZ = 0;
      let isMoving = false;

      if (!inDialogue && !(isTagActive && tagFrozen)) {
        let forward = 0;
        let strafe = 0;
        if (keys['w'] || keys['arrowup']) forward += 1;
        if (keys['s'] || keys['arrowdown']) forward -= 1;
        if (keys['a'] || keys['arrowleft']) strafe -= 1;
        if (keys['d'] || keys['arrowright']) strafe += 1;

        const joy = joystickRef?.current;
        if (joy && (Math.abs(joy.x) > 0.05 || Math.abs(joy.y) > 0.05)) {
          strafe += joy.x;
          forward -= joy.y;
        }

        if (Math.abs(forward) > 0.05 || Math.abs(strafe) > 0.05) {
          st.targetPoint = null;
          if (st.seatedSeat) {
            st.seatedSeat = null;
            propsRef.current.onSeatChange?.(null);
          }
          const sinY = Math.sin(st.camYaw);
          const cosY = Math.cos(st.camYaw);
          moveX = (-sinY * forward) + (cosY * strafe);
          moveZ = (-cosY * forward) + (-sinY * strafe);
          const mag = Math.hypot(moveX, moveZ) || 1;
          const baseSpeed = worldManifest.sceneType === 'indoor' ? 5.0 : 7.0;
          const speed = isTagActive
            ? baseSpeed * (liveTagSpeedMult || 1) * Math.min(mag, 1)
            : (keys['shift'] ? baseSpeed * 1.45 : baseSpeed) * Math.min(mag, 1);
          moveX = (moveX / mag) * speed;
          moveZ = (moveZ / mag) * speed;
          isMoving = true;
        } else if (st.targetPoint) {
          const dx = st.targetPoint.x - st.x;
          const dz = st.targetPoint.z - st.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.45) {
            const tp = st.targetPoint;
            st.targetPoint = null;
            if (tp.autoExitIndoor) {
              propsRef.current.onExitIndoor?.();
            } else if (tp.autoToggleCart) {
              propsRef.current.onToggleShoppingCart?.();
            } else if (tp.autoOpenCinemaTicket) {
              propsRef.current.onOpenCinemaTicketModal?.();
            } else if (tp.autoEnterBuilding) {
              const b = tp.autoEnterBuilding;
              propsRef.current.onEnterIndoor?.(b.indoorWorldId, toExitSpawn(b));
            } else if (!isTagActive && tp.autoSeat) {
              if (!occupiedSeatsRef.current.has(tp.autoSeat.id)) {
                st.seatedSeat = tp.autoSeat;
                propsRef.current.onSeatChange?.(tp.autoSeat);
              }
            } else if (!isTagActive && tp.autoInteractLocationId) {
              propsRef.current.onInteractLocation?.(tp.autoInteractLocationId);
            }
          } else {
            const baseClickSpeed = worldManifest.sceneType === 'indoor' ? 5.0 : 7.0;
            const speed = isTagActive ? baseClickSpeed * (liveTagSpeedMult || 1) : baseClickSpeed;
            moveX = (dx / dist) * speed;
            moveZ = (dz / dist) * speed;
            isMoving = true;
          }
        }
      } else if (isTagActive && tagFrozen) {
        st.targetPoint = null;
      }

      if (isMoving) {
        const [rx, rz] = resolveCollisions(st.x + moveX * dt, st.z + moveZ * dt);
        st.x = rx;
        st.z = rz;
        const targetYaw = Math.atan2(moveX, moveZ);
        let diff = targetYaw - st.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        st.yaw += diff * Math.min(1, dt * 12);
        st.walkPhase += dt * 11;
      } else {
        st.walkPhase = 0;
      }

      // Auto-disguise after standing still 2s as a Tag runner; cancel immediately on move
      if (isTagActive && !localGhost && !tagFrozen && disguisePropCfg) {
        if (isMoving) {
          tagIdleSeconds = 0;
          if (curLocalDisguise || lastDisguiseSent) {
            lastDisguiseSent = null;
            propsRef.current.onTagDisguiseChange?.(null);
          }
        } else {
          tagIdleSeconds += dt;
          if (tagIdleSeconds >= 2.0 && curLocalDisguise !== disguisePropCfg && lastDisguiseSent !== disguisePropCfg) {
            lastDisguiseSent = disguisePropCfg;
            propsRef.current.onTagDisguiseChange?.(disguisePropCfg);
          }
        }
      } else {
        tagIdleSeconds = 0;
        if (lastDisguiseSent) lastDisguiseSent = null;
      }

      const targetGroundY = indoorCtx?.getGroundY ? indoorCtx.getGroundY(st.x, st.z) : 0;
      smoothGroundY += (targetGroundY - smoothGroundY) * Math.min(1, dt * 14);

      // Destination ring
      if (st.targetPoint && !inDialogue && !(isTagActive && tagFrozen)) {
        destRing.visible = true;
        const destY = indoorCtx?.getGroundY ? indoorCtx.getGroundY(st.targetPoint.x, st.targetPoint.z) : 0;
        destRing.position.set(st.targetPoint.x, destY + 0.08, st.targetPoint.z);
        const pulse = 0.85 + Math.sin(tSec * 6) * 0.2;
        destRing.scale.set(pulse, pulse, 1);
      } else {
        destRing.visible = false;
      }

      // Update player mesh (standing/walking vs seated at desk) & overhead markers
      playerMesh.visible = mode !== 'first';
      updateOverheadQuestMarker(localQuestMarker, isTagActive ? 'none' : propsRef.current.myQuestStatus, tSec);
      const activeDoll = playerMesh.userData.doll || playerMesh;
      const topH = activeDoll.userData?.limbs?.topHeight || 2.05;
      updateGhostOverheadMarker(localGhostMarker, Boolean(isTagActive && localGhost), tSec, topH + 0.72);

      let localCdText = '';
      if (isTagActive && liveTagState?.phase === 'countdown' && liveTagState.countdownEndsAt > wallNow) {
        localCdText = String(Math.min(3, Math.max(1, Math.ceil((liveTagState.countdownEndsAt - wallNow) / 1000))));
      } else if (isTagActive && localGhost && liveTagState?.ghostActiveSince === 0 && liveTagState?.ghostFreezeEndsAt > wallNow) {
        localCdText = String(Math.min(3, Math.max(1, Math.ceil((liveTagState.ghostFreezeEndsAt - wallNow) / 1000))));
      } else if (isTagActive && localProtUntil > wallNow) {
        localCdText = String(Math.min(3, Math.max(1, Math.ceil((localProtUntil - wallNow) / 1000))));
      }
      updateTagCountdownSprite(localCountdownSprite, localCdText, localGhost ? topH + 1.35 : topH + 0.85);
      applyAvatarProtectionOpacity(activeDoll, Boolean(isTagActive && localProtUntil > wallNow), tSec);

      if (st.seatedSeat && !curLocalDisguise) {
        st.jumpStartedAt = 0;
        const seatY = (st.seatedSeat.seatHeight ?? 0.45) - 0.69;
        playerMesh.position.set(st.seatedSeat.position[0], seatY, st.seatedSeat.position[1]);
        playerMesh.rotation.y = st.seatedSeat.yaw;
        animatePaperDollLimbs(activeDoll, { isSeated: true });
      } else {
        let localJumpY = 0;
        if (st.jumpStartedAt > 0) {
          const jumpElapsed = performance.now() - st.jumpStartedAt;
          const JUMP_DURATION_MS = 450;
          const JUMP_HEIGHT = 0.82;
          if (jumpElapsed < JUMP_DURATION_MS) {
            const p = jumpElapsed / JUMP_DURATION_MS;
            localJumpY = 4 * JUMP_HEIGHT * p * (1 - p);
          } else {
            st.jumpStartedAt = 0;
          }
        }
        playerMesh.position.set(st.x, smoothGroundY + localJumpY, st.z);
        playerMesh.rotation.y = st.yaw;
        if (!curLocalDisguise) {
          animatePaperDollLimbs(activeDoll, { isMoving: isMoving && localJumpY === 0, walkPhase: st.walkPhase, isSeated: false });
        }
      }

      if (popcornMesh) {
        popcornMesh.visible = Boolean(propsRef.current.hasPopcorn && !curLocalDisguise);
      }

      if (cartMesh) {
        const showCart = Boolean(propsRef.current.hasShoppingCart && !st.seatedSeat && !curLocalDisguise);
        cartMesh.visible = showCart;
        if (showCart) {
          cartMesh.position.set(st.x + Math.sin(st.yaw) * 0.90, 0, st.z + Math.cos(st.yaw) * 0.90);
          cartMesh.rotation.y = st.yaw;
          if (isMoving && Array.isArray(cartMesh.userData.wheels)) {
            cartMesh.userData.wheels.forEach((w) => { w.rotation.x += dt * 10; });
          }
        }
      }

      // 2. Scene-specific updates (Indoor Principal Patrol & Seats vs Outdoor NPCs)
      let nearestId = null;
      let nextNearestAction = null;

      if (worldManifest.sceneType === 'indoor' && indoorCtx) {
        indoorCtx.updateAnimation?.(tSec, dt, { x: st.x, z: st.z });
        let insidePrincipal = false;
        let p = null;
        if (indoorCtx.principal) {
          p = indoorCtx.principal;
          const pPos = p.group.position;
          const distToPrincipal = Math.hypot(st.x - pPos.x, st.z - pPos.z);
          insidePrincipal = distToPrincipal <= p.cfg.triggerRadius;

          if (insidePrincipal) {
            nearestId = p.cfg.locationId;
          }

          // Principal / Counter NPC patrol (stationary NPCs like Manager Leopard / Manager Bear stay at counter)
          const pLimbs = p.mesh?.userData?.limbs;
          if (p.stationary || !Array.isArray(p.cfg.waypoints)) {
            if (p.mesh && (inDialogue || distToPrincipal <= p.cfg.triggerRadius + 0.5)) {
              p.mesh.rotation.y = Math.atan2(st.x - pPos.x, st.z - pPos.z);
            }
          } else if (inDialogue || distToPrincipal <= 2.3) {
            const faceAngle = Math.atan2(st.x - pPos.x, st.z - pPos.z);
            p.mesh.rotation.y = faceAngle;
            if (pLimbs) {
              pLimbs.leftLeg.rotation.x = 0;
              pLimbs.rightLeg.rotation.x = 0;
              pLimbs.leftArm.rotation.x = 0;
              pLimbs.rightArm.rotation.x = 0;
            }
          } else if (patrolState.pauseLeft > 0) {
            patrolState.pauseLeft -= dt;
            if (pLimbs) {
              pLimbs.leftLeg.rotation.x = 0;
              pLimbs.rightLeg.rotation.x = 0;
              pLimbs.leftArm.rotation.x = 0;
              pLimbs.rightArm.rotation.x = 0;
            }
          } else {
            const wp = p.cfg.waypoints[patrolState.wpIndex];
            const dx = wp[0] - pPos.x;
            const dz = wp[1] - pPos.z;
            const dist = Math.hypot(dx, dz);
            if (dist < 0.2) {
              patrolState.pauseLeft = p.cfg.pauseSeconds;
              patrolState.wpIndex = (patrolState.wpIndex + 1) % p.cfg.waypoints.length;
            } else {
              const step = Math.min(dist, p.cfg.walkSpeed * dt);
              pPos.x += (dx / dist) * step;
              pPos.z += (dz / dist) * step;
              const targetYaw = Math.atan2(dx, dz);
              let diff = targetYaw - p.mesh.rotation.y;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              p.mesh.rotation.y += diff * Math.min(1, dt * 8);

              patrolState.walkPhase += dt * 7.5;
              if (pLimbs) {
                const sw = Math.sin(patrolState.walkPhase) * 0.45;
                pLimbs.leftLeg.rotation.x = sw;
                pLimbs.rightLeg.rotation.x = -sw;
                pLimbs.leftArm.rotation.x = -sw * 0.7;
                pLimbs.rightArm.rotation.x = sw * 0.7;
              }
            }
          }

          if (p.ring?.material) {
            p.ring.material.opacity = insidePrincipal ? 0.9 : 0.45 + Math.sin(tSec * 3) * 0.12;
          }
        }

        // Gentle idle breathing for indoor customers
        if (Array.isArray(indoorCtx.customers)) {
          indoorCtx.customers.forEach((cust) => {
            if (cust?.group) {
              cust.group.position.y = (cust.baseY ?? 0) + Math.sin(tSec * 1.8 + (cust.phase ?? 0)) * 0.025;
            }
          });
        }

        // Daily Visiting Teacher inside matching indoor building (before daily quest completed)
        let insideDailyTeacher = false;
        const dtNpc = indoorCtx.dailyTeacher;
        if (dtNpc?.group) {
          dtNpc.group.visible = !isTagActive && !propsRef.current.hasMetTeacherToday;
          if (dtNpc.group.visible) {
            dtNpc.group.position.y = Math.sin(tSec * 3.1) * 0.06;
            const dPos = dtNpc.group.position;
            const distToDt = Math.hypot(st.x - dPos.x, st.z - dPos.z);
            dtNpc.group.rotation.y = Math.atan2(st.x - dPos.x, st.z - dPos.z);
            insideDailyTeacher = distToDt <= dtNpc.triggerRadius;
            if (insideDailyTeacher && !insidePrincipal) {
              nearestId = dtNpc.locationId;
            }
          }
        }

        // Classroom Visiting Teacher patrolling (visible when not in Tag mode)
        let insideVisitingTeacher = false;
        let vt = null;
        if (indoorCtx.visitingTeacher) {
          vt = indoorCtx.visitingTeacher;
          vt.group.visible = !isTagActive;
          if (!isTagActive) {
            const vtPos = vt.group.position;
            const distToVt = Math.hypot(st.x - vtPos.x, st.z - vtPos.z);
            insideVisitingTeacher = distToVt <= vt.cfg.triggerRadius;
            if (insideVisitingTeacher && !insidePrincipal) {
              nearestId = 'visiting_teacher';
            }

            const vtLimbs = vt.mesh.userData.limbs;
            if (inDialogue || distToVt <= 2.3) {
              vt.mesh.rotation.y = Math.atan2(st.x - vtPos.x, st.z - vtPos.z);
              if (vtLimbs) {
                vtLimbs.leftLeg.rotation.x = 0;
                vtLimbs.rightLeg.rotation.x = 0;
                vtLimbs.leftArm.rotation.x = 0;
                vtLimbs.rightArm.rotation.x = 0;
              }
            } else if (vtPatrolState.pauseLeft > 0) {
              vtPatrolState.pauseLeft -= dt;
              if (vtLimbs) {
                vtLimbs.leftLeg.rotation.x = 0;
                vtLimbs.rightLeg.rotation.x = 0;
                vtLimbs.leftArm.rotation.x = 0;
                vtLimbs.rightArm.rotation.x = 0;
              }
            } else {
              const wp = vt.cfg.waypoints[vtPatrolState.wpIndex];
              const dx = wp[0] - vtPos.x;
              const dz = wp[1] - vtPos.z;
              const dist = Math.hypot(dx, dz);
              if (dist < 0.2) {
                vtPatrolState.pauseLeft = vt.cfg.pauseSeconds;
                vtPatrolState.wpIndex = (vtPatrolState.wpIndex + 1) % vt.cfg.waypoints.length;
              } else {
                const step = Math.min(dist, vt.cfg.walkSpeed * dt);
                vtPos.x += (dx / dist) * step;
                vtPos.z += (dz / dist) * step;
                const targetYaw = Math.atan2(dx, dz);
                let diff = targetYaw - vt.mesh.rotation.y;
                while (diff > Math.PI) diff -= Math.PI * 2;
                while (diff < -Math.PI) diff += Math.PI * 2;
                vt.mesh.rotation.y += diff * Math.min(1, dt * 8);
                vtPatrolState.walkPhase += dt * 7.2;
                if (vtLimbs) {
                  const sw = Math.sin(vtPatrolState.walkPhase) * 0.45;
                  vtLimbs.leftLeg.rotation.x = sw;
                  vtLimbs.rightLeg.rotation.x = -sw;
                  vtLimbs.leftArm.rotation.x = -sw * 0.7;
                  vtLimbs.rightArm.rotation.x = sw * 0.7;
                }
              }
            }
            vt.ring.material.opacity = insideVisitingTeacher ? 0.9 : 0.48 + Math.sin(tSec * 3.4) * 0.12;
          }
        }

        // Indoor interactive props proximity check
        nearestHomeProp = null;
        if (Array.isArray(worldManifest.interactiveProps)) {
          let bestPropDist = Infinity;
          worldManifest.interactiveProps.forEach((hp) => {
            const pd = Math.hypot(st.x - hp.pos[0], st.z - hp.pos[2]);
            if (pd <= 2.3 && pd < bestPropDist) {
              bestPropDist = pd;
              nearestHomeProp = hp;
            }
          });
        }

        // Check Exit Mat & Nearest Seat
        const ex = worldManifest.exitDoor;
        const distToExit = Math.hypot(st.x - ex.position[0], st.z - ex.position[1]);
        let closestSeat = null;
        let closestSeatDist = Infinity;
        if (!st.seatedSeat) {
          (indoorCtx.seats || []).forEach((seat) => {
            if (occupiedSeatsRef.current.has(seat.id)) return;
            const sd = Math.hypot(st.x - seat.position[0], st.z - seat.position[1]);
            if (sd <= 1.35 && sd < closestSeatDist) {
              closestSeatDist = sd;
              closestSeat = seat;
            }
          });
        }
        st.nearestSeat = closestSeat;

        const cs = worldManifest.cartStation;
        const nearCartStation = Boolean(cs && Math.hypot(st.x - cs.position[0], st.z - cs.position[1]) <= cs.triggerRadius);

        const zhUi = propsRef.current.isZh !== false;
        if (distToExit <= ex.triggerRadius) {
          nextNearestAction = {
            type: 'exit',
            label: zhUi ? (ex.labelZh || '走出室內回到小鎮') : (ex.labelEn || 'Exit to Town')
          };
        } else if (!isTagActive && insideVisitingTeacher && vt) {
          const vtLabel = visitingTeacherId === 'ibu' ? (zhUi ? '和外師 Ibu 買道具' : 'Talk to Teacher Ibu') : (zhUi ? '和外師 Mario 買道具' : 'Talk to Teacher Mario');
          nextNearestAction = { type: 'visiting_teacher', label: vtLabel };
        } else if (!isTagActive && insideDailyTeacher && dtNpc) {
          const dtLabel = visitingTeacherId === 'ibu'
            ? (zhUi ? '👨‍🏫 找外師 Ibu 對話' : '👩‍🏫 Talk to Teacher Ibu')
            : (zhUi ? '👨‍🏫 找外師 Mario 對話' : '👨‍🏫 Talk to Teacher Mario');
          nextNearestAction = { type: 'npc', id: dtNpc.locationId, label: dtLabel };
        } else if (!isTagActive && insidePrincipal && p) {
          if (p.cfg.isTicketCounter) {
            nextNearestAction = {
              type: 'cinema_ticket',
              label: zhUi ? '🎫 選片購票＆領爆米花' : '🎫 Free Tickets & Popcorn'
            };
          } else {
            const npcShortZh = (p.cfg.nameZh || '校長').replace(/\s*\([^)]*\)/, '');
            const npcShortEn = p.cfg.nameEn || 'Principal';
            nextNearestAction = {
              type: 'npc',
              id: p.cfg.locationId,
              label: zhUi ? `和 ${npcShortZh} 對話` : `Talk to ${npcShortEn}`
            };
          }
        } else if (!isTagActive && nearCartStation) {
          const pushing = Boolean(propsRef.current.hasShoppingCart);
          nextNearestAction = {
            type: 'cart_station',
            label: pushing
              ? (zhUi ? '🛒 歸還購物推車' : '🛒 Return Cart')
              : (zhUi ? '🛒 推購物推車' : '🛒 Push Cart')
          };
        } else if (!isTagActive && nearestHomeProp) {
          nextNearestAction = {
            type: 'home_prop',
            propData: nearestHomeProp,
            label: zhUi ? `${nearestHomeProp.icon} 互動：${nearestHomeProp.nameZh}` : `${nearestHomeProp.icon} ${nearestHomeProp.nameEn}`
          };
        } else if (!isTagActive && closestSeat) {
          nextNearestAction = {
            type: 'seat',
            seat: closestSeat,
            label: zhUi ? `坐下 (${closestSeat.label})` : `Sit (${closestSeat.labelEn || closestSeat.id})`
          };
        }
      } else if (worldManifest.sceneType === 'glb_landmark' && sydneyCtx) {
        sydneyCtx.update(dt, tSec, isDarkRef.current);
        const rp = worldManifest.returnPier;
        if (rp) {
          const distToPier = Math.hypot(st.x - rp.position[0], st.z - rp.position[1]);
          if (distToPier <= rp.triggerRadius) {
            const zhUi = propsRef.current.isZh !== false;
            nextNearestAction = {
              type: 'exit',
              label: zhUi ? '搭船返回霧臺小鎮' : 'Return to Wutai Town'
            };
          }
        }
      } else {
        // Outdoor NPCs & Building triggers
        let nearestDist = Infinity;
        npcEntries.forEach((entry, idx) => {
          const [nx, nz] = entry.cfg.npcPosition;
          const dist = Math.hypot(st.x - nx, st.z - nz);
          const inside = dist <= entry.cfg.triggerRadius;

          if (inside && dist < nearestDist) {
            nearestDist = dist;
            nearestId = entry.cfg.locationId;
          }

          entry.npcMesh.position.y = Math.sin(tSec * 2.4 + idx) * 0.05;
          if (entry.teacherMesh) {
            entry.teacherMesh.position.y = Math.sin(tSec * 3.1 + idx) * 0.08;
          }
          entry.ring.material.opacity = inside ? 0.9 : 0.42 + Math.sin(tSec * 3 + idx) * 0.12;
          const ringScale = inside ? 1.06 + Math.sin(tSec * 6) * 0.04 : 1.0;
          entry.ring.scale.set(ringScale, ringScale, 1);

          if (dist < 7.5) {
            const faceAngle = Math.atan2(st.x - nx, st.z - nz);
            entry.npcMesh.rotation.y = faceAngle;
            if (entry.teacherMesh) entry.teacherMesh.rotation.y = faceAngle;
          }
        });

        if (nearestId) {
          const zhUi = propsRef.current.isZh !== false;
          const b = worldManifest.buildings.find((item) => item.locationId === nearestId);
          const locMeta = locationsById[nearestId];
          const locTitle = zhUi ? (locMeta?.nameZh || nearestId) : (locMeta?.nameEn || nearestId);
          if (b?.indoorWorldId && (!isTagActive || b.allowInTag !== false)) {
            nextNearestAction = { type: 'enter', building: b, label: zhUi ? `走進 ${locTitle}` : `Enter ${locTitle}` };
          } else if (!isTagActive) {
            nextNearestAction = { type: 'npc', id: nearestId, label: zhUi ? `和 ${locTitle} 對話` : `Talk: ${locTitle}` };
          }
        }

        if (totemCrown) {
          totemCrown.rotation.y = tSec * 0.9;
          totemCrown.position.y = 3.55 + Math.sin(tSec * 2) * 0.12;
        }
        if (parkWindmill) {
          parkWindmill.rotation.z += dt * 1.45;
        }

        // Update pure client-side roaming villagers & cats/dogs
        if (ambientCtx?.entities) {
          ambientCtx.entities.forEach((ent) => {
            const targetWp = ent.waypoints[ent.wpIndex];
            const dx = targetWp[0] - ent.x;
            const dz = targetWp[1] - ent.z;
            const wpDist = Math.hypot(dx, dz);

            if (wpDist < 0.35) {
              ent.wpIndex = (ent.wpIndex + 1) % ent.waypoints.length;
            }

            const distToPlayer = Math.hypot(ent.x - st.x, ent.z - st.z);
            const isNearPause = distToPlayer < 2.2;
            let sideX = 0;
            let sideZ = 0;

            if (!isNearPause && wpDist > 0.001) {
              const dirX = dx / wpDist;
              const dirZ = dz / wpDist;
              // Step politely aside if player approaches within 4.2m
              if (distToPlayer < 4.2) {
                const awayX = ent.x - st.x;
                const awayZ = ent.z - st.z;
                const perpX = -dirZ;
                const perpZ = dirX;
                const sideSign = awayX * perpX + awayZ * perpZ >= 0 ? 1 : -1;
                const yieldStrength = (4.2 - distToPlayer) / 2.0;
                sideX = perpX * sideSign * yieldStrength * 0.65;
                sideZ = perpZ * sideSign * yieldStrength * 0.65;
              }

              const moveStep = Math.min(wpDist, ent.speed * dt);
              ent.x += dirX * moveStep + sideX * dt;
              ent.z += dirZ * moveStep + sideZ * dt;

              const targetYaw = Math.atan2(dirX, dirZ);
              let diff = targetYaw - ent.yaw;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              ent.yaw += diff * Math.min(1, dt * 8);
              ent.walkPhase += dt * (ent.kind === 'villager' ? 7.5 : 10.5);
            } else if (isNearPause) {
              // Gentle pause facing slightly toward player
              const faceYaw = Math.atan2(st.x - ent.x, st.z - ent.z);
              let diff = faceYaw - ent.yaw;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              ent.yaw += diff * Math.min(1, dt * 4);
            }

            ent.mesh.position.set(ent.x, 0, ent.z);
            ent.mesh.rotation.y = ent.yaw;

            if (ent.kind === 'villager' && ent.mesh.userData.limbs) {
              const sw = isNearPause ? 0 : Math.sin(ent.walkPhase) * 0.45;
              const { leftLeg, rightLeg, leftArm, rightArm } = ent.mesh.userData.limbs;
              leftLeg.rotation.x = sw;
              rightLeg.rotation.x = -sw;
              leftArm.rotation.x = -sw * 0.7;
              rightArm.rotation.x = sw * 0.7;
            } else if (ent.mesh.userData.animalParts) {
              const { fl, fr, bl, br, tail, isCat } = ent.mesh.userData.animalParts;
              const sw = isNearPause ? 0 : Math.sin(ent.walkPhase) * 0.42;
              fl.rotation.x = sw;
              br.rotation.x = sw;
              fr.rotation.x = -sw;
              bl.rotation.x = -sw;
              tail.rotation.z = Math.sin(tSec * (isCat ? 3.5 : 8.5) + ent.walkPhase) * (isCat ? 0.28 : 0.45);
            }
          });
        }
      }

      if (nearestId !== st.nearestId) {
        st.nearestId = nearestId;
        propsRef.current.onNearestLocationChange?.(nearestId);
      }

      // 3. Camera positioning
      if (inDialogue && activeLoc) {
        let nx = 0;
        let nz = 0;
        if (worldManifest.sceneType === 'indoor' && indoorCtx) {
          nx = indoorCtx.principal ? indoorCtx.principal.group.position.x : 0;
          nz = indoorCtx.principal ? indoorCtx.principal.group.position.z : 0;
        } else {
          const targetEntry = npcEntries.find((e) => e.cfg.locationId === activeLoc);
          if (targetEntry) {
            nx = targetEntry.cfg.npcPosition[0];
            nz = targetEntry.cfg.npcPosition[1];
          }
        }
        const midX = (st.x + nx) * 0.5;
        const midZ = (st.z + nz) * 0.5;
        const dx = st.x - nx;
        const dz = st.z - nz;
        const len = Math.hypot(dx, dz) || 1;
        const perpX = -dz / len;
        const perpZ = dx / len;
        camTargetPos.set(midX + perpX * 3.2 + (dx / len) * 1.2, 2.25, midZ + perpZ * 3.2 + (dz / len) * 1.2);
        camLookAtPos.set(nx, 1.35, nz);
      } else if (mode === 'first') {
        const playerBaseY = st.seatedSeat ? ((st.seatedSeat.seatHeight ?? 0.45) - 0.45) : smoothGroundY;
        const baseEye = (st.seatedSeat ? 1.22 : 1.65) + playerBaseY;
        const eyeY = baseEye + (isMoving ? Math.sin(st.walkPhase * 2) * 0.04 : 0);
        const px = st.seatedSeat ? st.seatedSeat.position[0] : st.x;
        const pz = st.seatedSeat ? st.seatedSeat.position[1] : st.z;
        camTargetPos.set(px, eyeY, pz);
        camLookAtPos.set(
          px - Math.sin(st.camYaw) * Math.cos(st.camPitch) * 6,
          eyeY - Math.sin(st.camPitch) * 6,
          pz - Math.cos(st.camYaw) * Math.cos(st.camPitch) * 6
        );
      } else {
        const playerBaseY = st.seatedSeat ? ((st.seatedSeat.seatHeight ?? 0.45) - 0.45) : smoothGroundY;
        const px = st.seatedSeat ? st.seatedSeat.position[0] : st.x;
        const pz = st.seatedSeat ? st.seatedSeat.position[1] : st.z;
        const horizDist = Math.cos(st.camPitch) * st.camDistance;
        const vertDist = Math.sin(st.camPitch) * st.camDistance + 1.5 + playerBaseY;
        camTargetPos.set(
          px + Math.sin(st.camYaw) * horizDist,
          vertDist,
          pz + Math.cos(st.camYaw) * horizDist
        );
        camLookAtPos.set(px, 1.35 + playerBaseY, pz);
      }

      // Interpolate 30-player remote avatars & overhead quest markers
      remotePool.update(dt, st.x, st.z, worldManifest.sceneType === 'indoor', tSec);

      const camSmooth = mode === 'first' && !inDialogue ? 1 : Math.min(1, dt * 8.5);
      currentCamPos.lerp(camTargetPos, camSmooth);
      currentLookAt.lerp(camLookAtPos, camSmooth);
      camera.position.copy(currentCamPos);
      camera.lookAt(currentLookAt);

      if (seasonalParticlesRef.current && (worldManifest.worldId === 'wutai' || worldManifest.isOutdoorPark)) {
        seasonalParticlesRef.current.update(dt, tSec, isTagActive);
      }

      renderer.render(scene, camera);

      // 4. Projected 2D screen badges (~20Hz)
      labelFrameCounter += 1;
      if (labelFrameCounter % 3 === 0) {
        const cw = renderer.domElement.clientWidth;
        const ch = renderer.domElement.clientHeight;
        const nextLabels = [];

        const pushLabel = (worldX, worldY, worldZ, payload) => {
          projVec.set(worldX, worldY, worldZ).project(camera);
          if (projVec.z > 1 || projVec.z < -1) return;
          const sx = (projVec.x * 0.5 + 0.5) * cw;
          const sy = (-projVec.y * 0.5 + 0.5) * ch;
          if (sx < -80 || sx > cw + 80 || sy < -40 || sy > ch + 40) return;
          nextLabels.push({ ...payload, x: sx, y: sy });
        };

        const zhUi = propsRef.current.isZh !== false;
        if (worldManifest.sceneType === 'indoor' && indoorCtx) {
          if (!isTagActive && indoorCtx.principal) {
            const pPos = indoorCtx.principal.group.position;
            const pDist = Math.hypot(st.x - pPos.x, st.z - pPos.z);
            const pCfg = indoorCtx.principal.cfg;
            pushLabel(pPos.x, 2.55, pPos.z, {
              id: pCfg.locationId,
              actionType: 'principal_indoor',
              nameZh: zhUi ? (pCfg.nameZh || '校長 (Principal)') : (pCfg.nameEn || 'Principal'),
              avatar: pCfg.avatar || '🏫',
              isNearby: pDist <= pCfg.triggerRadius,
              actionHint: zhUi ? 'E 對話' : 'E Talk'
            });
          }

          if (!isTagActive && indoorCtx.dailyTeacher?.group?.visible) {
            const dtPos = indoorCtx.dailyTeacher.group.position;
            const dtDist = Math.hypot(st.x - dtPos.x, st.z - dtPos.z);
            pushLabel(dtPos.x, 2.55, dtPos.z, {
              id: indoorCtx.dailyTeacher.locationId,
              actionType: 'principal_indoor',
              nameZh: visitingTeacherId === 'ibu' ? (zhUi ? '外師 Ibu' : 'Teacher Ibu') : (zhUi ? '外師 Mario' : 'Teacher Mario'),
              avatar: visitingTeacherId === 'ibu' ? '👩‍🏫' : '👨‍🏫',
              isNearby: dtDist <= indoorCtx.dailyTeacher.triggerRadius,
              isTeacherHere: true,
              actionHint: zhUi ? '👨‍🏫 外師在這！' : '👨‍🏫 Teacher Here!'
            });
          }

          if (!isTagActive && indoorCtx.visitingTeacher) {
            const vPos = indoorCtx.visitingTeacher.group.position;
            const vDist = Math.hypot(st.x - vPos.x, st.z - vPos.z);
            pushLabel(vPos.x, 2.55, vPos.z, {
              id: 'visiting_teacher_indoor',
              actionType: 'visiting_teacher_indoor',
              nameZh: visitingTeacherId === 'ibu' ? (zhUi ? '外師 Ibu (鬼抓人小舖)' : 'Teacher Ibu') : (zhUi ? '外師 Mario (鬼抓人小舖)' : 'Teacher Mario'),
              avatar: visitingTeacherId === 'ibu' ? '👩‍🏫' : '👨‍🏫',
              isNearby: vDist <= indoorCtx.visitingTeacher.cfg.triggerRadius,
              isTeacherHere: true,
              actionHint: zhUi ? 'E 買道具' : 'E Shop'
            });
          }

          if (!isTagActive && worldManifest.indoorKind === 'home' && Array.isArray(worldManifest.rooms)) {
            worldManifest.rooms.forEach((rm) => {
              pushLabel(rm.center[0], 2.35, rm.center[1], {
                id: `room_${rm.id}`,
                actionType: 'home_room',
                roomCenter: rm.center,
                nameZh: zhUi ? rm.nameZh : rm.nameEn,
                avatar: rm.icon,
                isNearby: false
              });
            });
          }

          const ex = worldManifest.exitDoor;
          const exDist = Math.hypot(st.x - ex.position[0], st.z - ex.position[1]);
          pushLabel(ex.position[0], 2.5, ex.position[1], {
            id: 'exit_door',
            actionType: 'exit_indoor',
            nameZh: zhUi
              ? (ex.labelZh || (worldManifest.indoorKind === 'home' ? '家門口' : '教室大門'))
              : (ex.labelEn || 'Exit Door'),
            avatar: '🚪',
            isNearby: exDist <= ex.triggerRadius,
            actionHint: zhUi ? 'E 出去' : 'E Exit'
          });

          const cs = worldManifest.cartStation;
          if (!isTagActive && cs) {
            const csDist = Math.hypot(st.x - cs.position[0], st.z - cs.position[1]);
            const pushing = Boolean(propsRef.current.hasShoppingCart);
            pushLabel(cs.position[0], 1.75, cs.position[1], {
              id: 'cart_station',
              actionType: 'cart_station',
              nameZh: pushing
                ? (zhUi ? '歸還購物推車' : 'Return Cart')
                : (zhUi ? '取用購物推車' : 'Push Cart'),
              avatar: '🛒',
              isNearby: csDist <= cs.triggerRadius,
              actionHint: pushing ? (zhUi ? 'E 歸還' : 'E Return') : (zhUi ? 'E 推車' : 'E Push')
            });
          }

          const qw = worldManifest.bulletinBoard;
          if (!isTagActive && qw) {
            pushLabel(qw.position[0] - 0.3, qw.position[1] + 1.15, qw.position[2], {
              id: 'quest_wall',
              actionType: 'quest_wall',
              nameZh: zhUi ? '全班任務牆' : 'Class Quest Wall',
              avatar: '📋',
              isNearby: false
            });
          }
        } else if (worldManifest.sceneType === 'glb_landmark') {
          const rp = worldManifest.returnPier;
          if (rp) {
            const rpDist = Math.hypot(st.x - rp.position[0], st.z - rp.position[1]);
            pushLabel(rp.position[0], 2.4, rp.position[1], {
              id: 'return_pier',
              actionType: 'exit_landmark',
              nameZh: zhUi ? rp.labelZh : rp.labelEn,
              avatar: rp.icon || '🚢',
              isNearby: rpDist <= rp.triggerRadius,
              actionHint: zhUi ? 'E 返回' : 'E Return'
            });
          }
        } else {
          npcEntries.forEach((entry) => {
            if (isTagActive && (!entry.cfg.indoorWorldId || entry.cfg.allowInTag === false)) return;
            const [nx, nz] = entry.cfg.npcPosition;
            const dist = Math.hypot(st.x - nx, st.z - nz);
            if (dist > 34 && !entry.isTeacherHere) return;
            const locMeta = locationsById[entry.cfg.locationId];
            const enterHint = entry.cfg.indoorWorldId === 'wutai_school_indoor' ? 'E 進入教室' : 'E 進入室內';
            pushLabel(nx, 2.75, nz, {
              id: entry.cfg.locationId,
              actionType: entry.cfg.indoorWorldId ? 'enter_indoor' : 'npc',
              nameZh: zhUi ? (locMeta?.nameZh || entry.cfg.locationId) : (locMeta?.nameEn || entry.cfg.locationId),
              avatar: locMeta?.npcAvatar || '📍',
              isNearby: dist <= entry.cfg.triggerRadius,
              isTeacherHere: !isTagActive && entry.isTeacherHere,
              actionHint: entry.cfg.indoorWorldId ? (zhUi ? enterHint : 'E Enter') : (zhUi ? 'E 對話' : 'E Talk')
            });
          });
        }

        const visibleIds = new Set();
        for (let i = 0; i < nextLabels.length; i++) {
          const lbl = nextLabels[i];
          visibleIds.add(lbl.id);
          const el = labelElRefs.current[lbl.id];
          if (el) {
            el.style.display = '';
            el.style.transform = `translate3d(${lbl.x.toFixed(1)}px, ${lbl.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
          }
        }
        Object.keys(labelElRefs.current).forEach((id) => {
          if (!visibleIds.has(id) && labelElRefs.current[id]) {
            labelElRefs.current[id].style.display = 'none';
          }
        });

        const labelSig = nextLabels
          .map((l) => `${l.id}:${l.isNearby ? 1 : 0}:${l.isTeacherHere ? 1 : 0}`)
          .join('|');
        if (labelSig !== lastLabelSigRef.current) {
          lastLabelSigRef.current = labelSig;
          setProjectedLabels(nextLabels);
        }

        // Project 4-second Quick English Chat bubbles cleanly above speaking avatars
        const bubblesMap = propsRef.current.activeChatBubbles || {};
        const nextBubbles = [];
        const pushBubble = (id, worldX, worldY, worldZ, entry) => {
          if (!entry || !entry.text || entry.expiresAt <= wallNow) return;
          projVec.set(worldX, worldY, worldZ).project(camera);
          if (projVec.z > 1 || projVec.z < -1) return;
          const sx = (projVec.x * 0.5 + 0.5) * cw;
          const sy = (-projVec.y * 0.5 + 0.5) * ch;
          if (sx < -80 || sx > cw + 80 || sy < -40 || sy > ch + 40) return;
          nextBubbles.push({
            id,
            x: sx,
            y: sy,
            text: entry.text,
            isTeacher: Boolean(entry.isTeacher),
            isSelf: id === (propsRef.current.selfPlayerId || 'local')
          });
        };

        const selfBubKey = propsRef.current.selfPlayerId || 'local';
        const selfBub = bubblesMap[selfBubKey] || bubblesMap.local;
        if (selfBub && mode !== 'first') {
          const sxPos = st.seatedSeat ? st.seatedSeat.position[0] : st.x;
          const szPos = st.seatedSeat ? st.seatedSeat.position[1] : st.z;
          pushBubble(selfBubKey, sxPos, topH + 0.92, szPos, selfBub);
        }
        remotePool.avatars.forEach((avEntry, avId) => {
          const b = bubblesMap[avId];
          if (!b) return;
          const rTopH = avEntry.doll?.userData?.limbs?.topHeight || 2.05;
          pushBubble(avId, avEntry.group.position.x, rTopH + 0.92, avEntry.group.position.z, b);
        });

        const visibleBubIds = new Set();
        for (let i = 0; i < nextBubbles.length; i++) {
          const b = nextBubbles[i];
          visibleBubIds.add(b.id);
          const el = bubbleElRefs.current[b.id];
          if (el) {
            el.style.display = '';
            el.style.transform = `translate3d(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
          }
        }
        Object.keys(bubbleElRefs.current).forEach((id) => {
          if (!visibleBubIds.has(id) && bubbleElRefs.current[id]) {
            bubbleElRefs.current[id].style.display = 'none';
          }
        });
        const bubSig = nextBubbles.map((b) => `${b.id}:${b.isTeacher ? 1 : 0}:${b.text}`).join('|');
        if (bubSig !== lastBubbleSigRef.current) {
          lastBubbleSigRef.current = bubSig;
          setProjectedBubbles(nextBubbles);
        }

        const nearestSig = nextNearestAction
          ? `${nextNearestAction.type}:${nextNearestAction.id || nextNearestAction.seat?.id || nextNearestAction.propData?.id || ''}`
          : '';
        if (nearestSig !== lastNearestSigRef.current) {
          lastNearestSigRef.current = nearestSig;
          setNearestAction(nextNearestAction);
        }
        propsRef.current.onPositionUpdate?.({ x: st.x, z: st.z, yaw: st.yaw, camYaw: st.camYaw });
      }
    };

    animId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('resize', handleResize);
      domEl.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      domEl.removeEventListener('wheel', handleWheel);
      remotePool.dispose();
      remotePoolRef.current = null;
      furnitureGroupRef.current = null;
      furnitureMeshesRef.current = [];
      localCountdownSprite.tex.dispose();
      localCountdownSprite.mat.dispose();
      sydneyCtx?.dispose?.();
      if (seasonalParticlesRef.current) {
        seasonalParticlesRef.current.dispose();
        seasonalParticlesRef.current = null;
      }
      sceneRef.current = null;
      disposeObject3D(scene);
      renderer.dispose();
      if (domEl.parentNode === container) {
        container.removeChild(domEl);
      }
    };
  }, [worldManifest, visitingTeacherLocationId, visitingTeacherId, hasMetTeacherToday, locationsById, joystickRef, supermarketSeasonMonth]);

  const handleActionButtonClick = () => {
    if (!nearestAction) return;
    if (nearestAction.type === 'exit') {
      propsRef.current.onExitIndoor?.();
    } else if (nearestAction.type === 'enter') {
      const b = nearestAction.building;
      propsRef.current.onEnterIndoor?.(b.indoorWorldId, toExitSpawn(b));
    } else if (nearestAction.type === 'visiting_teacher') {
      propsRef.current.onInteractVisitingTeacher?.();
    } else if (nearestAction.type === 'cart_station') {
      propsRef.current.onToggleShoppingCart?.();
    } else if (nearestAction.type === 'cinema_ticket') {
      propsRef.current.onOpenCinemaTicketModal?.();
    } else if (nearestAction.type === 'home_prop') {
      propsRef.current.onHomePropInteract?.(nearestAction.propData);
    } else if (nearestAction.type === 'npc') {
      propsRef.current.onInteractLocation?.(nearestAction.id);
    } else if (nearestAction.type === 'seat') {
      if (worldManifest.indoorKind === 'cinema' && !propsRef.current.hasCinemaTicket) {
        propsRef.current.onTicketRequiredBounce?.();
        return;
      }
      playerStateRef.current.seatedSeat = nearestAction.seat;
      playerStateRef.current.targetPoint = null;
      propsRef.current.onSeatChange?.(nearestAction.seat);
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden select-none">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing touch-none" />

      {/* Projected crisp HTML labels floating above 3D landmarks / indoor NPCs */}
      {!isDialogueOpen && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden z-10">
          {projectedLabels.map((lbl) => (
            <button
              key={lbl.id}
              ref={(el) => {
                if (el) labelElRefs.current[lbl.id] = el;
                else delete labelElRefs.current[lbl.id];
              }}
              onClick={() => handleLabelClick(lbl)}
              style={{
                transform: `translate3d(${lbl.x.toFixed(1)}px, ${lbl.y.toFixed(1)}px, 0) translate(-50%, -100%)`
              }}
              className={`absolute top-0 left-0 pointer-events-auto px-2.5 py-1 rounded-full border shadow-lg transition-colors flex items-center gap-1.5 cursor-pointer ${
                isTouchDevice ? '' : 'backdrop-blur-md '
              }${
                lbl.isNearby
                  ? 'bg-emerald-500/95 border-white text-white scale-105 animate-bounce'
                  : lbl.isTeacherHere
                  ? 'bg-amber-500/90 border-amber-200 text-white'
                  : isTouchDevice
                  ? 'bg-slate-900/90 hover:bg-emerald-600/90 border-white/25 text-white'
                  : 'bg-slate-900/70 hover:bg-emerald-600/85 border-white/25 text-white'
              }`}
            >
              <span className="text-sm">{lbl.avatar}</span>
              <span className="text-[11px] font-black font-heading whitespace-nowrap">
                {lbl.nameZh}
              </span>
              {lbl.isTeacherHere && (
                <span className="text-[9px] bg-white/25 px-1.5 py-0.5 rounded-full font-black">
                  外師
                </span>
              )}
              {lbl.isNearby && (
                <span className="text-[10px] bg-white text-emerald-700 px-1.5 py-0.5 rounded-full font-black">
                  {lbl.actionHint || 'E 對話'}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Projected 4-second Quick English Chat Speech Bubbles above avatars */}
      {!isDialogueOpen && projectedBubbles.length > 0 && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden z-20" aria-hidden="true">
          {projectedBubbles.map((b) => (
            <div
              key={b.id}
              ref={(el) => {
                if (el) bubbleElRefs.current[b.id] = el;
                else delete bubbleElRefs.current[b.id];
              }}
              style={{
                transform: `translate3d(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px, 0) translate(-50%, -100%)`
              }}
              className={`absolute top-0 left-0 px-3 py-1.5 rounded-2xl border-2 shadow-xl text-xs font-black whitespace-nowrap max-w-[220px] truncate ${
                b.isTeacher
                  ? 'bg-amber-50 dark:bg-amber-950/95 border-amber-400 text-amber-950 dark:text-amber-100'
                  : b.isSelf
                  ? 'bg-emerald-50 dark:bg-slate-900 border-emerald-400 text-emerald-950 dark:text-emerald-100'
                  : 'bg-white dark:bg-slate-900 border-sky-400 text-slate-900 dark:text-white'
              }`}
            >
              <span>{b.text}</span>
              <span
                className={`absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 border-r-2 border-b-2 ${
                  b.isTeacher
                    ? 'bg-amber-50 dark:bg-amber-950 border-amber-400'
                    : b.isSelf
                    ? 'bg-emerald-50 dark:bg-slate-900 border-emerald-400'
                    : 'bg-white dark:bg-slate-900 border-sky-400'
                }`}
              />
            </div>
          ))}
        </div>
      )}

      {/* Contextual Bottom-Right Action Pill (Enter / Exit / Sit / Talk) */}
      {!isDialogueOpen && nearestAction && (
        <button
          onClick={handleActionButtonClick}
          className={`absolute bottom-5 sm:bottom-6 z-30 px-3 py-2 sm:px-4 sm:py-2.5 max-w-[140px] max-[359px]:max-w-[116px] sm:max-w-[240px] rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-black text-xs sm:text-sm shadow-2xl border-2 border-white/60 flex items-center gap-1.5 animate-bounce cursor-pointer active:scale-95 ${
            hasJumpButton ? 'right-[5.5rem] sm:right-28' : 'right-4 sm:right-8'
          }`}
        >
          <span className="shrink-0">{nearestAction.type === 'seat' ? '💺' : nearestAction.type === 'exit' || nearestAction.type === 'enter' ? '🚪' : '💬'}</span>
          <span className="truncate">{nearestAction.label}</span>
        </button>
      )}
    </div>
  );
};

export default World3DCanvas;
