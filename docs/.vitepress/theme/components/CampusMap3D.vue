<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useData, withBase } from 'vitepress'
import type {
  Box3,
  CatmullRomCurve3,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Material,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  OrbitControls,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from '../utils/campusMap3dThree'
import {
  BUILDING_CATEGORIES,
  CAMPUS_BUILDINGS,
  CAMPUS_CONFIGS,
  METADATA_PATH,
  NEWCOMER_ROUTES,
  filterCampusBuildings,
  findBuildingIdFromObject,
  getBuildingById,
  normalizeCampusMetadata,
  projectPointToViewport,
  resolveLabelCollisions,
  type CampusBuilding,
  type CampusId,
  type CategoryFilter,
  type NormalizedBuildingPose,
  type NormalizedCampusMetadata,
  type ScreenLabelCandidate,
} from '../utils/campusMap3d'

interface HighlightRecord {
  mesh: Mesh
  originalMaterial: Material | Material[]
  clonedMaterials: Material[]
}

interface CameraTween {
  startPos: Vector3
  endPos: Vector3
  startTarget: Vector3
  endTarget: Vector3
  startTime: number
  durationMs: number
}

interface ProjectedLabel extends ScreenLabelCandidate {
  category: CampusBuilding['category']
}

const { isDark } = useData()

const CAMPUS_PREVIEW_IMAGES: Record<
  CampusId,
  { mobileWebp: string; fallbackWebp: string }
> = {
  east: {
    mobileWebp: '/images/east_campus_3d_mobile.webp',
    fallbackWebp: '/images/east_campus_map.webp',
  },
  west: {
    mobileWebp: '/images/west_campus_3d_mobile.webp',
    fallbackWebp: '/images/west_campus_map_illustrated.webp',
  },
}

const activeCampus = ref<CampusId>('east')
const activeCategory = ref<CategoryFilter>('全部')
const searchKeyword = ref('')
const selectedBuildingId = ref<string | null>(null)
const viewMode = ref<'static' | '3d'>('static')
const previewFallbackStage = ref<Record<CampusId, 0 | 1 | 2>>({
  east: 0,
  west: 0,
})

const showLabels = ref(true)
const activeRouteId = ref<string>('')
const isLoading3D = ref(false)
const loadErrorMsg = ref<string | null>(null)
const projectedLabels = ref<ProjectedLabel[]>([])
const activePreset = ref<'overview' | 'topdown' | 'building'>('overview')
const canvasKey = ref(0)

const viewportRef = ref<HTMLDivElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
const previewImgRef = ref<HTMLImageElement | null>(null)

const currentCampusConfig = computed(() => CAMPUS_CONFIGS[activeCampus.value])
const currentPreviewImages = computed(() => CAMPUS_PREVIEW_IMAGES[activeCampus.value])
const currentFallbackStage = computed(() => previewFallbackStage.value[activeCampus.value])

const previewImageSrc = computed(() => {
  const cfg = currentCampusConfig.value
  if (currentFallbackStage.value === 1) {
    return withBase(currentPreviewImages.value.fallbackWebp)
  }
  if (currentFallbackStage.value >= 2) {
    return withBase(cfg.fallbackImage)
  }
  return withBase(cfg.previewWebp)
})

const previewImageSrcset = computed(() => {
  if (currentFallbackStage.value !== 0) return undefined
  const mobileSrc = withBase(currentPreviewImages.value.mobileWebp)
  const desktopSrc = withBase(currentCampusConfig.value.previewWebp)
  return `${mobileSrc} 800w, ${desktopSrc} 1600w`
})

const previewImageSizes = computed(() =>
  currentFallbackStage.value === 0 ? '(max-width: 640px) 100vw, 960px' : undefined
)

const filteredBuildings = computed(() =>
  filterCampusBuildings(
    CAMPUS_BUILDINGS,
    activeCampus.value,
    activeCategory.value,
    searchKeyword.value
  )
)

const campusTotalCount = computed(
  () => CAMPUS_BUILDINGS.filter((b) => b.campus === activeCampus.value).length
)

const selectedBuilding = computed(() => getBuildingById(selectedBuildingId.value))

const campusRoutes = computed(() =>
  NEWCOMER_ROUTES.filter((r) => r.campus === activeCampus.value)
)

const activeRouteInfo = computed(() => {
  if (!activeRouteId.value) return null
  return campusRoutes.value.find((r) => r.id === activeRouteId.value) ?? null
})

type CampusThreeRuntime = typeof import('../utils/campusMap3dThree')

// Three.js runtime references (allocated strictly after entering 3D mode)
let threeLib: CampusThreeRuntime | null = null
let renderer: WebGLRenderer | null = null
let scene: Scene | null = null
let camera: PerspectiveCamera | null = null
let controls: OrbitControls | null = null
let gltfRoot: Object3D | null = null
let routeGroup: Group | null = null
let routeCurve: CatmullRomCurve3 | null = null
let routeRunnerMesh: Mesh | null = null
let hemiLight: HemisphereLight | null = null
let dirLight: DirectionalLight | null = null
let fillLight: DirectionalLight | null = null
let resizeObserver: ResizeObserver | null = null
let rafId = 0
let loadGeneration = 0
let isDisposed = false
let pointerDownPos: { x: number; y: number; pointerId: number } | null = null
let cameraTween: CameraTween | null = null
let labelsDirty = true
let lastLabelSignature = ''

let rawMetadataCache: unknown = null
let activeMetadata: NormalizedCampusMetadata = {
  cameras: {},
  buildings: {},
  routes: [],
}
const buildingMeshesMap = new Map<string, Mesh[]>()
const buildingFallbackPoses = new Map<string, NormalizedBuildingPose>()
let highlightedRecords: HighlightRecord[] = []
let sceneBoundsCenter: [number, number, number] = [0, 0, 0]
let sceneMaxSpan = 120

function handlePreviewError() {
  const stage = previewFallbackStage.value[activeCampus.value]
  if (stage < 2) {
    previewFallbackStage.value = {
      ...previewFallbackStage.value,
      [activeCampus.value]: (stage + 1) as 0 | 1 | 2,
    }
  }
}

function disposeMaterialAndTextures(mat: Material) {
  const rec = mat as unknown as Record<string, unknown>
  const textureKeys = [
    'map',
    'normalMap',
    'roughnessMap',
    'metalnessMap',
    'emissiveMap',
    'aoMap',
    'alphaMap',
    'bumpMap',
    'displacementMap',
    'lightMap',
    'envMap',
    'specularMap',
  ]
  for (const key of textureKeys) {
    const tex = rec[key]
    if (tex && typeof (tex as { dispose?: unknown }).dispose === 'function') {
      ;(tex as { dispose: () => void }).dispose()
    }
  }
  mat.dispose()
}

function disposeObjectTree(root: Object3D | null) {
  if (!root) return
  root.traverse((obj) => {
    const mesh = obj as Mesh
    if (mesh.geometry && typeof mesh.geometry.dispose === 'function') {
      mesh.geometry.dispose()
    }
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        for (const m of mesh.material) {
          disposeMaterialAndTextures(m)
        }
      } else {
        disposeMaterialAndTextures(mesh.material)
      }
    }
  })
}

