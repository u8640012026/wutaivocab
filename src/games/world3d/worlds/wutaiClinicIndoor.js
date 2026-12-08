/**
 * Data-driven 3D Indoor Manifest for Owl Health Clinic (貓頭鷹診所).
 * Layout (16m x 14m):
 * - North-West [-4.4, -4.3]: Reception & Pharmacy Counter with Dr. Owl (貓頭鷹醫師)
 * - North-East [4.4, -4.2]: Examination Bed & Medical Cart
 * - West Wall [-6.8, -0.5]: Eye Chart, Health Scale & Medicine Cabinet
 * - South-West [-4.6, 3.2]: Waiting Chairs & Warm Water Dispenser
 * - South Center [0, 6.45]: Exit Door back to Wutai Town
 * Note: allowInTag is false (clinic is not a public Tag arena).
 */
export const WUTAI_CLINIC_INDOOR = {
  worldId: 'wutai_clinic_indoor',
  sceneType: 'indoor',
  indoorKind: 'clinic',
  parentWorldId: 'wutai',
  locationId: 'clinic',
  allowInTag: false,
  titleZh: '貓頭鷹診所',
  titleEn: 'Owl Health Clinic',
  roomSize: { width: 16, depth: 14, height: 4.6 },
  spawnPoint: [0, 3.6],
  spawnYaw: 0,
  defaultCamDistance: 5.0,
  defaultCamPitch: 0.32,
  exitDoor: {
    position: [0, 6.45],
    triggerRadius: 1.7,
    labelZh: '走出診所回到小鎮',
    labelEn: 'Exit Clinic'
  },
  counterNpc: {
    locationId: 'clinic',
    nameZh: '貓頭鷹醫師 (Dr. Owl)',
    nameEn: 'Dr. Owl',
    avatar: '🦉',
    startPosition: [-4.4, -4.3],
    bodyColor: 0xf8fafc,
    headColor: 0x94a3b8,
    accentColor: 0x0284c7,
    triggerRadius: 3.1
  },
  seats: [
    {
      id: 'clinic_chair_1',
      label: '候診椅 1',
      labelEn: 'Waiting Chair 1',
      position: [-5.6, 3.2],
      yaw: 0,
      seatHeight: 0.45
    },
    {
      id: 'clinic_chair_2',
      label: '候診椅 2',
      labelEn: 'Waiting Chair 2',
      position: [-4.4, 3.2],
      yaw: 0,
      seatHeight: 0.45
    },
    {
      id: 'clinic_chair_3',
      label: '候診椅 3',
      labelEn: 'Waiting Chair 3',
      position: [-3.2, 3.2],
      yaw: 0,
      seatHeight: 0.45
    }
  ],
  customers: [
    {
      id: 'clinic_patient_1',
      position: [2.8, 2.8],
      yaw: -Math.PI * 0.65,
      outfit: {
        skin: 'warm',
        hairStyle: 'ponytail',
        hairColor: '#1e293b',
        topStyle: 'hoodie',
        topColor: '#38bdf8',
        bottomStyle: 'pants',
        bottomColor: '#334155',
        shoeColor: '#f8fafc',
        hat: 'none',
        accessory: 'none'
      }
    }
  ],
  interactiveProps: [
    {
      id: 'clinic_eye_chart',
      nameZh: '視力檢查表',
      nameEn: 'Eye Chart',
      icon: '👀',
      pos: [-6.8, 1.8, -1.6],
      sentenceEn: 'Look at the eye chart. My eyes are healthy!',
      sentenceZh: '看看視力檢查表！我的眼睛很健康喔！'
    },
    {
      id: 'clinic_health_scale',
      nameZh: '身高體重計',
      nameEn: 'Health Scale',
      icon: '⚖️',
      pos: [-6.4, 1.0, 0.8],
      sentenceEn: 'Stand on the scale and drink warm water every day.',
      sentenceZh: '站上身高體重計量一量，每天多喝溫開水！'
    },
    {
      id: 'clinic_exam_bed',
      nameZh: '健康診療床',
      nameEn: 'Examination Bed',
      icon: '🩺',
      pos: [4.5, 0.8, -4.1],
      sentenceEn: 'I have a fever and a sore throat. Dr. Owl can help!',
      sentenceZh: '發燒或喉嚨痛時，貓頭鷹醫師會細心幫你檢查！'
    },
    {
      id: 'clinic_medicine_shelf',
      nameZh: '薄荷潤喉糖與保健櫃',
      nameEn: 'Health Supply Cabinet',
      icon: '🩹',
      pos: [0.6, 1.1, -6.1],
      sentenceEn: 'Use a Band-Aid when your hand hurts, and rest well.',
      sentenceZh: '擦傷時貼上 OK 繃，感冒時含一顆薄荷潤喉糖多休息！'
    },
    {
      id: 'clinic_water_dispenser',
      nameZh: '溫開水飲水機',
      nameEn: 'Warm Water Dispenser',
      icon: '🍶',
      pos: [-6.4, 1.1, 3.6],
      sentenceEn: 'Drink more warm water to prevent a cold and toothache.',
      sentenceZh: '多喝溫水、早晚刷牙，遠離感冒與牙痛！'
    }
  ]
};
