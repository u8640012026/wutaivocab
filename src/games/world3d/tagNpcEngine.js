import { WUTAI_3D_WORLD } from './worlds/wutaiWorld.js';
import { computeTagSpeedMultiplier } from './tagPropsCatalog.js';

/**
 * Owner-driven Outdoor +2 NPC AI Engine for 3D Town Tag.
 * - Keeps NPCs outdoors on Wutai roads/plaza with circle building collision sliding.
 * - Matches student Tag speed curve (runner 1.0x, ghost 1.08x -> 1.50x over 60s)
 *   plus random 24h-style props (speed x1.06 or 2s-standstill disguise: tree/lamp/dog).
 */

const NPC_PROP_POOL = ['speed', 'tree', 'lamp', 'dog'];

const OUTDOOR_WAYPOINTS = [
  [0, 14],
  [0, 3],
  [0, -7],
  [-11, -16],
  [11, -16],
  [16, -2],
  [15, 11],
  [2, 19],
  [-14, 15],
  [-17, 2],
  [-14, -9],
  [9, 5]
];

const OUTDOOR_COLLIDERS = WUTAI_3D_WORLD.buildings.map((b) => ({
  x: b.position[0],
  z: b.position[1],
  radius: Math.max(b.size[0], b.size[2]) * 0.56 + 0.55
}));

const MAX_OUTDOOR_R = (WUTAI_3D_WORLD.worldRadius || 46) - 2.2;

function resolveOutdoorNpcCollisions(nx, nz) {
  let rx = Number.isFinite(nx) ? nx : 0;
  let rz = Number.isFinite(nz) ? nz : 8;

  for (let i = 0; i < OUTDOOR_COLLIDERS.length; i++) {
    const c = OUTDOOR_COLLIDERS[i];
    const dx = rx - c.x;
    const dz = rz - c.z;
    const dist = Math.hypot(dx, dz);
    if (dist < c.radius && dist > 0.0001) {
      rx = c.x + (dx / dist) * c.radius;
      rz = c.z + (dz / dist) * c.radius;
    }
  }

  const r = Math.hypot(rx, rz);
  if (r > MAX_OUTDOOR_R && r > 0.0001) {
    rx = (rx / r) * MAX_OUTDOOR_R;
    rz = (rz / r) * MAX_OUTDOOR_R;
  }
  return [rx, rz];
}

const INDOOR_DOORS = {
  wutai_school_indoor: {
    sceneId: 'wutai_school_indoor',
    outdoor: [0, -6.2],
    spawn: [0, 7.2],
    exit: [0, 8.45],
    maxX: 9.0,
    minZ: -7.8,
    maxZ: 8.45
  },
  wutai_home_indoor: {
    sceneId: 'wutai_home_indoor',
    outdoor: [-10.4, 15.8],
    spawn: [0, 7.25],
    exit: [0, 8.45],
    maxX: 10.0,
    minZ: -7.8,
    maxZ: 8.45
  },
  wutai_station_indoor: {
    sceneId: 'wutai_station_indoor',
    outdoor: [-20.4, 2.0],
    spawn: [0, 5.1],
    exit: [0, 6.45],
    maxX: 8.5,
    minZ: -6.5,
    maxZ: 6.45
  },
  wutai_cinema_indoor: {
    sceneId: 'wutai_cinema_indoor',
    outdoor: [20.2, 13.5],
    spawn: [0, 9.0],
    exit: [0, 10.45],
    maxX: 9.2,
    minZ: -10.2,
    maxZ: 10.45
  },
  wutai_park_indoor: {
    sceneId: 'wutai_park_indoor',
    outdoor: [19.2, -4.0],
    spawn: [-18.2, 0],
    exit: [-20.5, 0],
    maxX: 21.0,
    minZ: -21.0,
    maxZ: 21.0
  }
};

function resolveIndoorNpcBounds(sceneId, nx, nz) {
  const door = INDOOR_DOORS[sceneId] || INDOOR_DOORS.wutai_school_indoor;
  const rx = Math.max(-door.maxX, Math.min(door.maxX, Number.isFinite(nx) ? nx : 0));
  const rz = Math.max(door.minZ, Math.min(door.maxZ, Number.isFinite(nz) ? nz : 6));
  return [rx, rz];
}

