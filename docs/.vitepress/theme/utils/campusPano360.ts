export type PanoSceneId = 'east_minghu' | 'west_hetang'

export type PanoPresetId = 'dawn' | 'noon' | 'sunset' | 'night'

export type PanoHotspotCategory = 'landmark' | 'academic' | 'water' | 'gate'

export interface PanoHotspot {
  id: string
  name: string
  subtitle: string
  yawDeg: number
  pitchDeg: number
  category: PanoHotspotCategory
}

export interface PanoSceneConfig {
  id: PanoSceneId
  label: string
  campus: string
  locationNote: string
  posterPath: string
  albedo2kPath: string
  albedo4kPath: string
  normalPath: string
  depthPath: string
  semanticPath: string
  initialYawDeg: number
  initialPitchDeg: number
  initialFovDeg: number
  hotspots: readonly PanoHotspot[]
}

export interface PanoLightingPreset {
  id: PanoPresetId
  label: string
  timeOfDay: number
  sunAzimuthDeg: number
  sunElevationDeg: number
  sunColor: [number, number, number]
  ambientColor: [number, number, number]
  skyTopColor: [number, number, number]
  skyHorizonColor: [number, number, number]
  fogColor: [number, number, number]
  fogStrength: number
  nightGlow: number
  exposure: number
}

export interface ComputedLightingState {
  timeOfDay: number
  sunAzimuthDeg: number
  sunElevationDeg: number
  sunDirection: [number, number, number]
  sunColor: [number, number, number]
  ambientColor: [number, number, number]
  skyTopColor: [number, number, number]
  skyHorizonColor: [number, number, number]
  fogColor: [number, number, number]
  fogStrength: number
  nightGlow: number
  exposure: number
  skyBlend: number
  waterDarken: number
}

export interface ProjectedHotspot {
  id: string
  name: string
  subtitle: string
  category: PanoHotspotCategory
  x: number
  y: number
  visible: boolean
}

export const PANO_SCENES: readonly PanoSceneConfig[] = [
  {
    id: 'east_minghu',
    label: '东校区 · 明湖畔',
    campus: '龙湖东校区（曹山路 962 号）',
    locationNote: '机位位于明湖南岸广场：正前跨湖为图书馆，左侧广学楼，右侧艺术楼与实验楼群，背后南门礼仪广场。',
    posterPath: '/panos/east_minghu_poster.webp',
    albedo2kPath: '/panos/east_minghu_albedo_2k.webp',
    albedo4kPath: '/panos/east_minghu_albedo_4k.webp',
    normalPath: '/panos/east_minghu_normal.webp',
    depthPath: '/panos/east_minghu_depth.webp',
    semanticPath: '/panos/east_minghu_semantic.webp',
    initialYawDeg: 0,
    initialPitchDeg: 3,
    initialFovDeg: 74,
    hotspots: [
      {
        id: 'east_library',
        name: '东校图书馆',
        subtitle: '共 8 层主馆 · 正北方向',
        yawDeg: 0,
        pitchDeg: 6.5,
        category: 'landmark',
      },
      {
        id: 'east_minghu_water',
        name: '明湖',
        subtitle: '湖面支持昼夜波纹与反光变化',
        yawDeg: 0,
        pitchDeg: -16,
        category: 'water',
      },
      {
        id: 'east_art',
        name: '艺术楼方向',
        subtitle: '东北侧（含钢琴形报告厅建筑群）',
        yawDeg: 62,
        pitchDeg: 3.5,
        category: 'academic',
      },
      {
        id: 'east_lab',
        name: '实验楼 / 明德方向',
        subtitle: '东侧教学实验楼群',
        yawDeg: 118,
        pitchDeg: 5,
        category: 'academic',
      },
      {
        id: 'east_guangxue',
        name: '广学楼方向',
        subtitle: '西侧机房与教学楼',
        yawDeg: -112,
        pitchDeg: 5.5,
        category: 'academic',
      },
      {
        id: 'east_south_gate',
        name: '礼仪广场 / 南门',
        subtitle: '南侧主入口方向（龙湖春天小吃街）',
        yawDeg: 180,
        pitchDeg: 3,
        category: 'gate',
      },
    ],
  },
  {
    id: 'west_hetang',
    label: '西校区 · 荷塘畔',
    campus: '龙湖西校区（宏业路 255 号）',
    locationNote: '机位位于荷塘旁步道：跨塘正对西校图书馆，左侧法桐后为思源楼与 14 层地标通慧楼，两侧衔接东门。',
    posterPath: '/panos/west_hetang_poster.webp',
    albedo2kPath: '/panos/west_hetang_albedo_2k.webp',
    albedo4kPath: '/panos/west_hetang_albedo_4k.webp',
    normalPath: '/panos/west_hetang_normal.webp',
    depthPath: '/panos/west_hetang_depth.webp',
    semanticPath: '/panos/west_hetang_semantic.webp',
    initialYawDeg: 56,
    initialPitchDeg: 3,
    initialFovDeg: 74,
    hotspots: [
      {
        id: 'west_library',
        name: '西校图书馆',
        subtitle: '跨荷塘可见南北主楼',
        yawDeg: 61,
        pitchDeg: 5.5,
        category: 'landmark',
      },
      {
        id: 'west_lotus_pond',
        name: '荷塘',
        subtitle: '睡莲与垂柳岸线 · 可开动态涟漪',
        yawDeg: 45,
        pitchDeg: -15,
        category: 'water',
      },
      {
        id: 'west_tonghui',
        name: '通慧楼',
        subtitle: '14 层两校区最高教学楼（选课代码 XJTH）',
        yawDeg: -101,
        pitchDeg: 17,
        category: 'landmark',
      },
      {
        id: 'west_siyuan',
        name: '思源楼 / 办公楼方向',
        subtitle: '法桐大道内侧教学与行政区',
        yawDeg: -31,
        pitchDeg: 5.5,
        category: 'academic',
      },
      {
        id: 'west_east_gate',
        name: '西校东门方向',
        subtitle: '宏业路主入口 · 往来 117 路公交',
        yawDeg: 180,
        pitchDeg: 2.5,
        category: 'gate',
      },
    ],
  },
] as const