function clearBuildingHighlight() {
  for (const rec of highlightedRecords) {
    rec.mesh.material = rec.originalMaterial
    for (const cloned of rec.clonedMaterials) {
      cloned.dispose()
    }
  }
  highlightedRecords = []
}

function applyBuildingHighlight(buildingId: string | null) {
  clearBuildingHighlight()
  if (!buildingId) return
  const meshes = buildingMeshesMap.get(buildingId)
  if (!meshes || meshes.length === 0) return

  for (const mesh of meshes) {
    const originalMaterial = mesh.material
    const clonedMaterials: Material[] = []
    if (Array.isArray(originalMaterial)) {
      const nextMats = originalMaterial.map((m) => {
        const cloned = m.clone()
        if ('emissive' in cloned && cloned.emissive) {
          ;(cloned.emissive as Color).setHex(0xd4882a)
          if ('emissiveIntensity' in cloned) {
            ;(cloned as MeshStandardMaterial).emissiveIntensity = 0.52
          }
        }
        clonedMaterials.push(cloned)
        return cloned
      })
      mesh.material = nextMats
    } else if (originalMaterial) {
      const cloned = originalMaterial.clone()
      if ('emissive' in cloned && cloned.emissive) {
        ;(cloned.emissive as Color).setHex(0xd4882a)
        if ('emissiveIntensity' in cloned) {
          ;(cloned as MeshStandardMaterial).emissiveIntensity = 0.52
        }
      }
      clonedMaterials.push(cloned)
      mesh.material = cloned
    }
    highlightedRecords.push({ mesh, originalMaterial, clonedMaterials })
  }
}

function disposeRouteGroup() {
  if (routeGroup && scene) {
    scene.remove(routeGroup)
    disposeObjectTree(routeGroup)
  }
  routeGroup = null
  routeCurve = null
  routeRunnerMesh = null
}

function disposeSceneResources() {
  if (rafId) {
    cancelAnimationFrame(rafId)
    rafId = 0
  }
  cameraTween = null
  clearBuildingHighlight()
  disposeRouteGroup()

  if (resizeObserver) {
    resizeObserver.disconnect()
    resizeObserver = null
  }
  if (controls) {
    controls.dispose()
    controls = null
  }
  if (canvasRef.value) {
    canvasRef.value.removeEventListener('webglcontextlost', handleContextLost)
  }
  if (scene) {
    disposeObjectTree(scene)
    scene.clear()
    scene = null
  }
  gltfRoot = null
  hemiLight = null
  dirLight = null
  fillLight = null
  buildingMeshesMap.clear()
  buildingFallbackPoses.clear()
  projectedLabels.value = []

  if (renderer) {
    renderer.dispose()
    if (!renderer.getContext().isContextLost()) {
      renderer.forceContextLoss()
    }
    renderer = null
  }
  camera = null
  labelsDirty = true
  lastLabelSignature = ''
}

function applyThemeLighting() {
  if (!threeLib || !scene) return
  const dark = isDark.value
  const bgHex = dark ? 0x0f1726 : 0xeaf2fb
  scene.background = new threeLib.Color(bgHex)
  if (scene.fog && scene.fog instanceof threeLib.FogExp2) {
    scene.fog.color.setHex(bgHex)
  } else {
    scene.fog = new threeLib.FogExp2(bgHex, dark ? 0.0014 : 0.0011)
  }

  if (hemiLight) {
    hemiLight.color.setHex(dark ? 0xa7c9ff : 0xffffff)
    hemiLight.groundColor.setHex(dark ? 0x1b2638 : 0xb5c9de)
    hemiLight.intensity = dark ? 0.95 : 1.15
  }
  if (dirLight) {
    dirLight.color.setHex(dark ? 0xdbeafe : 0xfff8eb)
    dirLight.intensity = dark ? 1.45 : 1.75
  }
  if (fillLight) {
    fillLight.color.setHex(dark ? 0x7ec0ff : 0xd0e4ff)
    fillLight.intensity = dark ? 0.55 : 0.48
  }
}

function getBuildingPose(id: string): NormalizedBuildingPose | null {
  return activeMetadata.buildings[id] ?? buildingFallbackPoses.get(id) ?? null
}

function startCameraTween(
  endPosTuple: [number, number, number],
  endTargetTuple: [number, number, number],
  durationMs = 680
) {
  if (!threeLib || !camera || !controls) return
  cameraTween = {
    startPos: camera.position.clone(),
    endPos: new threeLib.Vector3(...endPosTuple),
    startTarget: controls.target.clone(),
    endTarget: new threeLib.Vector3(...endTargetTuple),
    startTime: performance.now(),
    durationMs,
  }
}

