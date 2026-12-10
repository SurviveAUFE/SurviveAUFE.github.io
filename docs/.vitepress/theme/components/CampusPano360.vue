<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { withBase } from 'vitepress'
import {
  LinearFilter,
  LinearSRGBColorSpace,
  Mesh,
  NoToneMapping,
  OrthographicCamera,
  PlaneGeometry,
  RepeatWrapping,
  ClampToEdgeWrapping,
  SRGBColorSpace,
  Scene,
  ShaderMaterial,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Texture,
} from '../utils/campusPano360Three'
import {
  LIGHTING_PRESETS,
  PANO_SCENES,
  computeLightingState,
  getSceneConfig,
  projectHotspotToScreen,
  type PanoPresetId,
  type PanoSceneId,
  type ProjectedHotspot,
} from '../utils/campusPano360'

const VERT_SHADER = /* glsl */ `
varying vec2 vNdc;
void main() {
  vNdc = position.xy;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

const FRAG_SHADER = /* glsl */ `
precision highp float;

varying vec2 vNdc;

uniform sampler2D uAlbedoMap;
uniform sampler2D uNormalMap;
uniform sampler2D uDepthMap;
uniform sampler2D uSemanticMap;

uniform float uTime;
uniform float uYaw;
uniform float uPitch;
uniform float uFovRad;
uniform float uAspect;
uniform float uLittlePlanet;
uniform float uRippleStrength;

uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uAmbientColor;
uniform vec3 uSkyTopColor;
uniform vec3 uSkyHorizonColor;
uniform vec3 uFogColor;
uniform float uFogStrength;
uniform float uNightGlow;
uniform float uSkyBlend;
uniform float uWaterDarken;
uniform float uExposure;

const float PI = 3.14159265359;

vec2 dirToEquirectUv(vec3 dir) {
  float phi = atan(dir.x, dir.z);
  float theta = asin(clamp(dir.y, -0.9995, 0.9995));
  return vec2(phi / (2.0 * PI) + 0.5, theta / PI + 0.5);
}

vec3 computeCameraRay(vec2 ndc) {
  vec3 fwd = vec3(sin(uYaw) * cos(uPitch), sin(uPitch), cos(uYaw) * cos(uPitch));
  vec3 right = vec3(cos(uYaw), 0.0, -sin(uYaw));
  vec3 up = cross(fwd, right);

  float tanHalfY = tan(uFovRad * 0.5);
  vec3 rectRay = normalize(fwd + right * (ndc.x * tanHalfY * uAspect) + up * (ndc.y * tanHalfY));

  // Stereographic Little Planet ray centered on nadir (-Y), rotated by current yaw
  vec2 p = vec2(ndc.x * uAspect, ndc.y) * 1.45;
  float r2 = dot(p, p);
  vec3 localPlanet = vec3(
    2.0 * p.x / (1.0 + r2),
    (r2 - 1.0) / (1.0 + r2),
    2.0 * p.y / (1.0 + r2)
  );
  float cy = cos(uYaw);
  float sy = sin(uYaw);
  vec3 planetRay = normalize(vec3(
    localPlanet.x * cy + localPlanet.z * sy,
    localPlanet.y,
    -localPlanet.x * sy + localPlanet.z * cy
  ));

  return normalize(mix(rectRay, planetRay, uLittlePlanet));
}