function pickSmartEscapeDirection(npc, ghost, realRunners, brain, now) {
  const ghostDx = npc.x - ghost.x;
  const ghostDz = npc.z - ghost.z;
  const ghostDist = Math.hypot(ghostDx, ghostDz) || 1;
  const baseAwayX = ghostDx / ghostDist;
  const baseAwayZ = ghostDz / ghostDist;

  if (now >= (brain.nextJukeFlipAt || 0)) {
    brain.escapeTurnDir = (brain.escapeTurnDir || 1) * -1;
    brain.nextJukeFlipAt = now + 1600 + Math.random() * 800;
  }

  let bestScore = -Infinity;
  let bestVx = baseAwayX;
  let bestVz = baseAwayZ;

  for (let i = 0; i < 12; i++) {
    const ang = (i * Math.PI * 2) / 12;
    const vx = Math.cos(ang);
    const vz = Math.sin(ang);

    const midX = npc.x + vx * 1.6;
    const midZ = npc.z + vz * 1.6;
    const lookX = npc.x + vx * 3.4;
    const lookZ = npc.z + vz * 3.4;

    // 1. Distance gained from ghost
    const dGhost = Math.hypot(lookX - ghost.x, lookZ - ghost.z);
    let score = dGhost * 2.2;

    // 2. Heavy penalty near world edge so NPCs never corner themselves
    const edgeDist = Math.hypot(lookX, lookZ);
    if (edgeDist > MAX_OUTDOOR_R - 4.5) {
      score -= (edgeDist - (MAX_OUTDOOR_R - 4.5)) * 4.5;
    }

    // 3. Heavy penalty near or inside building colliders
    for (let cIdx = 0; cIdx < OUTDOOR_COLLIDERS.length; cIdx++) {
      const c = OUTDOOR_COLLIDERS[cIdx];
      const dMid = Math.hypot(midX - c.x, midZ - c.z);
      const dLook = Math.hypot(lookX - c.x, lookZ - c.z);
      const minClear = c.radius + 1.1;
      if (dMid < minClear) score -= (minClear - dMid) * 8.0;
      if (dLook < minClear) score -= (minClear - dLook) * 6.0;
    }

    // 4. Anti-sandwiching: avoid running directly into other real players
    for (let rIdx = 0; rIdx < realRunners.length; rIdx++) {
      const rp = realRunners[rIdx];
      if (!rp || (rp.sceneId || 'wutai') !== 'wutai') continue;
      const dRunner = Math.hypot(lookX - rp.x, lookZ - rp.z);
      if (dRunner < 2.8) {
        score -= (2.8 - dRunner) * 2.5;
      }
    }

    // 5. Close-range lateral juke bias (< 5.5m) to shake off linear pursuers
    if (ghostDist < 5.5) {
      const perpX = -baseAwayZ * (brain.escapeTurnDir || 1);
      const perpZ = baseAwayX * (brain.escapeTurnDir || 1);
      score += (vx * perpX + vz * perpZ) * 2.2;
    }

    // 6. Smooth heading momentum
    if (brain.lastMoveX || brain.lastMoveZ) {
      score += (vx * brain.lastMoveX + vz * brain.lastMoveZ) * 0.9;
    }

    if (score > bestScore) {
      bestScore = score;
      bestVx = vx;
      bestVz = vz;
    }
  }

  return [bestVx, bestVz];
}

function createInitialBrain(index, now) {
  const initialProp = NPC_PROP_POOL[(index + Math.floor(Math.random() * NPC_PROP_POOL.length)) % NPC_PROP_POOL.length];
  return {
    waypointIdx: (index * 5 + Math.floor(Math.random() * 3)) % OUTDOOR_WAYPOINTS.length,
    propType: initialProp,
    nextPropSwitchAt: now + 18000 + Math.random() * 14000,
    hideUntil: 0,
    nextHideTryAt: now + 6000 + index * 3000,
    standStillSec: 0,
    campAlertSec: 0,
    stuckTimer: 0,
    lastCheckX: 0,
    lastCheckZ: 0,
    lastMoveX: 0,
    lastMoveZ: 0,
    escapeTurnDir: index % 2 === 0 ? 1 : -1,
    nextJukeFlipAt: now + 2000,
    doorCooldownUntil: 0
  };
}