function applyCameraPreset(preset: 'overview' | 'topdown') {
  activePreset.value = preset
  const pose = activeMetadata.cameras[preset]
  if (pose && camera) {
    camera.fov = pose.fov
    camera.updateProjectionMatrix()
    startCameraTween(pose.position, pose.target)
    return
  }
  if (preset === 'overview') {
    const [cx, cy, cz] = sceneBoundsCenter
    startCameraTween(
      [cx + sceneMaxSpan * 0.62, cy + sceneMaxSpan * 0.48, cz + sceneMaxSpan * 0.68],
      [cx, cy, cz]
    )
    return
  }

  const [cx, cy, cz] = sceneBoundsCenter
  startCameraTween(
    [cx, cy + sceneMaxSpan * 1.08, cz + 0.01],
    [cx, cy, cz]
  )
}

function resetCameraAndSelection() {
  selectedBuildingId.value = null
  applyBuildingHighlight(null)
  applyCameraPreset('overview')
}

function flyToBuilding(buildingId: string) {
  const pose = getBuildingPose(buildingId)
  if (!pose) return
  activePreset.value = 'building'
  startCameraTween(pose.cameraPos, pose.cameraTarget)
}

function rebuildActiveRoute3D() {
  disposeRouteGroup()
  if (!threeLib || !scene || !activeRouteId.value) return
  const def = campusRoutes.value.find((r) => r.id === activeRouteId.value)
  if (!def) return

  let pts: [number, number, number][] = []
  const metaMatch = activeMetadata.routes.find(
    (r) => r.id === def.id || r.name === def.name
  )
  const routeColor = metaMatch?.color || def.color || '#f59e0b'
  if (metaMatch && metaMatch.points.length >= 2) {
    pts = metaMatch.points.map((p) => [p[0], p[1] + 0.12, p[2]])
  } else {
    const elev = Math.max(1.2, sceneMaxSpan * 0.018)
    for (const bid of def.waypointIds) {
      const pose = getBuildingPose(bid)
      if (pose) {
        pts.push([pose.center[0], pose.center[1] + elev, pose.center[2]])
      }
    }
  }

  if (pts.length < 2) return

  const vectors = pts.map((p) => new threeLib!.Vector3(p[0], p[1], p[2]))
  routeCurve = new threeLib.CatmullRomCurve3(vectors, false, 'catmullrom', 0.2)
  routeGroup = new threeLib.Group()

  const tubeRadius = Math.max(0.28, sceneMaxSpan * 0.0042)
  const tubeGeo = new threeLib.TubeGeometry(routeCurve, Math.max(48, vectors.length * 14), tubeRadius, 10, false)
  const parsedColor = new threeLib.Color(routeColor)
  const tubeMat = new threeLib.MeshStandardMaterial({
    color: parsedColor,
    emissive: parsedColor,
    emissiveIntensity: 0.55,
    roughness: 0.3,
    metalness: 0.1,
  })
  routeGroup.add(new threeLib.Mesh(tubeGeo, tubeMat))

  const pinGeo = new threeLib.SphereGeometry(tubeRadius * 1.9, 14, 14)
  const pinMat = new threeLib.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.85,
    roughness: 0.25,
  })
  for (const v of vectors) {
    const pin = new threeLib.Mesh(pinGeo, pinMat)
    pin.position.copy(v)
    routeGroup.add(pin)
  }

  const runnerGeo = new threeLib.SphereGeometry(tubeRadius * 2.5, 16, 16)
  const runnerMat = new threeLib.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfbbf24,
    emissiveIntensity: 1.4,
    roughness: 0.15,
  })
  routeRunnerMesh = new threeLib.Mesh(runnerGeo, runnerMat)
  routeRunnerMesh.position.copy(vectors[0])
  routeGroup.add(routeRunnerMesh)

  scene.add(routeGroup)
}

function updateProjectedLabels() {
  if (!threeLib || !camera || !viewportRef.value || !showLabels.value || viewMode.value !== '3d') {
    if (projectedLabels.value.length > 0) projectedLabels.value = []
    return
  }
  const width = viewportRef.value.clientWidth
  const height = viewportRef.value.clientHeight
  if (width <= 0 || height <= 0) return

  const camPos = camera.position
  const camQuat = camera.quaternion
  const sig = [
    width,
    height,
    selectedBuildingId.value ?? '',
    activeCategory.value,
    searchKeyword.value,
    camPos.x.toFixed(2),
    camPos.y.toFixed(2),
    camPos.z.toFixed(2),
    camQuat.x.toFixed(3),
    camQuat.y.toFixed(3),
    camQuat.z.toFixed(3),
    camQuat.w.toFixed(3),
  ].join('|')
  if (!labelsDirty && sig === lastLabelSignature) {
    return
  }
  labelsDirty = false
  lastLabelSignature = sig

  const visibleSet = new Set(filteredBuildings.value.map((b) => b.id))
  const tempVec = new threeLib.Vector3()
  const candidates: ProjectedLabel[] = []

  for (const b of CAMPUS_BUILDINGS) {
    if (b.campus !== activeCampus.value) continue
    const isSelected = b.id === selectedBuildingId.value
    if (!visibleSet.has(b.id)) continue
    const pose = getBuildingPose(b.id)
    if (!pose) continue

    tempVec.set(pose.labelAnchor[0], pose.labelAnchor[1], pose.labelAnchor[2])
    tempVec.project(camera)
    const pt = projectPointToViewport(tempVec.x, tempVec.y, tempVec.z, width, height)
    if (!pt.visible) continue

    candidates.push({
      id: b.id,
      name: b.name,
      category: b.category,
      x: pt.x,
      y: pt.y,
      priority: b.priority ?? 50,
      selected: isSelected,
    })
  }

  const maxLabels = width < 640 ? 8 : 13
  projectedLabels.value = resolveLabelCollisions(candidates, 94, 28, maxLabels)
}

