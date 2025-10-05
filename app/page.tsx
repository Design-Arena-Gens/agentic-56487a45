'use client'

import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'

export default function Home() {
  const containerRef = useRef<HTMLDivElement>(null)
  const [selectedColor, setSelectedColor] = useState('#ff0000')
  const [blockCount, setBlockCount] = useState(0)

  const colors = [
    '#ff0000', '#00ff00', '#0000ff', '#ffff00',
    '#ff00ff', '#00ffff', '#ff8800', '#8800ff'
  ]

  useEffect(() => {
    if (!containerRef.current) return

    // Scene setup
    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0x87ceeb)
    scene.fog = new THREE.Fog(0x87ceeb, 0, 500)

    const camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    )
    camera.position.set(0, 5, 10)

    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setSize(window.innerWidth, window.innerHeight)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    containerRef.current.appendChild(renderer.domElement)

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6)
    scene.add(ambientLight)

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8)
    directionalLight.position.set(50, 50, 50)
    directionalLight.castShadow = true
    directionalLight.shadow.mapSize.width = 2048
    directionalLight.shadow.mapSize.height = 2048
    directionalLight.shadow.camera.near = 0.5
    directionalLight.shadow.camera.far = 500
    directionalLight.shadow.camera.left = -50
    directionalLight.shadow.camera.right = 50
    directionalLight.shadow.camera.top = 50
    directionalLight.shadow.camera.bottom = -50
    scene.add(directionalLight)

    // Ground
    const groundGeometry = new THREE.PlaneGeometry(100, 100)
    const groundMaterial = new THREE.MeshStandardMaterial({
      color: 0x4a9b3a,
      roughness: 0.8
    })
    const ground = new THREE.Mesh(groundGeometry, groundMaterial)
    ground.rotation.x = -Math.PI / 2
    ground.receiveShadow = true
    scene.add(ground)

    // Grid helper
    const gridHelper = new THREE.GridHelper(100, 100, 0x888888, 0x444444)
    scene.add(gridHelper)

    // Blocks storage
    const blocks: THREE.Mesh[] = []
    const blockSize = 1

    // Player movement
    const moveSpeed = 0.1
    const keys: { [key: string]: boolean } = {}
    let isPointerLocked = false

    const velocity = new THREE.Vector3()
    const direction = new THREE.Vector3()

    // Mouse movement
    let yaw = 0
    let pitch = 0

    const onMouseMove = (event: MouseEvent) => {
      if (!isPointerLocked) return

      const movementX = event.movementX || 0
      const movementY = event.movementY || 0

      yaw -= movementX * 0.002
      pitch -= movementY * 0.002

      pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, pitch))

      camera.rotation.order = 'YXZ'
      camera.rotation.y = yaw
      camera.rotation.x = pitch
    }

    // Pointer lock
    const onClick = () => {
      renderer.domElement.requestPointerLock()
    }

    const onPointerLockChange = () => {
      isPointerLocked = document.pointerLockElement === renderer.domElement
    }

    renderer.domElement.addEventListener('click', onClick)
    document.addEventListener('pointerlockchange', onPointerLockChange)
    document.addEventListener('mousemove', onMouseMove)

    // Keyboard
    const onKeyDown = (event: KeyboardEvent) => {
      keys[event.code] = true
    }

    const onKeyUp = (event: KeyboardEvent) => {
      keys[event.code] = false
    }

    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('keyup', onKeyUp)

    // Raycaster for block placement/removal
    const raycaster = new THREE.Raycaster()
    const mouse = new THREE.Vector2(0, 0)

    const onMouseDown = (event: MouseEvent) => {
      if (!isPointerLocked) return

      raycaster.setFromCamera(mouse, camera)
      const intersects = raycaster.intersectObjects([ground, ...blocks])

      if (intersects.length > 0) {
        const intersect = intersects[0]

        if (event.button === 0) {
          // Left click - place block
          const blockGeometry = new THREE.BoxGeometry(blockSize, blockSize, blockSize)
          const blockMaterial = new THREE.MeshStandardMaterial({
            color: selectedColor,
            roughness: 0.7
          })
          const block = new THREE.Mesh(blockGeometry, blockMaterial)
          block.castShadow = true
          block.receiveShadow = true

          const normal = intersect.face!.normal.clone()
          normal.transformDirection(intersect.object.matrixWorld)

          block.position.copy(intersect.point)
          block.position.add(normal.multiplyScalar(blockSize / 2))
          block.position.x = Math.round(block.position.x)
          block.position.y = Math.max(blockSize / 2, Math.round(block.position.y))
          block.position.z = Math.round(block.position.z)

          scene.add(block)
          blocks.push(block)
          setBlockCount(blocks.length)
        } else if (event.button === 2) {
          // Right click - remove block
          if (intersect.object !== ground) {
            scene.remove(intersect.object)
            const index = blocks.indexOf(intersect.object as THREE.Mesh)
            if (index > -1) {
              blocks.splice(index, 1)
              setBlockCount(blocks.length)
            }
          }
        }
      }
    }

    const onContextMenu = (event: Event) => {
      event.preventDefault()
    }

    renderer.domElement.addEventListener('mousedown', onMouseDown)
    renderer.domElement.addEventListener('contextmenu', onContextMenu)

    // Window resize
    const onWindowResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight
      camera.updateProjectionMatrix()
      renderer.setSize(window.innerWidth, window.innerHeight)
    }

    window.addEventListener('resize', onWindowResize)

    // Animation loop
    const animate = () => {
      requestAnimationFrame(animate)

      // Movement
      direction.set(0, 0, 0)

      if (keys['KeyW']) direction.z -= 1
      if (keys['KeyS']) direction.z += 1
      if (keys['KeyA']) direction.x -= 1
      if (keys['KeyD']) direction.x += 1

      if (direction.length() > 0) {
        direction.normalize()
      }

      velocity.x = direction.x * moveSpeed
      velocity.z = direction.z * moveSpeed

      const forward = new THREE.Vector3(0, 0, -1)
      forward.applyQuaternion(camera.quaternion)
      forward.y = 0
      forward.normalize()

      const right = new THREE.Vector3(1, 0, 0)
      right.applyQuaternion(camera.quaternion)
      right.y = 0
      right.normalize()

      camera.position.add(forward.multiplyScalar(velocity.z))
      camera.position.add(right.multiplyScalar(velocity.x))

      // Jump
      if (keys['Space'] && camera.position.y <= 5) {
        camera.position.y += 0.2
      }

      // Gravity
      if (camera.position.y > 5) {
        camera.position.y -= 0.1
      } else {
        camera.position.y = 5
      }

      renderer.render(scene, camera)
    }

    animate()

    // Cleanup
    return () => {
      renderer.domElement.removeEventListener('click', onClick)
      renderer.domElement.removeEventListener('mousedown', onMouseDown)
      renderer.domElement.removeEventListener('contextmenu', onContextMenu)
      document.removeEventListener('pointerlockchange', onPointerLockChange)
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('resize', onWindowResize)

      if (containerRef.current?.contains(renderer.domElement)) {
        containerRef.current.removeChild(renderer.domElement)
      }
      renderer.dispose()
    }
  }, [selectedColor])

  return (
    <div id="game-container" ref={containerRef}>
      <div className="ui-overlay">
        <div className="controls">
          <h2>Controls</h2>
          <p><strong>Click</strong> to start playing</p>
          <p><strong>WASD</strong> - Move</p>
          <p><strong>Mouse</strong> - Look around</p>
          <p><strong>Left Click</strong> - Place block</p>
          <p><strong>Right Click</strong> - Remove block</p>
          <p><strong>Space</strong> - Jump</p>
          <p><strong>ESC</strong> - Exit pointer lock</p>
        </div>

        <div className="stats">
          <p><strong>Blocks:</strong> {blockCount}</p>
          <p><strong>Color:</strong> <span style={{
            display: 'inline-block',
            width: '15px',
            height: '15px',
            backgroundColor: selectedColor,
            border: '1px solid white',
            verticalAlign: 'middle'
          }}></span></p>
        </div>

        <div className="crosshair"></div>

        <div className="color-palette">
          {colors.map((color) => (
            <button
              key={color}
              className={`color-button ${selectedColor === color ? 'active' : ''}`}
              style={{ backgroundColor: color }}
              onClick={() => setSelectedColor(color)}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