export class TagNpcController {
  constructor() {
    this.npcs = new Map();
    this.brains = new Map();
  }

  reset() {
    this.npcs.clear();
    this.brains.clear();
  }

  syncFromServer(serverNpcs, now = Date.now()) {
    if (!Array.isArray(serverNpcs) || serverNpcs.length === 0) {
      this.reset();
      return;
    }
    const nextIds = new Set();
    serverNpcs.forEach((sn, idx) => {
      if (!sn?.id) return;
      nextIds.add(sn.id);
      const cur = this.npcs.get(sn.id);
      if (!cur) {
        const clone = { ...sn, sceneId: 'wutai' };
        this.npcs.set(sn.id, clone);
        const brain = createInitialBrain(idx, now);
        brain.lastCheckX = clone.x || 0;
        brain.lastCheckZ = clone.z || 8;
        this.brains.set(sn.id, brain);
      } else {
        // Keep authoritative protection timestamps, variant & sceneId synced
        cur.displayName = sn.displayName || cur.displayName;
        cur.npcVariant = sn.npcVariant || cur.npcVariant;
        cur.tagProtectedUntil = Number(sn.tagProtectedUntil) || 0;
        if (sn.sceneId && (sn.sceneId === 'wutai' || INDOOR_DOORS[sn.sceneId])) {
          cur.sceneId = sn.sceneId;
        }
      }
    });
    for (const key of this.npcs.keys()) {
      if (!nextIds.has(key)) {
        this.npcs.delete(key);
        this.brains.delete(key);
      }
    }
  }