function startRenderLoop() {
  if (rafId) cancelAnimationFrame(rafId)
  const tick = (now: number) => {
    if (isDisposed || !renderer || !scene || !camera || !controls) return
    rafId = requestAnimationFrame(tick)

    if (cameraTween) {
      const elapsed = now - cameraTween.startTime
      const rawT = Math.min(1, elapsed / cameraTween.durationMs)
      const eased =
        rawT < 0.5
          ? 4 * rawT * rawT * rawT
          : 1 - Math.pow(-2 * rawT + 2, 3) / 2
      camera.position.lerpVectors(cameraTween.startPos, cameraTween.endPos, eased)
      controls.target.lerpVectors(cameraTween.startTarget, cameraTween.endTarget, eased)
      if (rawT >= 1) {
        cameraTween = null
      }
    }

    if (routeCurve && routeRunnerMesh) {
      const u = (now * 0.00018) % 1
      routeCurve.getPointAt(u, routeRunnerMesh.position)
    }

    controls.update()
    renderer.render(scene, camera)
    updateProjectedLabels()
  }
  rafId = requestAnimationFrame(tick)
}

function handleContextLost(event: Event) {
  event.preventDefault()
  loadGeneration += 1
  loadErrorMsg.value = '浏览器 WebGL 上下文已暂停，已自动切换回静态 3D 鸟瞰预览图。'
  viewMode.value = 'static'
  isLoading3D.value = false
  disposeSceneResources()
}

function indexLoadedGltf(root: Object3D) {
  if (!threeLib) return
  buildingMeshesMap.clear()
  buildingFallbackPoses.clear()

  const overallBox = new threeLib.Box3().setFromObject(root)
  const overallCenter = new threeLib.Vector3()
  const overallSize = new threeLib.Vector3()
  if (!overallBox.isEmpty()) {
    overallBox.getCenter(overallCenter)
    overallBox.getSize(overallSize)
    sceneBoundsCenter = [overallCenter.x, overallCenter.y, overallCenter.z]
    sceneMaxSpan = Math.max(overallSize.x, overallSize.y, overallSize.z, 20)
  }

  const buildingBoxes = new Map<string, Box3>()
  root.updateMatrixWorld(true)

  root.traverse((obj) => {
    const mesh = obj as Mesh
    if (!mesh.isMesh) return
    const id = findBuildingIdFromObject(mesh)
    if (!id) return
    const list = buildingMeshesMap.get(id) ?? []
    list.push(mesh)
    buildingMeshesMap.set(id, list)

    const box = new threeLib!.Box3().setFromObject(mesh)
    if (!box.isEmpty()) {
      const existing = buildingBoxes.get(id)
      if (existing) {
        existing.union(box)
      } else {
        buildingBoxes.set(id, box)
      }
    }
  })

  for (const [id, box] of buildingBoxes.entries()) {
    const center = new threeLib.Vector3()
    const size = new threeLib.Vector3()
    box.getCenter(center)
    box.getSize(size)
    const span = Math.max(size.x, size.y, size.z, 6)
    buildingFallbackPoses.set(id, {
      center: [center.x, center.y, center.z],
      labelAnchor: [center.x, box.max.y + Math.max(1.2, span * 0.15), center.z],
      cameraTarget: [center.x, center.y, center.z],
      cameraPos: [
        center.x + span * 1.45,
        box.max.y + span * 1.05,
        center.z + span * 1.45,
      ],
    })
  }
}