void main() {
  vec3 dir = computeCameraRay(vNdc);
  vec2 uv = dirToEquirectUv(dir);

  vec3 sem = texture2D(uSemanticMap, uv).rgb;
  float windowMask = sem.r;
  float skyMask = sem.g;
  float waterMask = sem.b;
  float depth = texture2D(uDepthMap, uv).r;

  // Organic water ripples (anisotropic horizontal lake waves, avoiding diagonal banding)
  float waveA = sin(uv.y * 240.0 + uTime * 1.4 + sin(uv.x * 64.0 - uTime * 0.9) * 1.8);
  float waveB = cos(uv.y * 390.0 - uTime * 1.8 + cos(uv.x * 110.0 + uTime * 1.1) * 1.5);
  float waveC = sin(uv.x * 48.0 + uv.y * 170.0 + uTime * 1.2);
  vec2 rippleGrad = vec2(waveC * 0.25 + (waveA - waveB) * 0.18, waveA * 0.55 + waveB * 0.45);
  vec2 sampleUv = clamp(
    uv + rippleGrad * (waterMask * uRippleStrength * 0.0014),
    vec2(0.0, 0.002),
    vec2(1.0, 0.998)
  );

  vec3 albedo = texture2D(uAlbedoMap, sampleUv).rgb;
  vec3 nRaw = texture2D(uNormalMap, sampleUv).rgb * 2.0 - 1.0;

  // Tangent frame aligned with equirectangular panorama sphere
  vec3 tRight = normalize(vec3(dir.z, 0.0, -dir.x + 1e-5));
  vec3 tUp = normalize(cross(dir, tRight));
  vec3 worldNormal = normalize(tRight * (-nRaw.x) + tUp * nRaw.y + (-dir) * max(nRaw.z, 0.12));

  // Analytical sky gradient + directional sun/moon halo
  float skyElev = clamp(dir.y * 1.35 + 0.05, 0.0, 1.0);
  vec3 analyticSky = mix(uSkyHorizonColor, uSkyTopColor, pow(skyElev, 0.65));
  float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
  float sunHalo = pow(sunDot, 10.0) * 0.45 + pow(sunDot, 160.0) * (1.2 - uNightGlow * 0.65);
  analyticSky += uSunColor * sunHalo * (1.0 - 0.35 * uNightGlow);

  // Preserve photographic cloud detail in daylight while transforming atmosphere at dawn/sunset/night
  float skyLuma = dot(albedo, vec3(0.299, 0.587, 0.114));
  vec3 modulatedPhotoSky = albedo * mix(vec3(1.0), analyticSky * 1.15, clamp(uSkyBlend * 0.85, 0.0, 1.0));
  vec3 finalSky = mix(modulatedPhotoSky, analyticSky * (0.72 + 0.45 * skyLuma), uSkyBlend * 0.72);
  finalSky += uSunColor * sunHalo * 0.65;

  // Relighting on geometry (buildings, trees, plaza)
  float nDotL = max(dot(worldNormal, normalize(uSunDir)), 0.0);
  float hemi = clamp(worldNormal.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 irrad = uAmbientColor * (0.48 + 0.52 * hemi) + uSunColor * (nDotL * (1.05 - 0.55 * uNightGlow));

  // Keep daylight noon close to natural photo albedo; smoothly apply directional relight across presets
  float relightMix = mix(0.28, 0.92, clamp(uSkyBlend, 0.0, 1.0));
  vec3 litTerrain = mix(albedo * (0.86 + 0.24 * nDotL), albedo * irrad * 1.12, relightMix);

  // Subtle rim warmth at golden hour
  float rim = pow(1.0 - max(dot(worldNormal, -dir), 0.0), 2.5);
  litTerrain += uSunColor * rim * 0.16 * (1.0 - uNightGlow);

  // Water Fresnel reflection + specular glitter
  vec3 waterN = normalize(vec3(rippleGrad.x * 0.09 * uRippleStrength, 1.0, rippleGrad.y * 0.09 * uRippleStrength));
  vec3 reflDir = reflect(dir, waterN);
  float reflElev = clamp(abs(reflDir.y) * 1.5, 0.0, 1.0);
  vec3 reflSky = mix(uSkyHorizonColor, uSkyTopColor, pow(reflElev, 0.7));
  float specSun = pow(max(dot(reflDir, normalize(uSunDir)), 0.0), mix(90.0, 32.0, uRippleStrength));
  float fresnel = clamp(0.14 + 0.75 * pow(1.0 - max(dot(waterN, -dir), 0.0), 3.0), 0.0, 0.9);
  vec3 litWater = mix(litTerrain * (1.0 - uWaterDarken * 0.45), reflSky, fresnel * 0.42);
  litWater += uSunColor * specSun * (0.75 - 0.35 * uNightGlow) * uRippleStrength;

  // Atmospheric distance haze (depth near=1 -> far=0)
  float distFactor = clamp(1.0 - depth, 0.0, 1.0);
  vec3 sceneCol = mix(litTerrain, litWater, waterMask);
  sceneCol = mix(sceneCol, uFogColor, distFactor * uFogStrength * 0.75);

  // Night & dusk emissive windows + campus streetlights (preserve glass frame texture)
  vec3 warmLamp = vec3(1.0, 0.72, 0.32);
  float glassTex = clamp(dot(albedo, vec3(0.4, 0.45, 0.35)) * 1.45 + 0.35, 0.35, 1.0);
  sceneCol += warmLamp * glassTex * windowMask * uNightGlow * 0.68 * (1.0 - waterMask);
  // Subtle warm shimmer reflected in water near lit shore buildings
  sceneCol += warmLamp * waterMask * uNightGlow * 0.05 * clamp(reflSky.r + 0.4, 0.0, 1.0);

  vec3 color = mix(sceneCol, finalSky, skyMask);

  // ACES-like soft filmic tone curve + exposure
  color *= uExposure;
  color = (color * (2.51 * color + 0.03)) / (color * (2.43 * color + 0.59) + 0.14);
  color = pow(clamp(color, 0.0, 1.0), vec3(1.0 / 1.04));

  gl_FragColor = vec4(color, 1.0);
}
`

const containerRef = ref<HTMLElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)

const activeSceneId = ref<PanoSceneId>('east_minghu')
const activePresetId = ref<PanoPresetId>('noon')
const timeOfDay = ref<number>(0.5)
const sunAzimuthDeg = ref<number>(18)
const customSunAzimuth = ref<boolean>(false)

const isInteractive = ref<boolean>(false)
const isLoading = ref<boolean>(false)
const loadProgress = ref<number>(0)
const loadError = ref<string>('')
const isFullscreen = ref<boolean>(false)
const isMobileViewport = ref<boolean>(false)

const isLittlePlanet = ref<boolean>(false)
const ripplesEnabled = ref<boolean>(true)
const showHotspots = ref<boolean>(true)
const activeHotspotId = ref<string | null>(null)

const viewportSize = ref({ width: 960, height: 460 })
const cameraState = ref({
  yawDeg: 0,
  pitchDeg: 3,
  fovDeg: 74,
  littlePlanetMix: 0,
})

const currentScene = computed(() => getSceneConfig(activeSceneId.value))
const activeHotspot = computed(
  () => currentScene.value.hotspots.find((h) => h.id === activeHotspotId.value) ?? null
)
const lightingState = computed(() =>
  computeLightingState(
    timeOfDay.value,
    customSunAzimuth.value ? sunAzimuthDeg.value : undefined
  )
)

const projectedHotspots = computed<ProjectedHotspot[]>(() => {
  if (!isInteractive.value || !showHotspots.value) return []
  const { width, height } = viewportSize.value
  const { yawDeg, pitchDeg, fovDeg, littlePlanetMix } = cameraState.value
  return currentScene.value.hotspots.map((spot) => {
    const proj = projectHotspotToScreen(
      spot.yawDeg,
      spot.pitchDeg,
      yawDeg,
      pitchDeg,
      fovDeg,
      width,
      height,
      littlePlanetMix
    )
    return {
      id: spot.id,
      name: spot.name,
      subtitle: spot.subtitle,
      category: spot.category,
      x: proj.x,
      y: proj.y,
      visible: proj.visible,
    }
  })
})

let renderer: WebGLRenderer | null = null
let scene: Scene | null = null
let camera: OrthographicCamera | null = null
let material: ShaderMaterial | null = null
let quadMesh: Mesh | null = null
let loadedTextures: Texture[] = []
let rafId: number | null = null
let resizeObserver: ResizeObserver | null = null
let loadToken = 0

// Smooth target state for inertia + Little Planet tween + hotspot look-at
let targetYawDeg = 0
let targetPitchDeg = 3
let targetFovDeg = 74
let targetPlanetMix = 0
let isDragging = false
let dragStartX = 0
let dragStartY = 0
let dragStartYaw = 0
let dragStartPitch = 0
let activePinchDist = 0
let pinchStartFov = 74
const activePointers = new Map<number, { x: number; y: number }>()
let lastFrameTime = 0
let elapsedTime = 0

function normalizeYaw(deg: number): number {
  return ((((deg + 180) % 360) + 360) % 360) - 180
}

function shortestYawDelta(fromDeg: number, toDeg: number): number {
  return normalizeYaw(toDeg - fromDeg)
}

function updateViewportMetrics() {
  if (typeof window !== 'undefined') {
    isMobileViewport.value = window.innerWidth <= 768
  }
  const el = containerRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  if (rect.width > 0 && rect.height > 0) {
    viewportSize.value = { width: Math.round(rect.width), height: Math.round(rect.height) }
  }
}

function disposeTextures() {
  for (const tex of loadedTextures) {
    tex.dispose()
  }
  loadedTextures = []
}

function disposeWebGL() {
  if (rafId !== null) {
    cancelAnimationFrame(rafId)
    rafId = null
  }
  disposeTextures()
  if (quadMesh) {
    quadMesh.geometry.dispose()
    quadMesh = null
  }
  if (material) {
    material.dispose()
    material = null
  }
  if (renderer) {
    renderer.dispose()
    renderer = null
  }
  scene = null
  camera = null
}

async function loadTextureAsync(
  loader: TextureLoader,
  url: string,
  colorSpace: string,
  onDone: () => void
): Promise<Texture> {
  return new Promise((resolve, reject) => {
    loader.load(
      withBase(url),
      (tex) => {
        tex.colorSpace = colorSpace as typeof SRGBColorSpace
        tex.wrapS = RepeatWrapping
        tex.wrapT = ClampToEdgeWrapping
        // Disable mipmaps to avoid 0/360 derivative seam lines in analytic equirectangular sampling
        tex.generateMipmaps = false
        tex.minFilter = LinearFilter
        tex.magFilter = LinearFilter
        tex.needsUpdate = true
        onDone()
        resolve(tex)
      },
      undefined,
      (err) => reject(err)
    )
  })
}

async function loadSceneTextures(sceneId: PanoSceneId) {
  const token = ++loadToken
  const cfg = getSceneConfig(sceneId)
  isLoading.value = true
  loadProgress.value = 0
  loadError.value = ''

  try {
    const loader = new TextureLoader()
    const use2k = isMobileViewport.value
    const albedoPath = use2k ? cfg.albedo2kPath : cfg.albedo4kPath
    let completed = 0
    const bump = () => {
      completed += 1
      loadProgress.value = Math.round((completed / 4) * 100)
    }

    const [albedoTex, normalTex, depthTex, semanticTex] = await Promise.all([
      loadTextureAsync(loader, albedoPath, SRGBColorSpace, bump),
      loadTextureAsync(loader, cfg.normalPath, LinearSRGBColorSpace, bump),
      loadTextureAsync(loader, cfg.depthPath, LinearSRGBColorSpace, bump),
      loadTextureAsync(loader, cfg.semanticPath, LinearSRGBColorSpace, bump),
    ])

    if (token !== loadToken || !material) {
      albedoTex.dispose()
      normalTex.dispose()
      depthTex.dispose()
      semanticTex.dispose()
      return
    }

    disposeTextures()
    loadedTextures = [albedoTex, normalTex, depthTex, semanticTex]
    material.uniforms.uAlbedoMap.value = albedoTex
    material.uniforms.uNormalMap.value = normalTex
    material.uniforms.uDepthMap.value = depthTex
    material.uniforms.uSemanticMap.value = semanticTex
    material.needsUpdate = true

    // Play smooth Little Planet dive-in on first load / scene switch
    targetYawDeg = cfg.initialYawDeg
    targetPitchDeg = cfg.initialPitchDeg
    targetFovDeg = cfg.initialFovDeg
    cameraState.value = {
      yawDeg: cfg.initialYawDeg,
      pitchDeg: cfg.initialPitchDeg,
      fovDeg: cfg.initialFovDeg,
      littlePlanetMix: 1.0,
    }
    isLittlePlanet.value = false
    targetPlanetMix = 0.0
    activeHotspotId.value = null
  } catch (err) {
    if (token === loadToken) {
      loadError.value = '全景贴图加载失败，请检查网络或刷新重试。'
    }
    console.error('[CampusPano360] Failed to load textures:', err)
  } finally {
    if (token === loadToken) {
      isLoading.value = false
    }
  }
}

function applyLightingUniforms() {
  if (!material) return
  const st = lightingState.value
  const u = material.uniforms
  u.uSunDir.value.set(st.sunDirection[0], st.sunDirection[1], st.sunDirection[2]).normalize()
  u.uSunColor.value.set(st.sunColor[0], st.sunColor[1], st.sunColor[2])
  u.uAmbientColor.value.set(st.ambientColor[0], st.ambientColor[1], st.ambientColor[2])
  u.uSkyTopColor.value.set(st.skyTopColor[0], st.skyTopColor[1], st.skyTopColor[2])
  u.uSkyHorizonColor.value.set(st.skyHorizonColor[0], st.skyHorizonColor[1], st.skyHorizonColor[2])
  u.uFogColor.value.set(st.fogColor[0], st.fogColor[1], st.fogColor[2])
  u.uFogStrength.value = st.fogStrength
  u.uNightGlow.value = st.nightGlow
  u.uSkyBlend.value = st.skyBlend
  u.uWaterDarken.value = st.waterDarken
  u.uExposure.value = st.exposure
  u.uRippleStrength.value = ripplesEnabled.value ? 1.0 : 0.0
}

function animate(now: number) {
  rafId = requestAnimationFrame(animate)
  if (!renderer || !scene || !camera || !material) return

  const dt = lastFrameTime > 0 ? Math.min(0.05, (now - lastFrameTime) / 1000) : 0.016
  lastFrameTime = now
  elapsedTime += dt

  const el = containerRef.value
  if (el) {
    const w = Math.max(1, Math.round(el.clientWidth))
    const h = Math.max(1, Math.round(el.clientHeight))
    if (w !== viewportSize.value.width || h !== viewportSize.value.height) {
      viewportSize.value = { width: w, height: h }
      renderer.setSize(w, h, false)
    }
  }

  const damp = 1 - Math.exp(-8.5 * dt)
  const planetDamp = 1 - Math.exp(-3.4 * dt)

  const nextYaw = normalizeYaw(
    cameraState.value.yawDeg + shortestYawDelta(cameraState.value.yawDeg, targetYawDeg) * damp
  )
  const nextPitch = cameraState.value.pitchDeg + (targetPitchDeg - cameraState.value.pitchDeg) * damp
  const nextFov = cameraState.value.fovDeg + (targetFovDeg - cameraState.value.fovDeg) * damp
  const nextPlanet =
    cameraState.value.littlePlanetMix + (targetPlanetMix - cameraState.value.littlePlanetMix) * planetDamp

  cameraState.value = {
    yawDeg: nextYaw,
    pitchDeg: nextPitch,
    fovDeg: nextFov,
    littlePlanetMix: nextPlanet < 0.002 && targetPlanetMix === 0 ? 0 : nextPlanet,
  }

  const u = material.uniforms
  u.uTime.value = elapsedTime
  u.uYaw.value = (nextYaw * Math.PI) / 180
  u.uPitch.value = (nextPitch * Math.PI) / 180
  u.uFovRad.value = (nextFov * Math.PI) / 180
  u.uAspect.value = viewportSize.value.width / Math.max(1, viewportSize.value.height)
  u.uLittlePlanet.value = cameraState.value.littlePlanetMix

  applyLightingUniforms()
  renderer.render(scene, camera)
}

async function enterInteractive() {
  if (isInteractive.value) return
  isInteractive.value = true
  await nextTick()
  updateViewportMetrics()

  const canvas = canvasRef.value
  const container = containerRef.value
  if (!canvas || !container) return

  const st = lightingState.value
  renderer = new WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    powerPreference: 'high-performance',
  })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.toneMapping = NoToneMapping
  renderer.outputColorSpace = SRGBColorSpace
  renderer.setSize(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight), false)

  scene = new Scene()
  camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1)

  material = new ShaderMaterial({
    vertexShader: VERT_SHADER,
    fragmentShader: FRAG_SHADER,
    uniforms: {
      uAlbedoMap: { value: null },
      uNormalMap: { value: null },
      uDepthMap: { value: null },
      uSemanticMap: { value: null },
      uTime: { value: 0 },
      uYaw: { value: 0 },
      uPitch: { value: 0 },
      uFovRad: { value: (74 * Math.PI) / 180 },
      uAspect: { value: 1.77 },
      uLittlePlanet: { value: 1.0 },
      uRippleStrength: { value: ripplesEnabled.value ? 1.0 : 0.0 },
      uSunDir: { value: new Vector3(...st.sunDirection) },
      uSunColor: { value: new Vector3(...st.sunColor) },
      uAmbientColor: { value: new Vector3(...st.ambientColor) },
      uSkyTopColor: { value: new Vector3(...st.skyTopColor) },
      uSkyHorizonColor: { value: new Vector3(...st.skyHorizonColor) },
      uFogColor: { value: new Vector3(...st.fogColor) },
      uFogStrength: { value: st.fogStrength },
      uNightGlow: { value: st.nightGlow },
      uSkyBlend: { value: st.skyBlend },
      uWaterDarken: { value: st.waterDarken },
      uExposure: { value: st.exposure },
    },
    depthTest: false,
    depthWrite: false,
  })

  quadMesh = new Mesh(new PlaneGeometry(2, 2), material)
  scene.add(quadMesh)

  lastFrameTime = 0
  rafId = requestAnimationFrame(animate)
  await loadSceneTextures(activeSceneId.value)
}

function selectScene(sceneId: PanoSceneId) {
  if (activeSceneId.value === sceneId) return
  activeSceneId.value = sceneId
  activeHotspotId.value = null
  if (isInteractive.value) {
    loadSceneTextures(sceneId)
  }
}

function selectPreset(presetId: PanoPresetId) {
  const preset = LIGHTING_PRESETS.find((p) => p.id === presetId)
  if (!preset) return
  activePresetId.value = preset.id
  timeOfDay.value = preset.timeOfDay
  customSunAzimuth.value = false
  sunAzimuthDeg.value = preset.sunAzimuthDeg
}

function onTimeSliderInput(event: Event) {
  const val = Number((event.target as HTMLInputElement).value)
  timeOfDay.value = val
  if (!customSunAzimuth.value) {
    sunAzimuthDeg.value = Math.round(computeLightingState(val).sunAzimuthDeg)
  }
}

function onSunAzimuthInput(event: Event) {
  customSunAzimuth.value = true
  sunAzimuthDeg.value = Number((event.target as HTMLInputElement).value)
}

function toggleLittlePlanet() {
  isLittlePlanet.value = !isLittlePlanet.value
  targetPlanetMix = isLittlePlanet.value ? 1.0 : 0.0
  if (isLittlePlanet.value) {
    activeHotspotId.value = null
  }
}

function resetView() {
  const cfg = currentScene.value
  isLittlePlanet.value = false
  targetPlanetMix = 0.0
  targetYawDeg = cfg.initialYawDeg
  targetPitchDeg = cfg.initialPitchDeg
  targetFovDeg = cfg.initialFovDeg
  activeHotspotId.value = null
}

function focusHotspot(id: string) {
  const spot = currentScene.value.hotspots.find((h) => h.id === id)
  if (!spot) return
  isLittlePlanet.value = false
  targetPlanetMix = 0.0
  targetYawDeg = spot.yawDeg
  targetPitchDeg = Math.max(-45, Math.min(55, spot.pitchDeg))
  targetFovDeg = 58
  activeHotspotId.value = spot.id
}

function handlePointerDown(event: PointerEvent) {
  if (!isInteractive.value) return
  const target = event.target as HTMLElement | null
  if (target?.closest('.pano-overlay-ui')) return

  activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)

  if (activePointers.size === 1) {
    isDragging = true
    dragStartX = event.clientX
    dragStartY = event.clientY
    dragStartYaw = targetYawDeg
    dragStartPitch = targetPitchDeg
  } else if (activePointers.size === 2) {
    isDragging = false
    const pts = [...activePointers.values()]
    activePinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)
    pinchStartFov = targetFovDeg
  }
}

function handlePointerMove(event: PointerEvent) {
  if (!activePointers.has(event.pointerId)) return
  activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY })

  if (activePointers.size === 2) {
    const pts = [...activePointers.values()]
    const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)
    if (activePinchDist > 8) {
      const ratio = activePinchDist / Math.max(8, dist)
      targetFovDeg = Math.max(36, Math.min(108, pinchStartFov * ratio))
    }
    return
  }

  if (!isDragging) return
  const sensitivity = (targetFovDeg / 74) * 0.19
  const dx = event.clientX - dragStartX
  const dy = event.clientY - dragStartY
  targetYawDeg = normalizeYaw(dragStartYaw - dx * sensitivity)
  targetPitchDeg = Math.max(-68, Math.min(68, dragStartPitch + dy * sensitivity))
}

function handlePointerUp(event: PointerEvent) {
  activePointers.delete(event.pointerId)
  if (activePointers.size === 0) {
    isDragging = false
  }
}

function handleWheel(event: WheelEvent) {
  if (!isInteractive.value) return
  const next = targetFovDeg + event.deltaY * 0.045
  targetFovDeg = Math.max(36, Math.min(108, next))
}

async function toggleFullscreen() {
  const el = containerRef.value
  if (!el || typeof document === 'undefined') return
  try {
    if (!document.fullscreenElement) {
      await el.requestFullscreen()
    } else {
      await document.exitFullscreen()
    }
  } catch {
    /* ignore unsupported fullscreen */
  }
}

function onFullscreenChange() {
  if (typeof document === 'undefined') return
  isFullscreen.value = document.fullscreenElement === containerRef.value
  nextTick(updateViewportMetrics)
}

watch(timeOfDay, (val) => {
  if (!customSunAzimuth.value) {
    sunAzimuthDeg.value = Math.round(computeLightingState(val).sunAzimuthDeg)
  }
})

onMounted(() => {
  updateViewportMetrics()
  window.addEventListener('resize', updateViewportMetrics, { passive: true })
  document.addEventListener('fullscreenchange', onFullscreenChange)
  if (typeof ResizeObserver !== 'undefined' && containerRef.value) {
    resizeObserver = new ResizeObserver(updateViewportMetrics)
    resizeObserver.observe(containerRef.value)
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', updateViewportMetrics)
  document.removeEventListener('fullscreenchange', onFullscreenChange)
  resizeObserver?.disconnect()
  disposeWebGL()
})
</script>

<template>
  <section class="pano360-shell" aria-label="安财校园 360° 光影全景漫游">
    <div class="pano360-header">
      <div class="pano360-tabs" role="tablist" aria-label="切换全景机位">
        <button
          v-for="sc in PANO_SCENES"
          :key="sc.id"
          type="button"
          role="tab"
          :aria-selected="activeSceneId === sc.id"
          :class="['pano360-tab', { active: activeSceneId === sc.id }]"
          @click="selectScene(sc.id)"
        >
          {{ sc.label }}
        </button>
      </div>
      <div class="pano360-meta">{{ currentScene.campus }}</div>
    </div>

    <p class="pano360-note">{{ currentScene.locationNote }}</p>

    <div
      ref="containerRef"
      :class="['pano360-stage', { interactive: isInteractive, fullscreen: isFullscreen }]"
      @pointerdown="handlePointerDown"
      @pointermove="handlePointerMove"
      @pointerup="handlePointerUp"
      @pointercancel="handlePointerUp"
      @wheel.prevent="handleWheel"
      @dblclick="resetView"
    >
      <template v-if="!isInteractive">
        <img
          :src="withBase(currentScene.posterPath)"
          :alt="`${currentScene.label} 实景预览`"
          class="pano360-poster"
          loading="lazy"
          decoding="async"
        />
        <div class="pano360-poster-scrim">
          <div class="pano360-poster-badges">
            <span>小星球入场</span>
            <span>昼夜光影</span>
            <span>水面波纹</span>
            <span>方位标牌</span>
          </div>
          <button type="button" class="pano360-launch-btn" @click="enterInteractive">
            开启 360° 光影漫游
          </button>
        </div>
      </template>

      <template v-else>
        <canvas ref="canvasRef" class="pano360-canvas" />

        <div v-if="isLoading" class="pano360-loading">
          <span>正在加载全景与光影贴图 {{ loadProgress }}%</span>
        </div>

        <div v-else-if="loadError" class="pano360-loading">
          <span>{{ loadError }}</span>
        </div>

        <div class="pano360-hotspots pano-overlay-ui" aria-hidden="true">
          <button
            v-for="spot in projectedHotspots"
            v-show="spot.visible"
            :key="spot.id"
            type="button"
            :class="['pano360-pin', spot.category, { active: activeHotspotId === spot.id }]"
            :style="{ transform: `translate3d(${spot.x}px, ${spot.y}px, 0) translate(-50%, -100%)` }"
            @click.stop="focusHotspot(spot.id)"
          >
            <span class="pano360-pin-dot" />
            <span class="pano360-pin-label">{{ spot.name }}</span>
          </button>
        </div>

        <div class="pano360-top-actions pano-overlay-ui">
          <button
            type="button"
            :class="['pano360-pill', { active: isLittlePlanet }]"
            @click="toggleLittlePlanet"
          >
            小星球
          </button>
          <button
            type="button"
            :class="['pano360-pill', { active: ripplesEnabled }]"
            @click="ripplesEnabled = !ripplesEnabled"
          >
            水波
          </button>
          <button
            type="button"
            :class="['pano360-pill', { active: showHotspots }]"
            @click="showHotspots = !showHotspots"
          >
            标牌
          </button>
          <button type="button" class="pano360-pill" @click="resetView">复位</button>
          <button type="button" class="pano360-pill" @click="toggleFullscreen">
            {{ isFullscreen ? '退出' : '全屏' }}
          </button>
        </div>

        <div v-if="activeHotspot" class="pano360-spot-card pano-overlay-ui">
          <div class="pano360-spot-title">{{ activeHotspot.name }}</div>
          <div class="pano360-spot-sub">{{ activeHotspot.subtitle }}</div>
          <button
            type="button"
            class="pano360-spot-close"
            aria-label="关闭标牌说明"
            @click="activeHotspotId = null"
          >
            ×
          </button>
        </div>

        <div class="pano360-hint pano-overlay-ui">
          <span>拖拽 360° 环视 · 滚轮/双指缩放 · 双击复位</span>
        </div>
      </template>
    </div>

    <div v-if="isInteractive" class="pano360-controls">
      <div class="pano360-presets" role="group" aria-label="光影时段预设">
        <button
          v-for="preset in LIGHTING_PRESETS"
          :key="preset.id"
          type="button"
          :class="['pano360-preset-btn', { active: activePresetId === preset.id }]"
          @click="selectPreset(preset.id)"
        >
          {{ preset.label }}
        </button>
      </div>

      <div class="pano360-sliders">
        <label class="pano360-slider-item">
          <span>时间光影</span>
          <input
            type="range"
            min="0.02"
            max="0.98"
            step="0.01"
            :value="timeOfDay"
            @input="onTimeSliderInput"
          />
        </label>
        <label class="pano360-slider-item">
          <span>太阳方位 ({{ sunAzimuthDeg }}°)</span>
          <input
            type="range"
            min="-180"
            max="180"
            step="2"
            :value="sunAzimuthDeg"
            @input="onSunAzimuthInput"
          />
        </label>
      </div>

      <div class="pano360-quick-spots">
        <button
          v-for="spot in currentScene.hotspots"
          :key="spot.id"
          type="button"
          :class="['pano360-spot-chip', { active: activeHotspotId === spot.id }]"
          @click="focusHotspot(spot.id)"
        >
          {{ spot.name }}
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.pano360-shell {
  margin: 16px 0 24px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: var(--vp-c-bg-soft);
  padding: 14px;
}

.pano360-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
}

.pano360-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.pano360-tab {
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: border-color 0.15s, background-color 0.15s, color 0.15s;
}

.pano360-tab.active {
  border-color: var(--vp-c-brand-1);
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
}

.pano360-meta {
  font-size: 12px;
  color: var(--vp-c-text-2);
}

.pano360-note {
  margin: 8px 0 12px;
  font-size: 13px;
  line-height: 1.55;
  color: var(--vp-c-text-2);
}

.pano360-stage {
  position: relative;
  width: 100%;
  height: 440px;
  border-radius: 10px;
  overflow: hidden;
  background: #0f172a;
  user-select: none;
  touch-action: none;
}

.pano360-stage.fullscreen {
  height: 100vh;
  border-radius: 0;
}

.pano360-poster {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.pano360-poster-scrim {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding: 20px;
  background: linear-gradient(180deg, rgba(15, 23, 42, 0.05) 35%, rgba(15, 23, 42, 0.72) 100%);
}

.pano360-poster-badges {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px;
}

.pano360-poster-badges span {
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(255, 255, 255, 0.22);
  color: #f8fafc;
  font-size: 12px;
}

.pano360-launch-btn {
  padding: 9px 18px;
  border-radius: 999px;
  border: none;
  background: var(--vp-c-brand-1);
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);
}

.pano360-launch-btn:hover {
  filter: brightness(1.06);
}

.pano360-canvas {
  display: block;
  width: 100%;
  height: 100%;
  cursor: grab;
}

.pano360-canvas:active {
  cursor: grabbing;
}

.pano360-loading {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(15, 23, 42, 0.68);
  color: #f8fafc;
  font-size: 13px;
  pointer-events: none;
}

.pano360-hotspots {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}

.pano360-pin {
  position: absolute;
  top: 0;
  left: 0;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 8px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.35);
  background: rgba(15, 23, 42, 0.72);
  color: #f8fafc;
  font-size: 12px;
  line-height: 1.3;
  white-space: nowrap;
  cursor: pointer;
  pointer-events: auto;
  backdrop-filter: blur(4px);
}

.pano360-pin.active {
  background: var(--vp-c-brand-1);
  border-color: #fff;
}

.pano360-pin-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #38bdf8;
}

.pano360-pin.landmark .pano360-pin-dot {
  background: #f59e0b;
}

.pano360-pin.gate .pano360-pin-dot {
  background: #34d399;
}

.pano360-top-actions {
  position: absolute;
  top: 10px;
  right: 10px;
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 6px;
}

.pano360-pill {
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.25);
  background: rgba(15, 23, 42, 0.68);
  color: #f8fafc;
  font-size: 12px;
  cursor: pointer;
  backdrop-filter: blur(4px);
}

.pano360-pill.active {
  background: var(--vp-c-brand-1);
  border-color: transparent;
}

.pano360-spot-card {
  position: absolute;
  left: 12px;
  bottom: 36px;
  max-width: min(320px, calc(100% - 24px));
  padding: 8px 30px 8px 12px;
  border-radius: 8px;
  background: rgba(15, 23, 42, 0.82);
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: #f8fafc;
  backdrop-filter: blur(6px);
}

.pano360-spot-title {
  font-size: 13px;
  font-weight: 600;
}

.pano360-spot-sub {
  margin-top: 2px;
  font-size: 12px;
  color: #cbd5e1;
}

.pano360-spot-close {
  position: absolute;
  top: 4px;
  right: 8px;
  border: none;
  background: transparent;
  color: #cbd5e1;
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
}

.pano360-hint {
  position: absolute;
  left: 12px;
  bottom: 8px;
  padding: 2px 8px;
  border-radius: 6px;
  background: rgba(15, 23, 42, 0.56);
  color: #e2e8f0;
  font-size: 11px;
  pointer-events: none;
}

.pano360-controls {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.pano360-presets,
.pano360-quick-spots {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.pano360-preset-btn,
.pano360-spot-chip {
  padding: 5px 10px;
  border-radius: 7px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font-size: 12px;
  cursor: pointer;
}

.pano360-preset-btn.active,
.pano360-spot-chip.active {
  border-color: var(--vp-c-brand-1);
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
  font-weight: 600;
}

.pano360-sliders {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 8px 16px;
}

.pano360-slider-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--vp-c-text-2);
}

.pano360-slider-item input[type='range'] {
  width: 100%;
  accent-color: var(--vp-c-brand-1);
}

@media (max-width: 640px) {
  .pano360-shell {
    padding: 10px;
  }

  .pano360-stage {
    height: 340px;
  }

  .pano360-top-actions {
    top: 8px;
    right: 8px;
    gap: 4px;
  }

  .pano360-pill {
    padding: 3px 8px;
    font-size: 11px;
  }
}
</style>
