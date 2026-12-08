/**
 * Data-driven 3D Manifest for Flying Squirrel Park (飛鼠公園 — 44m x 44m 大型生態園區).
 * Zones:
 * - West Gate [-20.5, 0]: Park Entrance & Exit back to Wutai Town
 * - Center [0, 0]: Ecological Lake, Cross Wooden Bridges, Island Gazebo & Circular Boardwalk
 * - North-West [-12.8, -11.8]: Elder Squirrel's Eco-Sport Kiosk (飛鼠長老運動小舖)
 * - South-West [-13.5, 13.0]: Kids' Playground (Slide, Swing, Seesaw & Safety Mat)
 * - North-East [13.5, -13.0]: Dawu Mountain Seasonal Eco Observation Board
 * - South-East [13.5, 13.0]: Meadow Flowerbed & Butterfly Garden
 * Note: allowInTag is true (large open park arena for Tag chases).
 */
export const WUTAI_PARK_INDOOR = {
  worldId: 'wutai_park_indoor',
  sceneType: 'indoor',
  indoorKind: 'park',
  isOutdoorPark: true,
  parentWorldId: 'wutai',
  locationId: 'park',
  allowInTag: true,
  titleZh: '飛鼠公園',
  titleEn: 'Flying Squirrel Park',
  roomSize: { width: 44, depth: 44, height: 14 },
  spawnPoint: [-18.2, 0],
  spawnYaw: -Math.PI / 2,
  defaultCamDistance: 14.0,
  defaultCamPitch: 0.46,
  exitDoor: {
    position: [-20.5, 0],
    triggerRadius: 2.1,
    labelZh: '走出公園回到小鎮',
    labelEn: 'Exit Park'
  },
  counterNpc: {
    locationId: 'park',
    nameZh: '飛鼠長老 (Elder Squirrel)',
    nameEn: 'Elder Squirrel',
    avatar: '🐿️',
    startPosition: [-12.8, -11.8],
    bodyColor: 0x92400e,
    headColor: 0xfdba74,
    accentColor: 0x0d9488,
    triggerRadius: 3.4
  },
  seats: [
    {
      id: 'park_bench_north',
      label: '北側湖畔長椅',
      labelEn: 'North Lakeside Bench',
      position: [0, -10.8],
      yaw: 0,
      seatHeight: 0.45
    },
    {
      id: 'park_bench_south',
      label: '南側湖畔長椅',
      labelEn: 'South Lakeside Bench',
      position: [0, 10.8],
      yaw: Math.PI,
      seatHeight: 0.45
    },
    {
      id: 'park_bench_east',
      label: '東側湖畔長椅',
      labelEn: 'East Lakeside Bench',
      position: [10.8, 0],
      yaw: -Math.PI / 2,
      seatHeight: 0.45
    },
    {
      id: 'park_gazebo_seat',
      label: '湖心涼亭休憩座',
      labelEn: 'Gazebo Rest Seat',
      position: [0, -1.2],
      yaw: 0,
      seatHeight: 0.45
    }
  ],
  customers: [
    {
      id: 'park_visitor_1',
      position: [12.5, -10.8],
      yaw: -Math.PI * 0.35,
      outfit: {
        skin: 'warm',
        hairStyle: 'ponytail',
        hairColor: '#1e293b',
        topStyle: 'hoodie',
        topColor: '#10b981',
        bottomStyle: 'shorts',
        bottomColor: '#334155',
        shoeColor: '#f8fafc',
        hat: 'cap',
        accessory: 'none'
      }
    },
    {
      id: 'park_visitor_2',
      position: [-9.2, 13.5],
      yaw: Math.PI * 0.75,
      outfit: {
        skin: 'light',
        hairStyle: 'short',
        hairColor: '#3b2f2f',
        topStyle: 'jacket',
        topColor: '#f59e0b',
        bottomStyle: 'pants',
        bottomColor: '#1e293b',
        shoeColor: '#38bdf8',
        hat: 'none',
        accessory: 'glasses'
      }
    }
  ],
  interactiveProps: [
    {
      id: 'park_slide',
      nameZh: '彩虹溜滑梯 (Slide)',
      nameEn: 'Rainbow Slide',
      icon: '🛝',
      pos: [-15.8, 1.4, 11.2],
      sentenceEn: 'Whee! Let us go down the slide in the park!',
      sentenceZh: '咻！一起來玩公園的彩虹溜滑梯 (slide) 吧！'
    },
    {
      id: 'park_swing',
      nameZh: '雙人盪鞦韆 (Swing)',
      nameEn: 'Park Swing',
      icon: '🎠',
      pos: [-10.8, 1.5, 11.2],
      sentenceEn: 'Push me higher on the swing! It is sunny and breezy.',
      sentenceZh: '推我盪高一點！陽光微風下的鞦韆 (swing) 真舒服！'
    },
    {
      id: 'park_seesaw',
      nameZh: '快樂翹翹板 (Seesaw)',
      nameEn: 'Happy Seesaw',
      icon: '⚖️',
      pos: [-13.4, 0.9, 15.6],
      sentenceEn: 'Up and down on the seesaw with my best friend!',
      sentenceZh: '和好朋友一起玩上上下下的翹翹板 (seesaw)！'
    },
    {
      id: 'park_eco_board',
      nameZh: '大武山生態觀察看板',
      nameEn: 'Dawu Eco Observation Board',
      icon: '🦋',
      pos: [13.5, 1.5, -13.0],
      sentenceEn: 'Look at the white lilies, butterflies, and four seasons in Wutai!',
      sentenceZh: '觀察大武山的純白百合、彩蝶與春夏秋冬四季風景！'
    },
    {
      id: 'park_gazebo',
      nameZh: '湖心觀景涼亭',
      nameEn: 'Lakeside Island Gazebo',
      icon: '🏞️',
      pos: [0, 1.6, 0],
      sentenceEn: 'Take a rest at the gazebo and watch the ripples on the lake.',
      sentenceZh: '在湖心涼亭休息一下，欣賞生態湖上的微風水波！'
    }
  ]
};