async function initAndLoad3DScene() {
  const gen = ++loadGeneration
  isLoading3D.value = true
  loadErrorMsg.value = null

  try {
    const threeMod = await import('../utils/campusMap3dThree')
    if (isDisposed || gen !== loadGeneration || viewMode.value !== '3d') return
    threeLib = threeMod
    if (threeMod.MeshoptDecoder?.ready) {
      await threeMod.MeshoptDecoder.ready
    }
    if (isDisposed || gen !== loadGeneration || viewMode.value !== '3d') return

    disposeSceneResources()
    canvasKey.value += 1
    await nextTick()
    const container = viewportRef.value
    const canvas = canvasRef.value
    if (!container || !canvas || gen !== loadGeneration) return

    const width = Math.max(container.clientWidth, 320)
    const height = Math.max(container.clientHeight, 260)

    renderer = new threeMod.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height, false)
    renderer.outputColorSpace = threeMod.SRGBColorSpace
    renderer.toneMapping = threeMod.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.08

    canvas.addEventListener('webglcontextlost', handleContextLost, false)

    scene = new threeMod.Scene()
    camera = new threeMod.PerspectiveCamera(42, width / height, 0.5, 2500)

    hemiLight = new threeMod.HemisphereLight(0xffffff, 0xb5c9de, 1.15)
    dirLight = new threeMod.DirectionalLight(0xfff8eb, 1.75)
    dirLight.position.set(85, 130, 70)
    fillLight = new threeMod.DirectionalLight(0xd0e4ff, 0.48)
    fillLight.position.set(-70, 55, -80)
    scene.add(hemiLight, dirLight, fillLight)
    applyThemeLighting()

    controls = new threeMod.OrbitControls(camera, canvas)
    controls.enableDamping = true
    controls.dampingFactor = 0.075
    controls.maxPolarAngle = Math.PI * 0.47
    controls.minDistance = 12
    controls.maxDistance = 460
    controls.addEventListener('start', () => {
      cameraTween = null
    })

    resizeObserver = new ResizeObserver((entries) => {
      if (!renderer || !camera) return
      const entry = entries[0]
      if (!entry) return
      const w = Math.max(Math.floor(entry.contentRect.width), 280)
      const h = Math.max(Math.floor(entry.contentRect.height), 220)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h, false)
    })
    resizeObserver.observe(container)

    // Load metadata (optional resilience: if missing, fall back to GLB Box3)
    if (!rawMetadataCache) {
      try {
        const metaResp = await fetch(withBase(METADATA_PATH))
        if (metaResp.ok) {
          rawMetadataCache = await metaResp.json()
        }
      } catch {
        rawMetadataCache = null
      }
    }
    if (isDisposed || gen !== loadGeneration || viewMode.value !== '3d') return
    activeMetadata = normalizeCampusMetadata(rawMetadataCache, activeCampus.value)

    const loader = new threeMod.GLTFLoader()
    if (threeMod.MeshoptDecoder) {
      loader.setMeshoptDecoder(threeMod.MeshoptDecoder)
    }
    const gltf = await loader.loadAsync(withBase(currentCampusConfig.value.modelPath))
    if (isDisposed || gen !== loadGeneration || viewMode.value !== '3d' || !scene) {
      disposeObjectTree(gltf.scene)
      return
    }

    gltfRoot = gltf.scene
    scene.add(gltfRoot)
    indexLoadedGltf(gltfRoot)

    if (activeMetadata.bounds) {
      sceneBoundsCenter = activeMetadata.bounds.center
      sceneMaxSpan = Math.max(...activeMetadata.bounds.size, 20)
    }
    controls.maxDistance = Math.max(260, sceneMaxSpan * 2.4)
    controls.minDistance = Math.max(10, sceneMaxSpan * 0.08)

    const initCam = activeMetadata.cameras.overview
    activePreset.value = 'overview'
    if (initCam) {
      camera.fov = initCam.fov
      camera.updateProjectionMatrix()
      camera.position.set(...initCam.position)
      controls.target.set(...initCam.target)
    } else {
      const [cx, cy, cz] = sceneBoundsCenter
      camera.position.set(
        cx + sceneMaxSpan * 0.62,
        cy + sceneMaxSpan * 0.48,
        cz + sceneMaxSpan * 0.68
      )
      controls.target.set(cx, cy, cz)
    }
    controls.update()

    if (selectedBuildingId.value) {
      applyBuildingHighlight(selectedBuildingId.value)
      flyToBuilding(selectedBuildingId.value)
    }
    if (activeRouteId.value) {
      rebuildActiveRoute3D()
    }

    startRenderLoop()
  } catch (err) {
    if (gen === loadGeneration && !isDisposed) {
      const detail = err instanceof Error ? err.message : String(err)
      loadErrorMsg.value = `3D 交互沙盘资源暂未就绪或加载失败（${detail}），已保留静态预览图与楼宇速查卡。`
      viewMode.value = 'static'
      disposeSceneResources()
    }
  } finally {
    if (gen === loadGeneration) {
      isLoading3D.value = false
    }
  }
}

function activate3DMode() {
  if (viewMode.value === '3d') return
  viewMode.value = '3d'
  void initAndLoad3DScene()
}

function deactivate3DMode() {
  loadGeneration += 1
  viewMode.value = 'static'
  isLoading3D.value = false
  disposeSceneResources()
}

function selectCampus(campus: CampusId) {
  if (activeCampus.value === campus) return
  activeCampus.value = campus
  selectedBuildingId.value = null
  activeRouteId.value = ''
  activePreset.value = 'overview'
  loadErrorMsg.value = null
  if (viewMode.value === '3d') {
    void initAndLoad3DScene()
  }
}

function selectBuilding(buildingId: string, toggleOff = false) {
  if (toggleOff && selectedBuildingId.value === buildingId) {
    selectedBuildingId.value = null
    if (viewMode.value === '3d') {
      applyBuildingHighlight(null)
    }
    return
  }
  selectedBuildingId.value = buildingId
  if (viewMode.value === '3d') {
    applyBuildingHighlight(buildingId)
    flyToBuilding(buildingId)
  }
}

function handleCanvasPointerDown(e: PointerEvent) {
  pointerDownPos = { x: e.clientX, y: e.clientY, pointerId: e.pointerId }
}

function handleCanvasPointerUp(e: PointerEvent) {
  if (!pointerDownPos || pointerDownPos.pointerId !== e.pointerId) return
  const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y)
  pointerDownPos = null
  if (dist >= 6) return
  if (e.button !== 0 && e.pointerType === 'mouse') return
  if (!threeLib || !camera || !gltfRoot || !canvasRef.value) return

  const rect = canvasRef.value.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return

  const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1
  const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1

  const raycaster = new threeLib.Raycaster()
  raycaster.setFromCamera(new threeLib.Vector2(ndcX, ndcY), camera)
  const hits = raycaster.intersectObjects(gltfRoot.children, true)
  for (const hit of hits) {
    const id = findBuildingIdFromObject(hit.object)
    if (id && getBuildingById(id)) {
      selectBuilding(id, true)
      return
    }
  }
}

watch(isDark, () => {
  if (viewMode.value === '3d') {
    applyThemeLighting()
  }
})

watch(activeRouteId, () => {
  if (viewMode.value === '3d') {
    rebuildActiveRoute3D()
  }
})

watch(showLabels, () => {
  if (!showLabels.value) {
    projectedLabels.value = []
  } else {
    labelsDirty = true
  }
})

watch([filteredBuildings, selectedBuildingId], () => {
  labelsDirty = true
})

onMounted(() => {
  const img = previewImgRef.value
  if (img && img.complete && img.naturalWidth === 0) {
    handlePreviewError()
  }
})

onBeforeUnmount(() => {
  isDisposed = true
  loadGeneration += 1
  disposeSceneResources()
})
</script>