export const LIGHTING_PRESETS: readonly PanoLightingPreset[] = [
  {
    id: 'dawn',
    label: '清晨薄雾',
    timeOfDay: 0.24,
    sunAzimuthDeg: 75,
    sunElevationDeg: 14,
    sunColor: [1.0, 0.83, 0.66],
    ambientColor: [0.64, 0.72, 0.86],
    skyTopColor: [0.42, 0.63, 0.88],
    skyHorizonColor: [0.96, 0.82, 0.72],
    fogColor: [0.85, 0.84, 0.88],
    fogStrength: 0.26,
    nightGlow: 0.14,
    exposure: 1.0,
  },
  {
    id: 'noon',
    label: '晴昼正午',
    timeOfDay: 0.5,
    sunAzimuthDeg: 18,
    sunElevationDeg: 58,
    sunColor: [1.0, 0.98, 0.94],
    ambientColor: [0.76, 0.84, 0.94],
    skyTopColor: [0.35, 0.62, 0.93],
    skyHorizonColor: [0.78, 0.88, 0.96],
    fogColor: [0.8, 0.88, 0.95],
    fogStrength: 0.06,
    nightGlow: 0.0,
    exposure: 1.02,
  },
  {
    id: 'sunset',
    label: '黄金落日',
    timeOfDay: 0.76,
    sunAzimuthDeg: -68,
    sunElevationDeg: 10,
    sunColor: [1.0, 0.56, 0.28],
    ambientColor: [0.46, 0.36, 0.54],
    skyTopColor: [0.22, 0.27, 0.54],
    skyHorizonColor: [0.98, 0.54, 0.3],
    fogColor: [0.78, 0.48, 0.42],
    fogStrength: 0.2,
    nightGlow: 0.22,
    exposure: 0.98,
  },
  {
    id: 'night',
    label: '蓝调夜色',
    timeOfDay: 0.96,
    sunAzimuthDeg: -120,
    sunElevationDeg: 22,
    sunColor: [0.36, 0.52, 0.84],
    ambientColor: [0.16, 0.22, 0.36],
    skyTopColor: [0.04, 0.07, 0.17],
    skyHorizonColor: [0.12, 0.18, 0.33],
    fogColor: [0.08, 0.12, 0.22],
    fogStrength: 0.24,
    nightGlow: 0.82,
    exposure: 0.96,
  },
] as const

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v))
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function lerpColor(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number
): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
}

/** Convert yaw/pitch in panorama degrees (0 deg = +Z center, +yaw = right, +pitch = up) to unit vector. */
export function sphericalToCartesian(yawDeg: number, pitchDeg: number): [number, number, number] {
  const yaw = (yawDeg * Math.PI) / 180
  const pitch = (pitchDeg * Math.PI) / 180
  const cosP = Math.cos(pitch)
  return [Math.sin(yaw) * cosP, Math.sin(pitch), Math.cos(yaw) * cosP]
}

/**
 * Interpolate coherent lighting uniforms across the full cycle:
 * 0.00 = night -> 0.24 = dawn -> 0.50 = noon -> 0.76 = sunset -> 1.00 = night.
 */
