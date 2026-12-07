/**
 * Data-driven 3D Indoor Manifest for Wild Boar Cinema (山豬影城).
 * Layout (20m x 22m, height 6.2m):
 * - South Outer Lobby (z > 3.0): Bright & luxurious red-carpet hall, movie poster lightboxes,
 *   golden stanchions, Ticket & Popcorn Counter [5.5, 6.2] (Boar Manager), Main Exit [0, 10.45].
 * - Gate Partition (z = 3.0): Ticket Check Archway — requires free movie ticket to enter screening hall.
 * - North Screening Hall (z < 3.0): Dimly lit red-carpet auditorium, giant screen at z = -10.4,
 *   3 stepped rows (4 left + center aisle + 4 right = 24 velvet seats).
 */

const buildCinemaSeats = () => {
  const rows = [
    { rowIdx: 1, z: -2.2, seatHeight: 0.45 },
    { rowIdx: 2, z: -0.2, seatHeight: 0.90 },
    { rowIdx: 3, z: 1.8, seatHeight: 1.35 }
  ];
  const xCols = [-5.4, -3.9, -2.4, -1.1, 1.1, 2.4, 3.9, 5.4];
  const seats = [];
  rows.forEach(({ rowIdx, z, seatHeight }) => {
    xCols.forEach((x, cIdx) => {
      const seatNum = cIdx + 1;
      seats.push({
        id: `cinema_r${rowIdx}_s${seatNum}`,
        label: `第 ${rowIdx} 排 ${seatNum} 號座`,
        labelEn: `Row ${rowIdx} Seat ${seatNum}`,
        position: [x, z],
        yaw: Math.PI,
        seatHeight,
        rowIdx
      });
    });
  });
  return seats;
};

export const WUTAI_CINEMA_INDOOR = {
  worldId: 'wutai_cinema_indoor',
  sceneType: 'indoor',
  indoorKind: 'cinema',
  parentWorldId: 'wutai',
  locationId: 'cinema',
  allowInTag: false,
  titleZh: '山豬影城',
  titleEn: 'Wild Boar Cinema',
  roomSize: { width: 20, depth: 22, height: 6.2 },
  spawnPoint: [0, 9.0],
  spawnYaw: Math.PI,
  theaterGateZ: 3.0,
  exitDoor: {
    position: [0, 10.45],
    triggerRadius: 1.85,
    labelZh: '走出影城回到小鎮',
    labelEn: 'Exit Cinema'
  },
  ticketBooth: {
    position: [5.5, 6.2],
    triggerRadius: 3.0,
    labelZh: '售票與爆米花櫃台',
    labelEn: 'Tickets & Popcorn'
  },
  counterNpc: {
    locationId: 'cinema',
    nameZh: '山豬店長 (Boar Manager)',
    nameEn: 'Boar Manager',
    avatar: '🐗',
    startPosition: [5.5, 6.2],
    bodyColor: 0x991b1b,
    headColor: 0x7f1d1d,
    accentColor: 0xfbbf24,
    triggerRadius: 3.0,
    isTicketCounter: true
  },
  seats: buildCinemaSeats(),
  customers: [
    {
      id: 'cinema_guest_1',
      position: [-5.8, 7.2],
      yaw: Math.PI * 0.75,
      outfit: {
        skin: 'warm',
        hairStyle: 'ponytail',
        hairColor: '#1e293b',
        topStyle: 'jacket',
        topColor: '#be123c',
        bottomStyle: 'pants',
        bottomColor: '#0f172a',
        shoeColor: '#f8fafc',
        hat: 'none',
        accessory: 'glasses'
      }
    },
    {
      id: 'cinema_guest_2',
      position: [-4.4, 8.3],
      yaw: -Math.PI * 0.25,
      outfit: {
        skin: 'light',
        hairStyle: 'short',
        hairColor: '#3b2f2f',
        topStyle: 'hoodie',
        topColor: '#f59e0b',
        bottomStyle: 'pants',
        bottomColor: '#334155',
        shoeColor: '#ffffff',
        hat: 'cap',
        accessory: 'none'
      }
    }
  ]
};