<template>
  <section class="aufe-map3d" aria-label="安徽财经大学 3D 交互式校园沙盘">
    <div class="aufe-map3d__header">
      <div class="aufe-map3d__campuses" role="tablist" aria-label="切换校区">
        <button
          type="button"
          role="tab"
          class="aufe-map3d__campus-btn"
          :class="{ 'is-active': activeCampus === 'east' }"
          :aria-selected="activeCampus === 'east'"
          @click="selectCampus('east')"
        >
          {{ CAMPUS_CONFIGS.east.label }}
        </button>
        <button
          type="button"
          role="tab"
          class="aufe-map3d__campus-btn"
          :class="{ 'is-active': activeCampus === 'west' }"
          :aria-selected="activeCampus === 'west'"
          @click="selectCampus('west')"
        >
          {{ CAMPUS_CONFIGS.west.label }}
        </button>
      </div>

      <div class="aufe-map3d__mode-badge">
        <span v-if="viewMode === 'static'">首屏轻量预览模式</span>
        <span v-else>WebGL 3D 交互模式</span>
      </div>
    </div>

    <div class="aufe-map3d__filters">
      <label class="aufe-map3d__search">
        <span class="aufe-map3d__sr-only">搜索校内建筑或地点</span>
        <input
          v-model="searchKeyword"
          type="search"
          class="aufe-map3d__search-input"
          placeholder="搜楼名、别名或办事点（如：明德楼、校医院、XJTH、一卡通）"
        />
      </label>

      <div class="aufe-map3d__cats" role="group" aria-label="建筑分类筛选">
        <button
          v-for="cat in BUILDING_CATEGORIES"
          :key="cat"
          type="button"
          class="aufe-map3d__cat-pill"
          :class="{ 'is-active': activeCategory === cat }"
          @click="activeCategory = cat"
        >
          {{ cat }}
        </button>
      </div>
    </div>

    <div ref="viewportRef" class="aufe-map3d__viewport">
      <template v-if="viewMode === 'static'">
        <img
          ref="previewImgRef"
          :src="previewImageSrc"
          :srcset="previewImageSrcset"
          :sizes="previewImageSizes"
          :alt="`${currentCampusConfig.shortLabel} 3D 鸟瞰预览图`"
          width="1600"
          height="1000"
          decoding="async"
          fetchpriority="high"
          class="aufe-map3d__preview-img"
          @error="handlePreviewError"
        />
        <div class="aufe-map3d__static-overlay">
          <div class="aufe-map3d__static-card">
            <p class="aufe-map3d__static-title">
              {{ currentCampusConfig.shortLabel }}沙盘预览
            </p>
            <p class="aufe-map3d__static-desc">
              默认以静态高清图加载以节省流量，点击下方按钮即可按需开启本地 3D 交互沙盘。
            </p>
            <button
              type="button"
              class="aufe-map3d__launch-btn"
              @click="activate3DMode"
            >
              开启 3D 交互沙盘（360° 旋转 · 点击查楼）
            </button>
          </div>
        </div>
      </template>

      <template v-else>
        <canvas
          :key="canvasKey"
          ref="canvasRef"
          class="aufe-map3d__canvas"
          aria-label="3D 校园沙盘画布，可拖拽旋转、滚轮缩放、点击楼宇查看详情"
          @pointerdown="handleCanvasPointerDown"
          @pointerup="handleCanvasPointerUp"
        />

        <div v-if="showLabels" class="aufe-map3d__label-layer">
          <button
            v-for="label in projectedLabels"
            :key="label.id"
            type="button"
            class="aufe-map3d__pin"
            :class="{ 'is-selected': label.selected }"
            :style="{ transform: `translate3d(${label.x}px, ${label.y}px, 0) translate(-50%, -100%)` }"
            @click="selectBuilding(label.id, true)"
          >
            {{ label.name }}
          </button>
        </div>

        <div v-if="isLoading3D" class="aufe-map3d__loading" role="status" aria-live="polite">
          <span class="aufe-map3d__spinner" aria-hidden="true" />
          <span>正在加载 {{ currentCampusConfig.shortLabel }} 3D 模型...</span>
        </div>

        <div class="aufe-map3d__hud-top">
          <button
            type="button"
            class="aufe-map3d__hud-btn"
            :class="{ 'is-active': activePreset === 'overview' }"
            @click="applyCameraPreset('overview')"
          >
            全景视角
          </button>
          <button
            type="button"
            class="aufe-map3d__hud-btn"
            :class="{ 'is-active': activePreset === 'topdown' }"
            @click="applyCameraPreset('topdown')"
          >
            俯视视角
          </button>
          <button
            type="button"
            class="aufe-map3d__hud-btn"
            @click="resetCameraAndSelection"
          >
            重置视角
          </button>
          <button
            type="button"
            class="aufe-map3d__hud-btn"
            :class="{ 'is-active': showLabels }"
            @click="showLabels = !showLabels"
          >
            {{ showLabels ? '隐藏标签' : '显示标签' }}
          </button>
          <button
            type="button"
            class="aufe-map3d__hud-btn is-secondary"
            @click="deactivate3DMode"
          >
            切回静态图（省电）
          </button>
        </div>

        <div class="aufe-map3d__hud-hint">
          拖拽旋转 · 滚轮/双指缩放 · 点击楼宇查看功能说明
        </div>
      </template>
    </div>

    <div v-if="loadErrorMsg" class="aufe-map3d__notice" role="status">
      {{ loadErrorMsg }}
    </div>

    <div class="aufe-map3d__routes">
      <div class="aufe-map3d__routes-row">
        <span class="aufe-map3d__routes-label">新生快捷认路线：</span>
        <div class="aufe-map3d__route-pills">
          <button
            type="button"
            class="aufe-map3d__route-btn"
            :class="{ 'is-active': activeRouteId === '' }"
            @click="activeRouteId = ''"
          >
            不显示路线
          </button>
          <button
            v-for="route in campusRoutes"
            :key="route.id"
            type="button"
            class="aufe-map3d__route-btn"
            :class="{ 'is-active': activeRouteId === route.id }"
            @click="activeRouteId = activeRouteId === route.id ? '' : route.id"
          >
            {{ route.name }}
          </button>
        </div>
      </div>
      <p v-if="activeRouteInfo" class="aufe-map3d__route-desc">
        {{ activeRouteInfo.description }}
      </p>
    </div>

    <div v-if="selectedBuilding" class="aufe-map3d__detail" role="region" aria-label="选中建筑详情">
      <div class="aufe-map3d__detail-head">
        <div>
          <span class="aufe-map3d__detail-cat">{{ selectedBuilding.category }}</span>
          <h4 class="aufe-map3d__detail-name">
            {{ selectedBuilding.name }}
            <span v-if="selectedBuilding.alias" class="aufe-map3d__detail-alias">
              （{{ selectedBuilding.alias }}）
            </span>
          </h4>
        </div>
        <div class="aufe-map3d__detail-actions">
          <button
            v-if="viewMode === 'static'"
            type="button"
            class="aufe-map3d__detail-locate"
            @click="activate3DMode"
          >
            在 3D 沙盘中查看
          </button>
          <button
            v-else
            type="button"
            class="aufe-map3d__detail-locate"
            @click="flyToBuilding(selectedBuilding.id)"
          >
            聚焦此建筑
          </button>
          <button
            type="button"
            class="aufe-map3d__detail-close"
            @click="selectBuilding(selectedBuilding.id, true)"
          >
            收起
          </button>
        </div>
      </div>
      <p class="aufe-map3d__detail-summary">{{ selectedBuilding.summary }}</p>
      <p class="aufe-map3d__detail-tips">
        <strong>认路提示：</strong>{{ selectedBuilding.tips }}
      </p>
    </div>

    <div class="aufe-map3d__grid-wrap">
      <div class="aufe-map3d__grid-header">
        <span>
          {{ currentCampusConfig.shortLabel }}建筑速查（匹配 {{ filteredBuildings.length }} / {{ campusTotalCount }} 处）
        </span>
        <span class="aufe-map3d__grid-sub">点击任意胶囊可查看楼宇功能与认路提示</span>
      </div>

      <div v-if="filteredBuildings.length > 0" class="aufe-map3d__grid">
        <button
          v-for="item in filteredBuildings"
          :key="item.id"
          type="button"
          class="aufe-map3d__bldg-pill"
          :class="{ 'is-selected': selectedBuildingId === item.id }"
          @click="selectBuilding(item.id, true)"
        >
          <span class="aufe-map3d__bldg-name">{{ item.name }}</span>
          <span class="aufe-map3d__bldg-cat">{{ item.category }}</span>
        </button>
      </div>
      <p v-else class="aufe-map3d__empty">
        未找到匹配「{{ searchKeyword }}」的建筑，可清空关键词或切换「全部」分类再试。
      </p>
    </div>
  </section>