export function computeLightingState(timeOfDay: number, sunAzimuthOverrideDeg?: number): ComputedLightingState {
  const t = ((timeOfDay % 1) + 1) % 1
  const keyStops: Array<{ at: number; preset: PanoLightingPreset }> = [
    { at: 0.0, preset: LIGHTING_PRESETS[3] },
    { at: 0.24, preset: LIGHTING_PRESETS[0] },
    { at: 0.5, preset: LIGHTING_PRESETS[1] },
    { at: 0.76, preset: LIGHTING_PRESETS[2] },
    { at: 1.0, preset: LIGHTING_PRESETS[3] },
  ]

  let left = keyStops[0]
  let right = keyStops[keyStops.length - 1]
  for (let i = 0; i < keyStops.length - 1; i++) {
    if (t >= keyStops[i].at && t <= keyStops[i + 1].at) {
      left = keyStops[i]
      right = keyStops[i + 1]
      break
    }
  }

  const span = Math.max(1e-5, right.at - left.at)
  const rawMix = clamp01((t - left.at) / span)
  const smooth = rawMix * rawMix * (3 - 2 * rawMix)

  const sunAzimuthDeg =
    typeof sunAzimuthOverrideDeg === 'number'
      ? sunAzimuthOverrideDeg
      : lerp(left.preset.sunAzimuthDeg, right.preset.sunAzimuthDeg, smooth)
  const sunElevationDeg = lerp(left.preset.sunElevationDeg, right.preset.sunElevationDeg, smooth)
  const nightGlow = lerp(left.preset.nightGlow, right.preset.nightGlow, smooth)
  const fogStrength = lerp(left.preset.fogStrength, right.preset.fogStrength, smooth)
  const exposure = lerp(left.preset.exposure, right.preset.exposure, smooth)

  // At pure noon preset (t close to 0.5), preserve more of the crisp generated daylight sky;
  // strengthen analytical sky grading around dawn, sunset, and night.
  const noonDist = Math.abs(t - 0.5) / 0.5
  const skyBlend = clamp01(0.18 + noonDist * 0.82)
  const waterDarken = clamp01(0.08 + nightGlow * 0.65)

  return {
    timeOfDay: t,
    sunAzimuthDeg,
    sunElevationDeg,
    sunDirection: sphericalToCartesian(sunAzimuthDeg, sunElevationDeg),
    sunColor: lerpColor(left.preset.sunColor, right.preset.sunColor, smooth),
    ambientColor: lerpColor(left.preset.ambientColor, right.preset.ambientColor, smooth),
    skyTopColor: lerpColor(left.preset.skyTopColor, right.preset.skyTopColor, smooth),
    skyHorizonColor: lerpColor(left.preset.skyHorizonColor, right.preset.skyHorizonColor, smooth),
    fogColor: lerpColor(left.preset.fogColor, right.preset.fogColor, smooth),
    fogStrength,
    nightGlow,
    exposure,
    skyBlend,
    waterDarken,
  }
}

/**
 * Inverse-project a 3D spherical landmark direction onto normalized screen pixel coordinates,
 * matching the analytic rectilinear/Little-Planet camera basis used in the GLSL shader.
 */
export function projectHotspotToScreen(
  hotspotYawDeg: number,
  hotspotPitchDeg: number,
  cameraYawDeg: number,
  cameraPitchDeg: number,
  fovDeg: number,
  width: number,
  height: number,
  littlePlanetMix = 0
): { x: number; y: number; visible: boolean } {
  if (width <= 0 || height <= 0 || littlePlanetMix > 0.35) {
    return { x: -9999, y: -9999, visible: false }
  }

  const target = sphericalToCartesian(hotspotYawDeg, hotspotPitchDeg)
  const cy = (cameraYawDeg * Math.PI) / 180
  const cp = (cameraPitchDeg * Math.PI) / 180

  const fwd: [number, number, number] = [Math.sin(cy) * Math.cos(cp), Math.sin(cp), Math.cos(cy) * Math.cos(cp)]
  const right: [number, number, number] = [Math.cos(cy), 0, -Math.sin(cy)]
  // Cross(fwd, right) matches +Y up when cy=0, cp=0
  const up: [number, number, number] = [
    fwd[1] * right[2] - fwd[2] * right[1],
    fwd[2] * right[0] - fwd[0] * right[2],
    fwd[0] * right[1] - fwd[1] * right[0],
  ]

  const zCam = target[0] * fwd[0] + target[1] * fwd[1] + target[2] * fwd[2]
  if (zCam <= 0.12) {
    return { x: -9999, y: -9999, visible: false }
  }

  const xCam = target[0] * right[0] + target[1] * right[1] + target[2] * right[2]
  const yCam = target[0] * up[0] + target[1] * up[1] + target[2] * up[2]

  const tanHalfY = Math.tan(((fovDeg * Math.PI) / 180) * 0.5)
  const aspect = width / height

  const ndcX = xCam / (zCam * tanHalfY * aspect)
  const ndcY = yCam / (zCam * tanHalfY)

  if (Math.abs(ndcX) > 0.95 || Math.abs(ndcY) > 0.9) {
    return { x: -9999, y: -9999, visible: false }
  }

  return {
    x: (ndcX * 0.5 + 0.5) * width,
    y: (-ndcY * 0.5 + 0.5) * height,
    visible: true,
  }
}

export function getSceneConfig(id: PanoSceneId): PanoSceneConfig {
  return PANO_SCENES.find((s) => s.id === id) ?? PANO_SCENES[0]
}
