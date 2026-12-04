import { WUTAI_3D_WORLD } from './worlds/wutaiWorld';
import { computeTagSpeedMultiplier } from './tagPropsCatalog';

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

function createInitialBrain(index, now) {
  const initialProp = NPC_PROP_POOL[(index + Math.floor(Math.random() * NPC_PROP_POOL.length)) % NPC_PROP_POOL.length];
  return {
    waypointIdx: (index * 5 + Math.floor(Math.random() * 3)) % OUTDOOR_WAYPOINTS.length,
    propType: initialProp,
    nextPropSwitchAt: now + 18000 + Math.random() * 14000,
    hideUntil: 0,
    nextHideTryAt: now + 6000 + index * 3000,
    standStillSec: 0,
    stuckTimer: 0,
    lastCheckX: 0,
    lastCheckZ: 0,
    escapeTurnDir: index % 2 === 0 ? 1 : -1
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
        // Keep authoritative protection timestamps & variant synced
        cur.displayName = sn.displayName || cur.displayName;
        cur.npcVariant = sn.npcVariant || cur.npcVariant;
        cur.tagProtectedUntil = Number(sn.tagProtectedUntil) || 0;
      }
    });
    for (const key of this.npcs.keys()) {
      if (!nextIds.has(key)) {
        this.npcs.delete(key);
        this.brains.delete(key);
      }
    }
  }

  step({ dt, now = Date.now(), tagState = null, outdoorPlayers = [] }) {
    const safeDt = Math.min(0.25, Math.max(0.01, dt));
    const list = Array.from(this.npcs.values());
    if (list.length === 0) return [];

    const allParticipants = [
      ...outdoorPlayers.filter((p) => p && p.sceneId === 'wutai'),
      ...list.map((n) => ({
        id: n.id,
        sceneId: 'wutai',
        x: n.x,
        z: n.z,
        tagProtectedUntil: n.tagProtectedUntil
      }))
    ];

    const ghostParticipant =
      tagState?.phase === 'playing' && tagState.ghostId
        ? allParticipants.find((p) => p.id === tagState.ghostId) || null
        : null;

    for (const npc of list) {
      const brain = this.brains.get(npc.id) || createInitialBrain(0, now);
      this.brains.set(npc.id, brain);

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
      const mult = computeTagSpeedMultiplier({
        isTeacher: false,
        isGhost,
        ghostActiveSec,
        hasSpeedBoost: npc.tagSpeedBoost
      });
      const speed = 7.0 * mult;

      let dirX = 0;
      let dirZ = 0;
      let shouldMove = true;

      if (isGhost) {
        npc.tagDisguise = null;
        brain.standStillSec = 0;
        brain.hideUntil = 0;

        // Target nearest unprotected outdoor runner (player or sibling NPC)
        let nearest = null;
        let nearestDist = Infinity;
        for (const cand of allParticipants) {
          if (cand.id === npc.id) continue;
          if ((Number(cand.tagProtectedUntil) || 0) > now) continue;
          if (cand.id === tagState?.lastOldGhostId && (Number(tagState?.oldGhostProtectedUntil) || 0) > now) {
            continue;
          }
          const d = Math.hypot(cand.x - npc.x, cand.z - npc.z);
          if (d < nearestDist) {
            nearestDist = d;
            nearest = cand;
          }
        }

        if (nearest) {
          dirX = nearest.x - npc.x;
          dirZ = nearest.z - npc.z;
        } else {
          const wp = OUTDOOR_WAYPOINTS[brain.waypointIdx % OUTDOOR_WAYPOINTS.length];
          if (Math.hypot(wp[0] - npc.x, wp[1] - npc.z) < 2.2) {
            brain.waypointIdx = (brain.waypointIdx + 1) % OUTDOOR_WAYPOINTS.length;
          }
          const nextWp = OUTDOOR_WAYPOINTS[brain.waypointIdx % OUTDOOR_WAYPOINTS.length];
          dirX = nextWp[0] - npc.x;
          dirZ = nextWp[1] - npc.z;
        }
      } else {
        // Runner behavior: evade ghost, wander roads, or hide in place with disguise prop
        const ghostDist = ghostParticipant && ghostParticipant.id !== npc.id
          ? Math.hypot(ghostParticipant.x - npc.x, ghostParticipant.z - npc.z)
          : 999;

        const hasDisguiseProp = brain.propType !== 'speed';
        if (brain.hideUntil > now) {
          if (ghostDist < 6.5 || !hasDisguiseProp) {
            brain.hideUntil = 0;
            brain.standStillSec = 0;
            npc.tagDisguise = null;
          } else {
            shouldMove = false;
            brain.standStillSec += safeDt;
            if (brain.standStillSec >= 2.0) {
              npc.tagDisguise = brain.propType;
            }
          }
        } else if (hasDisguiseProp && ghostDist > 13.5 && now >= brain.nextHideTryAt) {
          brain.hideUntil = now + 6500 + Math.random() * 4500;
          brain.nextHideTryAt = brain.hideUntil + 9000 + Math.random() * 8000;
          brain.standStillSec = 0;
          shouldMove = false;
        }

        if (shouldMove) {
          npc.tagDisguise = null;
          brain.standStillSec = 0;
          const wp = OUTDOOR_WAYPOINTS[brain.waypointIdx % OUTDOOR_WAYPOINTS.length];
          if (Math.hypot(wp[0] - npc.x, wp[1] - npc.z) < 2.5) {
            brain.waypointIdx = (brain.waypointIdx + 1 + Math.floor(Math.random() * 3)) % OUTDOOR_WAYPOINTS.length;
          }
          const targetWp = OUTDOOR_WAYPOINTS[brain.waypointIdx % OUTDOOR_WAYPOINTS.length];
          let wx = targetWp[0] - npc.x;
          let wz = targetWp[1] - npc.z;
          const wLen = Math.hypot(wx, wz) || 1;
          wx /= wLen;
          wz /= wLen;

          if (ghostParticipant && ghostDist < 17) {
            let fx = npc.x - ghostParticipant.x;
            let fz = npc.z - ghostParticipant.z;
            const fLen = Math.hypot(fx, fz) || 1;
            fx /= fLen;
            fz /= fLen;
            const weight = ghostDist < 9 ? 1.85 : 1.0;
            dirX = fx * weight + wx * 0.45;
            dirZ = fz * weight + wz * 0.45;
          } else {
            dirX = wx;
            dirZ = wz;
          }
        }
      }

      if (shouldMove) {
        const len = Math.hypot(dirX, dirZ);
        if (len > 0.001) {
          let vx = dirX / len;
          let vz = dirZ / len;

          // Obstacle anti-stuck slide steer
          if (brain.stuckTimer > 0.35) {
            const ang = brain.escapeTurnDir * 1.15;
            const cos = Math.cos(ang);
            const sin = Math.sin(ang);
            const rx = vx * cos - vz * sin;
            const rz = vx * sin + vz * cos;
            vx = rx;
            vz = rz;
          }

          const [nx, nz] = resolveOutdoorNpcCollisions(
            npc.x + vx * speed * safeDt,
            npc.z + vz * speed * safeDt
          );
          const moved = Math.hypot(nx - npc.x, nz - npc.z);
          if (moved < speed * safeDt * 0.28) {
            brain.stuckTimer += safeDt;
            if (brain.stuckTimer > 1.4) {
              brain.escapeTurnDir *= -1;
              brain.waypointIdx = (brain.waypointIdx + 2) % OUTDOOR_WAYPOINTS.length;
              brain.stuckTimer = 0.4;
            }
          } else {
            brain.stuckTimer = Math.max(0, brain.stuckTimer - safeDt * 2);
          }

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
      sceneId: 'wutai',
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