</template>

<style scoped>
.aufe-map3d {
  margin: 18px 0 26px;
  padding: 16px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 14px;
  background-color: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
}

.aufe-map3d__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
}

.aufe-map3d__campuses {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.aufe-map3d__campus-btn {
  padding: 7px 14px;
  border-radius: 9px;
  border: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.18s ease, background-color 0.18s ease, color 0.18s ease;
}

.aufe-map3d__campus-btn:hover {
  border-color: var(--vp-c-brand-2);
}

.aufe-map3d__campus-btn.is-active {
  border-color: var(--vp-c-brand-2);
  background-color: var(--vp-c-brand-2);
  color: #ffffff;
}

.aufe-map3d__mode-badge {
  font-size: 12px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 999px;
  background-color: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
}

.aufe-map3d__filters {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 12px;
}

.aufe-map3d__sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.aufe-map3d__search-input {
  width: 100%;
  box-sizing: border-box;
  padding: 9px 12px;
  border-radius: 9px;
  border: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font-size: 14px;
}

.aufe-map3d__search-input:focus {
  outline: 2px solid var(--vp-c-brand-2);
  outline-offset: 1px;
}

.aufe-map3d__cats {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.aufe-map3d__cat-pill {
  padding: 4px 11px;
  border-radius: 999px;
  border: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-bg);
  color: var(--vp-c-text-2);
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;
}

.aufe-map3d__cat-pill.is-active {
  border-color: var(--vp-c-brand-2);
  background-color: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
  font-weight: 600;
}

.aufe-map3d__viewport {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 10;
  min-height: 290px;
  max-height: 560px;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-bg);
}

.aufe-map3d__preview-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.aufe-map3d__static-overlay {
  position: absolute;
  inset: auto 0 0 0;
  padding: 16px;
  background: linear-gradient(180deg, rgba(10, 18, 32, 0) 0%, rgba(10, 18, 32, 0.78) 65%, rgba(10, 18, 32, 0.9) 100%);
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
}

.aufe-map3d__static-card {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
  color: #ffffff;
}

.aufe-map3d__static-title {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: #ffffff;
}

.aufe-map3d__static-desc {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.5;
  color: rgba(255, 255, 255, 0.88);
}

.aufe-map3d__launch-btn {
  align-self: flex-start;
  padding: 10px 18px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.28);
  background: linear-gradient(135deg, #0b4f8a 0%, #1971c2 65%, #d4882a 100%);
  color: #ffffff;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.35);
  transition: transform 0.16s ease, box-shadow 0.16s ease;
}

.aufe-map3d__launch-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.45);
}

.aufe-map3d__canvas {
  width: 100%;
  height: 100%;
  display: block;
  touch-action: none;
  cursor: grab;
}

.aufe-map3d__canvas:active {
  cursor: grabbing;
}

.aufe-map3d__label-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}

.aufe-map3d__pin {
  position: absolute;
  top: 0;
  left: 0;
  pointer-events: auto;
  padding: 3px 8px;
  border-radius: 999px;
  border: 1px solid rgba(11, 79, 138, 0.35);
  background-color: rgba(255, 255, 255, 0.9);
  color: #0b4f8a;
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.16);
}

