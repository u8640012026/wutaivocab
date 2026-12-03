/**
 * Data-driven 3D Indoor Manifest for Wutai Elementary School Classroom (霧臺國小英語教室).
 * Expanded to 30 interactive student desks & chairs (6 columns x 5 rows) with wide aisles
 * so a full 30-student class + teacher can sit, walk, and complete quests simultaneously.
 */

export const WUTAI_SCHOOL_INDOOR = {
  worldId: 'wutai_school_indoor',
  sceneType: 'indoor',
  parentWorldId: 'wutai',
  locationId: 'school',
  titleZh: '霧臺國小英語教室',
  titleEn: 'Wutai Elementary Classroom',
  roomSize: { width: 20, depth: 18, height: 5.0 },
  spawnPoint: [0, 7.2],
  spawnYaw: 0,
  exitDoor: {
    position: [0, 8.45],
    triggerRadius: 1.7,
    labelZh: '走出教室回到小鎮'
  },
  blackboard: {
    position: [0, 2.45, -8.82],
    width: 7.6,
    height: 2.2,
    greetingEn: 'Good morning! Welcome to Wutai Elementary School!'
  },
  podium: {
    stagePos: [0, -7.35],
    stageSize: [9.6, 0.24, 2.4],
    deskPos: [-2.2, -7.15],
    deskSize: [2.0, 0.9, 0.88]
  },
  windows: [
    { wall: 'left', z: -4.6 },
    { wall: 'left', z: 0.0 },
    { wall: 'left', z: 4.6 }
  ],
  bookshelf: {
    position: [8.5, -7.8],
    size: [2.1, 2.4, 0.7]
  },
  bulletinBoard: {
    position: [9.84, 2.3, 0.0],
    width: 4.8,
    height: 1.9
  },
  // 6 columns x 5 rows = 30 interactive student desk + chair pairs with a 4m wide central aisle
  desks: (() => {
    const items = [];
    const cols = [-7.0, -4.5, -2.0, 2.0, 4.5, 7.0];
    const rows = [-3.4, -1.2, 1.0, 3.2, 5.4];
    let idx = 1;
    rows.forEach((rz) => {
      cols.forEach((cx) => {
        items.push({
          id: `desk_${idx}`,
          label: `座位 ${idx}`,
          deskPos: [cx, rz],
          deskSize: [1.48, 0.76, 0.84],
          seatPos: [cx, rz + 0.72],
          seatYaw: Math.PI, // Facing -Z (north toward blackboard)
          seatHeight: 0.46
        });
        idx += 1;
      });
    });
    return items;
  })(),
  // Principal patrolling smoothly down the wide center aisle & front/back paths
  principalNpc: {
    locationId: 'school',
    startPosition: [1.8, -6.1],
    bodyColor: 0x1e3a8a,
    headColor: 0xfde68a,
    accentColor: 0x38bdf8,
    triggerRadius: 2.8,
    walkSpeed: 1.8,
    pauseSeconds: 2.3,
    waypoints: [
      [1.8, -6.1],
      [0.0, -5.0],
      [0.0, 4.4],
      [-5.6, 6.6],
      [5.6, 6.6],
      [0.0, -4.8],
      [6.8, -6.2]
    ]
  },
  // Visiting Teacher (Mario / Ibu) strolling inside classroom after daily outdoor meeting
  visitingTeacherNpc: {
    locationId: 'visiting_teacher',
    startPosition: [-4.8, -6.0],
    triggerRadius: 2.8,
    walkSpeed: 1.65,
    pauseSeconds: 2.4,
    waypoints: [
      [-4.8, -6.0],
      [0.0, -4.5],
      [0.0, 2.2],
      [4.8, 6.4],
      [-4.8, 6.4],
      [-8.4, 2.2],
      [-8.4, -5.0]
    ]
  }
};