  step({ dt, now = Date.now(), tagState = null, realTagPlayers = null, outdoorPlayers = [] }) {
    const safeDt = Math.min(0.25, Math.max(0.01, dt));
    const list = Array.from(this.npcs.values());
    if (list.length === 0) return [];

    const realList = (Array.isArray(realTagPlayers) ? realTagPlayers : outdoorPlayers || []).filter(
      (p) => p && !String(p.id || '').startsWith('tag_npc_')
    );
    const ghostId = tagState?.phase === 'playing' ? String(tagState.ghostId || '') : '';
    const realRunners = realList.filter((p) => p.id !== ghostId);
    const outdoorRealRunners = realRunners.filter((p) => (p.sceneId || 'wutai') === 'wutai');
    const indoorRealRunners = realRunners.filter((p) => Boolean(INDOOR_DOORS[p.sceneId]));
    const npcStreakMs = tagState?.npcGhostStreakStartAt > 0 ? Math.max(0, now - tagState.npcGhostStreakStartAt) : 0;
    const shouldHuntIndoors =
      indoorRealRunners.length > 0 && (outdoorRealRunners.length === 0 || npcStreakMs >= 60000);

    const ghostParticipant =
      tagState?.phase === 'playing' && tagState.ghostId
        ? [
            ...realList,
            ...list.map((n) => ({
              id: n.id,
              sceneId: n.sceneId || 'wutai',
              x: n.x,
              z: n.z,
              tagProtectedUntil: n.tagProtectedUntil
            }))
          ].find((p) => p.id === tagState.ghostId) || null
        : null;

    const isCatchable = (cand) => {
      if ((Number(cand.tagProtectedUntil) || 0) > now) return false;
      if (cand.id === tagState?.lastOldGhostId && (Number(tagState?.oldGhostProtectedUntil) || 0) > now) {
        return false;
      }
      return true;
    };

    for (const npc of list) {
      const brain = this.brains.get(npc.id) || createInitialBrain(0, now);
      this.brains.set(npc.id, brain);
      if (!npc.sceneId) npc.sceneId = 'wutai';

      if (now >= brain.nextPropSwitchAt) {
        brain.propType = NPC_PROP_POOL[Math.floor(Math.random() * NPC_PROP_POOL.length)];
        brain.nextPropSwitchAt = now + 20000 + Math.random() * 14000;
        brain.hideUntil = 0;
        brain.standStillSec = 0;
      }

      const isGhost = Boolean(tagState?.phase === 'playing' && tagState.ghostId === npc.id);
      const isFrozen = Boolean(
        tagState?.phase === 'countdown' ||
        tagState?.disconnectedGhost ||
        (isGhost && tagState.ghostActiveSince === 0)
      );
      npc.tagSpeedBoost = brain.propType === 'speed';

      if (isFrozen) {
        npc.tagDisguise = null;
        brain.standStillSec = 0;
        brain.hideUntil = 0;
        continue;
      }

      const ghostActiveSec =
        isGhost && tagState?.ghostActiveSince > 0
          ? Math.max(0, (now - tagState.ghostActiveSince) / 1000)
          : 0;
      let mult;
      if (isGhost) {
        mult = computeTagSpeedMultiplier({
          isTeacher: false,
          isGhost: true,
          ghostActiveSec,
          hasSpeedBoost: npc.tagSpeedBoost
        });
      } else {
        const realCount = realList.length;
        const [minMult, maxMult] = realCount >= 6
          ? [1.0, 1.3]
          : realCount >= 4
          ? [1.0, 1.1]
          : [0.9, 1.05];
        const ghostSameSceneForSpeed = ghostParticipant && ghostParticipant.id !== npc.id && (ghostParticipant.sceneId || 'wutai') === (npc.sceneId || 'wutai');
        const dGhostForSpeed = ghostSameSceneForSpeed
          ? Math.hypot(ghostParticipant.x - npc.x, ghostParticipant.z - npc.z)
          : 999;
        const crowdNearby = realRunners.filter(
          (rp) => rp && (rp.sceneId || 'wutai') === (npc.sceneId || 'wutai') && Math.hypot(rp.x - npc.x, rp.z - npc.z) < 4.5
        ).length;
        const wave = 0.5 + 0.5 * Math.sin(now / 2600 + (brain.escapeTurnDir || 1));
        let blend = wave * 0.55;
        if (dGhostForSpeed < 11) blend += ((11 - dGhostForSpeed) / 11) * 0.45;
        if (crowdNearby >= 2) blend += 0.25;
        if (npc.tagSpeedBoost) blend += 0.15;
        blend = Math.max(0, Math.min(1, blend));
        mult = Number((minMult + (maxMult - minMult) * blend).toFixed(3));
      }
      const isNpcIndoor = Boolean(INDOOR_DOORS[npc.sceneId]);
      const speed = (isNpcIndoor ? 5.0 : 7.0) * mult;

      let dirX = 0;
      let dirZ = 0;
      let shouldMove = true;

      if (isNpcIndoor) {
        // Inside school or home: only Ghost actively hunting room runners stays; otherwise exit to town
        npc.tagDisguise = null;
        brain.standStillSec = 0;
        brain.hideUntil = 0;
        const door = INDOOR_DOORS[npc.sceneId];
        const roomRunners = realRunners.filter((p) => p.sceneId === npc.sceneId);

        if (isGhost && roomRunners.length > 0) {
          let target = null;
          let bestDist = Infinity;
          for (const cand of roomRunners) {
            if (!isCatchable(cand)) continue;
            const d = Math.hypot(cand.x - npc.x, cand.z - npc.z);
            if (d < bestDist) {
              bestDist = d;
              target = cand;
            }
          }
          if (!target) target = roomRunners[0];
          dirX = target.x - npc.x;
          dirZ = target.z - npc.z;
        } else {
          const distExit = Math.hypot(door.exit[0] - npc.x, door.exit[1] - npc.z);
          if (distExit <= 1.75 && now >= brain.doorCooldownUntil) {
            npc.sceneId = 'wutai';
            npc.x = door.outdoor[0];
            npc.z = door.outdoor[1];
            npc.yaw = 0;
            brain.doorCooldownUntil = now + 4000;
            continue;
          }
          dirX = door.exit[0] - npc.x;
          dirZ = door.exit[1] - npc.z;
        }
      } else if (isGhost) {
        npc.tagDisguise = null;
        brain.standStillSec = 0;
        brain.hideUntil = 0;

        // If all real runners hide indoors OR NPC Ghost streak >= 60s, enter occupied building door!
        let doorTarget = null;
        if (shouldHuntIndoors) {
          let bestDoorDist = Infinity;
          for (const ir of indoorRealRunners) {
            const candidateDoor = INDOOR_DOORS[ir.sceneId];
            if (!candidateDoor) continue;
            const d = Math.hypot(candidateDoor.outdoor[0] - npc.x, candidateDoor.outdoor[1] - npc.z);
            if (d < bestDoorDist) {
              bestDoorDist = d;
              doorTarget = candidateDoor;
            }
          }
        }

        if (doorTarget) {
          const dDoor = Math.hypot(doorTarget.outdoor[0] - npc.x, doorTarget.outdoor[1] - npc.z);
          if (dDoor <= 1.85 && now >= brain.doorCooldownUntil) {
            npc.sceneId = doorTarget.sceneId;
            npc.x = doorTarget.spawn[0];
            npc.z = doorTarget.spawn[1];
            npc.yaw = Math.PI;
            npc.tagDisguise = null;
            brain.doorCooldownUntil = now + 4000;
            continue;
          }
          dirX = doorTarget.outdoor[0] - npc.x;
          dirZ = doorTarget.outdoor[1] - npc.z;
        } else {
          let nearest = null;
          let nearestDist = Infinity;

          // 1. Prioritize catchable outdoor real players
          for (const cand of outdoorRealRunners) {
            if (!isCatchable(cand)) continue;
            const d = Math.hypot(cand.x - npc.x, cand.z - npc.z);
            if (d < nearestDist) {
              nearestDist = d;
              nearest = cand;
            }
          }

          // 2. If all outdoor real players are briefly protected, shadow the nearest outdoor real player
          if (!nearest && outdoorRealRunners.length > 0) {
            for (const cand of outdoorRealRunners) {
              const d = Math.hypot(cand.x - npc.x, cand.z - npc.z);
              if (d < nearestDist) {
                nearestDist = d;
                nearest = cand;
              }
            }
          }

          // 3. Only fall back to chasing another NPC if zero real runners exist anywhere
          if (!nearest && realRunners.length === 0) {
            for (const cand of list) {
              if (cand.id === npc.id || (cand.sceneId || 'wutai') !== 'wutai') continue;
              if (!isCatchable(cand)) continue;
              const d = Math.hypot(cand.x - npc.x, cand.z - npc.z);
              if (d < nearestDist) {
                nearestDist = d;
                nearest = cand;
              }
            }
          }

          if (nearest) {
            const targetDx = nearest.x - npc.x;
            const targetDz = nearest.z - npc.z;
            const targetDist = Math.hypot(targetDx, targetDz) || 1;
            const targetIsRealPlayer = !String(nearest.id || '').startsWith('tag_npc_');

            if (targetIsRealPlayer) {
              let chaseX = targetDx / targetDist;
              let chaseZ = targetDz / targetDist;
              for (const other of list) {
                if (other.id === npc.id || (other.sceneId || 'wutai') !== 'wutai') continue;
                const awayX = npc.x - other.x;
                const awayZ = npc.z - other.z;
                const dOther = Math.hypot(awayX, awayZ);
                if (dOther < 3.2 && dOther > 0.001) {
                  const repulse = ((3.2 - dOther) / 3.2) * 1.4;
                  chaseX += (awayX / dOther) * repulse;
                  chaseZ += (awayZ / dOther) * repulse;
                }
              }
              dirX = chaseX;
              dirZ = chaseZ;
            } else {
              dirX = targetDx;
              dirZ = targetDz;
            }
          } else {
            const wp = OUTDOOR_WAYPOINTS[brain.waypointIdx % OUTDOOR_WAYPOINTS.length];
            if (Math.hypot(wp[0] - npc.x, wp[1] - npc.z) < 2.2) {
              brain.waypointIdx = (brain.waypointIdx + 1) % OUTDOOR_WAYPOINTS.length;
            }
            const nextWp = OUTDOOR_WAYPOINTS[brain.waypointIdx % OUTDOOR_WAYPOINTS.length];
            dirX = nextWp[0] - npc.x;
            dirZ = nextWp[1] - npc.z;
          }
        }
      } else {
        // Runner behavior: stay outdoors, evade outdoor ghost, wander roads, or hide in place with disguise prop
        const ghostSameScene = ghostParticipant && ghostParticipant.id !== npc.id && (ghostParticipant.sceneId || 'wutai') === 'wutai';
        const ghostDist = ghostSameScene
          ? Math.hypot(ghostParticipant.x - npc.x, ghostParticipant.z - npc.z)
          : 999;

        const hasDisguiseProp = brain.propType !== 'speed';
        const hasNearbyCamper = realRunners.some(
          (rp) => rp && (rp.sceneId || 'wutai') === 'wutai' && Math.hypot(rp.x - npc.x, rp.z - npc.z) < 2.8
        );
        if (brain.hideUntil > now) {
          brain.campAlertSec = hasNearbyCamper ? (brain.campAlertSec || 0) + safeDt : 0;
          if (ghostDist < 10.5 || !hasDisguiseProp || brain.campAlertSec >= 1.2) {
            brain.hideUntil = 0;
            brain.standStillSec = 0;
            brain.campAlertSec = 0;
            npc.tagDisguise = null;
          } else {
            shouldMove = false;
            brain.standStillSec += safeDt;
            if (brain.standStillSec >= 2.0) {
              npc.tagDisguise = brain.propType;
            }
          }
        } else {
          brain.campAlertSec = 0;
          if (hasDisguiseProp && ghostDist > 14.5 && !hasNearbyCamper && now >= brain.nextHideTryAt) {
            brain.hideUntil = now + 5500 + Math.random() * 4000;
            brain.nextHideTryAt = brain.hideUntil + 9500 + Math.random() * 8000;
            brain.standStillSec = 0;
            shouldMove = false;
          }
        }

        if (shouldMove) {
          npc.tagDisguise = null;
          brain.standStillSec = 0;
          if (ghostSameScene && ghostDist < 18) {
            const [sx, sz] = pickSmartEscapeDirection(npc, ghostParticipant, realRunners, brain, now);
            dirX = sx;
            dirZ = sz;
          } else {
            const wp = OUTDOOR_WAYPOINTS[brain.waypointIdx % OUTDOOR_WAYPOINTS.length];
            if (Math.hypot(wp[0] - npc.x, wp[1] - npc.z) < 2.5) {
              brain.waypointIdx = (brain.waypointIdx + 1 + Math.floor(Math.random() * 3)) % OUTDOOR_WAYPOINTS.length;
            }
            const targetWp = OUTDOOR_WAYPOINTS[brain.waypointIdx % OUTDOOR_WAYPOINTS.length];
            dirX = targetWp[0] - npc.x;
            dirZ = targetWp[1] - npc.z;
          }
        }
      }

      if (shouldMove) {
        const len = Math.hypot(dirX, dirZ);
        if (len > 0.001) {
          let vx = dirX / len;
          let vz = dirZ / len;

          if (!isNpcIndoor && brain.stuckTimer > 0.35) {
            const ang = brain.escapeTurnDir * 1.15;
            const cos = Math.cos(ang);
            const sin = Math.sin(ang);
            const rx = vx * cos - vz * sin;
            const rz = vx * sin + vz * cos;
            vx = rx;
            vz = rz;
          }

          const [nx, nz] = isNpcIndoor
            ? resolveIndoorNpcBounds(npc.sceneId, npc.x + vx * speed * safeDt, npc.z + vz * speed * safeDt)
            : resolveOutdoorNpcCollisions(npc.x + vx * speed * safeDt, npc.z + vz * speed * safeDt);
          const moved = Math.hypot(nx - npc.x, nz - npc.z);
          if (!isNpcIndoor && moved < speed * safeDt * 0.28) {
            brain.stuckTimer += safeDt;
            if (brain.stuckTimer > 1.4) {
              brain.escapeTurnDir *= -1;
              brain.waypointIdx = (brain.waypointIdx + 2) % OUTDOOR_WAYPOINTS.length;
              brain.stuckTimer = 0.4;
            }
          } else {
            brain.stuckTimer = Math.max(0, brain.stuckTimer - safeDt * 2);
          }

          brain.lastMoveX = vx;
          brain.lastMoveZ = vz;
          npc.x = nx;
          npc.z = nz;
          npc.yaw = Math.atan2(vx, vz);
        }
      }
    }

    return list.map((n) => ({
      id: n.id,
      displayName: n.displayName,
      isTagNpc: true,
      npcVariant: n.npcVariant,
      sceneId: n.sceneId || 'wutai',
      x: Number(n.x.toFixed(2)),
      z: Number(n.z.toFixed(2)),
      yaw: Number((n.yaw || 0).toFixed(2)),
      inTag: true,
      tagDisguise: n.tagDisguise || null,
      tagSpeedBoost: Boolean(n.tagSpeedBoost),
      tagProtectedUntil: Number(n.tagProtectedUntil) || 0
    }));
  }
}
