/**
 * Data-driven 3D Indoor Manifest for Wutai Bus Station (霧臺客運站).
 * Layout (18m x 14m, height 5.0m):
 * - North-West [-5.2, -4.4]: Ticket Booth & Station Master Eagle (雄鷹站長)
 * - North Wall [0.6, -6.5]: Bus Timetable & Route Map Board
 * - West Wall [-7.6, 0.2]: World Postcard & Metro Card Kiosk
 * - East Bay [6.2, -1.2]: Indoor Bus Platform & Green Wutai Shuttle Bus
 * - South-East [6.4, 3.6]: Mountain Bicycle Rack
 * - South-West [-3.4..0.2, 2.2]: Waiting Benches (4 seats)
 * - South Center [0, 6.45]: Exit Door back to Wutai Town
 * Note: allowInTag is true (public transit hall open during Tag; non-Tag interactions auto-disabled).
 */
export const WUTAI_STATION_INDOOR = {
  worldId: 'wutai_station_indoor',
  sceneType: 'indoor',
  indoorKind: 'station',
  parentWorldId: 'wutai',
  locationId: 'station',
  allowInTag: true,
  titleZh: '霧臺客運站',
  titleEn: 'Wutai Bus Station',
  roomSize: { width: 18, depth: 14, height: 5.0 },
  spawnPoint: [0, 3.8],
  spawnYaw: 0,
  defaultCamDistance: 5.4,
  defaultCamPitch: 0.32,
  exitDoor: {
    position: [0, 6.45],
    triggerRadius: 1.75,
    labelZh: '走出車站回到小鎮',
    labelEn: 'Exit Station'
  },
  counterNpc: {
    locationId: 'station',
    nameZh: '雄鷹站長 (Station Master Eagle)',
    nameEn: 'Station Master Eagle',
    avatar: '🦅',
    startPosition: [-5.2, -4.4],
    bodyColor: 0x78350f,
    headColor: 0xfef3c7,
    accentColor: 0xea580c,
    triggerRadius: 3.2
  },
  seats: [
    {
      id: 'station_bench_1',
      label: '候車長椅 1',
      labelEn: 'Waiting Seat 1',
      position: [-4.2, 2.2],
      yaw: 0,
      seatHeight: 0.45
    },
    {
      id: 'station_bench_2',
      label: '候車長椅 2',
      labelEn: 'Waiting Seat 2',
      position: [-3.0, 2.2],
      yaw: 0,
      seatHeight: 0.45
    },
    {
      id: 'station_bench_3',
      label: '候車長椅 3',
      labelEn: 'Waiting Seat 3',
      position: [-1.4, 2.2],
      yaw: 0,
      seatHeight: 0.45
    },
    {
      id: 'station_bench_4',
      label: '候車長椅 4',
      labelEn: 'Waiting Seat 4',
      position: [-0.2, 2.2],
      yaw: 0,
      seatHeight: 0.45
    }
  ],
  customers: [
    {
      id: 'station_traveler_1',
      position: [-6.4, 2.5],
      yaw: Math.PI * 0.35,
      outfit: {
        skin: 'warm',
        hairStyle: 'short',
        hairColor: '#1e293b',
        topStyle: 'jacket',
        topColor: '#ea580c',
        bottomStyle: 'pants',
        bottomColor: '#1e293b',
        shoeColor: '#f8fafc',
        hat: 'cap',
        accessory: 'none'
      }
    },
    {
      id: 'station_traveler_2',
      position: [1.6, -3.5],
      yaw: -Math.PI * 0.15,
      outfit: {
        skin: 'light',
        hairStyle: 'ponytail',
        hairColor: '#3b2f2f',
        topStyle: 'hoodie',
        topColor: '#0ea5e9',
        bottomStyle: 'pants',
        bottomColor: '#334155',
        shoeColor: '#fbbf24',
        hat: 'none',
        accessory: 'glasses'
      }
    }
  ],
  interactiveProps: [
    {
      id: 'station_timetable',
      nameZh: '客運時刻表與路線圖',
      nameEn: 'Bus Timetable & Route Map',
      icon: '🕒',
      pos: [0.6, 2.1, -6.5],
      sentenceEn: 'I go to Pingtung by bus, and go to Kaohsiung by train!',
      sentenceZh: '搭綠色客運去屏東，再轉乘火車 (by train) 去高雄！'
    },
    {
      id: 'station_postcard_kiosk',
      nameZh: '世界旅遊出發機（倫敦／雪梨）',
      nameEn: 'World Travel Kiosk (London / Sydney)',
      icon: '🌍',
      pos: [-7.7, 1.3, 0.2],
      specialAction: 'world_travel',
      sentenceEn: 'Where do you want to travel? Let us visit London or Sydney!',
      sentenceZh: '選擇想探索的異國城市：倫敦大笨鐘或雪梨歌劇院！'
    },
    {
      id: 'station_wutai_bus',
      nameZh: '霧臺跨國觀光專車（去旅遊！）',
      nameEn: 'Wutai World Travel Shuttle (Go Travel!)',
      icon: '🚌',
      pos: [6.2, 1.2, -1.2],
      specialAction: 'world_travel',
      sentenceEn: 'All aboard! Choose a world city to explore from Wutai Station!',
      sentenceZh: '請上車！從霧臺車站出發前往倫敦或雪梨展開異國散步！'
    },
    {
      id: 'station_bike_rack',
      nameZh: '山林自行車停放區',
      nameEn: 'Mountain Bicycle Rack',
      icon: '🚲',
      pos: [6.4, 0.9, 3.6],
      sentenceEn: 'I go to school by bike! Ring the bell and wear a helmet.',
      sentenceZh: '騎腳踏車 (by bike) 漫遊山林，記得戴安全帽並按鈴鐺喔！'
    }
  ]
};