.dark .aufe-map3d__pin {
  background-color: rgba(15, 23, 38, 0.88);
  border-color: rgba(126, 192, 255, 0.42);
  color: #cbe5ff;
}

.aufe-map3d__pin.is-selected {
  background-color: #d4882a;
  border-color: #ffffff;
  color: #ffffff;
  z-index: 2;
}

.aufe-map3d__loading {
  position: absolute;
  inset: 0;
  background-color: rgba(15, 23, 38, 0.62);
  color: #ffffff;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  font-size: 13.5px;
  font-weight: 600;
  z-index: 5;
}

.aufe-map3d__spinner {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 3px solid rgba(255, 255, 255, 0.25);
  border-top-color: #ffffff;
  animation: aufe-map3d-spin 0.8s linear infinite;
}

@keyframes aufe-map3d-spin {
  to {
    transform: rotate(360deg);
  }
}

.aufe-map3d__hud-top {
  position: absolute;
  top: 10px;
  left: 10px;
  right: 10px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  pointer-events: none;
  z-index: 3;
}

.aufe-map3d__hud-btn {
  pointer-events: auto;
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid var(--vp-c-divider);
  background-color: rgba(255, 255, 255, 0.9);
  color: #1e293b;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.dark .aufe-map3d__hud-btn {
  background-color: rgba(15, 23, 38, 0.88);
  color: #e2e8f0;
  border-color: rgba(148, 163, 184, 0.28);
}

.aufe-map3d__hud-btn.is-active {
  background-color: var(--vp-c-brand-2);
  border-color: var(--vp-c-brand-2);
  color: #ffffff;
}

.aufe-map3d__hud-btn.is-secondary {
  margin-left: auto;
}

.aufe-map3d__hud-hint {
  position: absolute;
  bottom: 10px;
  left: 12px;
  padding: 4px 10px;
  border-radius: 999px;
  background-color: rgba(15, 23, 38, 0.7);
  color: #f8fafc;
  font-size: 11.5px;
  pointer-events: none;
}

.aufe-map3d__notice {
  margin-top: 10px;
  padding: 9px 12px;
  border-radius: 8px;
  border: 1px solid rgba(212, 136, 42, 0.45);
  background-color: var(--aufe-gold-soft);
  font-size: 13px;
}

.aufe-map3d__routes {
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-bg);
}

.aufe-map3d__routes-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.aufe-map3d__routes-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--vp-c-text-1);
}

.aufe-map3d__route-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.aufe-map3d__route-btn {
  padding: 4px 10px;
  border-radius: 8px;
  border: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-bg-soft);
  color: var(--vp-c-text-2);
  font-size: 12px;
  cursor: pointer;
}

.aufe-map3d__route-btn.is-active {
  border-color: var(--aufe-gold-1);
  background-color: var(--aufe-gold-soft);
  color: var(--vp-c-text-1);
  font-weight: 600;
}

.aufe-map3d__route-desc {
  margin: 8px 0 0;
  font-size: 13px;
  line-height: 1.55;
  color: var(--vp-c-text-2);
}

.aufe-map3d__detail {
  margin-top: 12px;
  padding: 14px 16px;
  border-radius: 10px;
  border: 1px solid var(--vp-c-brand-2);
  background-color: var(--vp-c-bg);
}

.aufe-map3d__detail-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.aufe-map3d__detail-cat {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 999px;
  background-color: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
  font-size: 11.5px;
  font-weight: 600;
  margin-bottom: 4px;
}

.aufe-map3d__detail-name {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  color: var(--vp-c-text-1);
}

.aufe-map3d__detail-alias {
  font-size: 13px;
  font-weight: 500;
  color: var(--vp-c-text-2);
}

.aufe-map3d__detail-actions {
  display: flex;
  gap: 6px;
}

.aufe-map3d__detail-locate,
.aufe-map3d__detail-close {
  padding: 5px 10px;
  border-radius: 7px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.aufe-map3d__detail-locate {
  border: 1px solid var(--vp-c-brand-2);
  background-color: var(--vp-c-brand-2);
  color: #ffffff;
}

.aufe-map3d__detail-close {
  border: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-bg-soft);
  color: var(--vp-c-text-2);
}

.aufe-map3d__detail-summary,
.aufe-map3d__detail-tips {
  margin: 8px 0 0;
  font-size: 13.5px;
  line-height: 1.6;
}

.aufe-map3d__grid-wrap {
  margin-top: 14px;
}

.aufe-map3d__grid-header {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 8px;
  font-size: 13px;
  font-weight: 600;
}

.aufe-map3d__grid-sub {
  font-size: 12px;
  font-weight: 400;
  color: var(--vp-c-text-2);
}

.aufe-map3d__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(156px, 1fr));
  gap: 7px;
}

.aufe-map3d__bldg-pill {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 7px 10px;
  border-radius: 8px;
  border: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font-size: 12.5px;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.aufe-map3d__bldg-pill:hover {
  border-color: var(--vp-c-brand-2);
}

.aufe-map3d__bldg-pill.is-selected {
  border-color: var(--vp-c-brand-2);
  background-color: var(--vp-c-brand-soft);
}

.aufe-map3d__bldg-name {
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.aufe-map3d__bldg-cat {
  flex-shrink: 0;
  font-size: 11px;
  color: var(--vp-c-text-2);
}

.aufe-map3d__empty {
  margin: 8px 0 0;
  font-size: 13px;
  color: var(--vp-c-text-2);
}

@media (max-width: 640px) {
  .aufe-map3d {
    padding: 12px;
  }

  .aufe-map3d__viewport {
    aspect-ratio: 4 / 3;
    min-height: 260px;
  }

  .aufe-map3d__hud-btn.is-secondary {
    margin-left: 0;
  }

  .aufe-map3d__grid {
    grid-template-columns: repeat(auto-fill, minmax(136px, 1fr));
  }
}
</style>
