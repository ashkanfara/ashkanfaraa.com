'use client'

import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import styles from '@/app/consulting.module.css'

type Card = { name: string; href: string; image: string }

export default function PortfolioScene({ cards, onUnavailable }: {
  cards: Card[]
  onUnavailable: () => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const target = useRef(0)
  const [active, setActive] = useState(0)

  function move(index: number) {
    target.current = Math.min(cards.length - 1, Math.max(0, index))
    setActive(target.current)
  }

  useEffect(() => {
    const container = host.current
    if (!container) return
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
    } catch {
      onUnavailable()
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
    renderer.domElement.setAttribute('aria-hidden', 'true')
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40)
    camera.position.set(0, 0.48, 7.4)
    camera.lookAt(0, 0, 0)
    const frame = new THREE.BoxGeometry(2.76, 1.82, 0.1)
    const surface = new THREE.PlaneGeometry(2.65, 1.71)
    const edge = new THREE.MeshBasicMaterial({ color: '#b48e5b' })
    const loader = new THREE.TextureLoader()
    let disposed = false
    const panels = cards.map(card => {
      const material = new THREE.MeshBasicMaterial({ color: '#423125' })
      const texture = loader.load(card.image, loaded => {
        if (disposed) return
        loaded.colorSpace = THREE.SRGBColorSpace
        const aspect = loaded.image.width / loaded.image.height
        const panelAspect = 2.65 / 1.71
        if (aspect < panelAspect) {
          loaded.repeat.y = aspect / panelAspect
          loaded.offset.y = (1 - loaded.repeat.y) / 2
        }
        material.map = loaded
        material.color.set('white')
        material.needsUpdate = true
        render()
      })
      const group = new THREE.Group()
      group.add(new THREE.Mesh(frame, edge))
      const face = new THREE.Mesh(surface, material)
      face.position.z = 0.055
      group.add(face)
      scene.add(group)
      return { group, material, texture }
    })

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let position = target.current
    function render() {
      if (disposed) return
      panels.forEach(({ group }, index) => {
        const distance = index - position
        group.position.set(distance * 2.24, -Math.min(Math.abs(distance), 2) * 0.14, -Math.abs(distance) * 0.78)
        group.rotation.y = -Math.max(-1, Math.min(1, distance)) * 0.38
      })
      renderer.render(scene, camera)
    }
    const resize = new ResizeObserver(() => {
      const width = container.clientWidth
      const height = container.clientHeight
      if (!width || !height) return
      camera.aspect = width / height
      camera.position.z = width < 520 ? 9.6 : 7.4
      camera.updateProjectionMatrix()
      renderer.setSize(width, height)
      render()
    })
    resize.observe(container)

    let animation = 0
    function animate() {
      const next = reduced.matches ? target.current : position + (target.current - position) * 0.16
      if (Math.abs(next - position) > 0.0001) {
        position = Math.abs(target.current - next) < 0.001 ? target.current : next
        render()
      }
      animation = requestAnimationFrame(animate)
    }
    animation = requestAnimationFrame(animate)
    const unavailable = (event: Event) => {
      event.preventDefault()
      onUnavailable()
    }
    renderer.domElement.addEventListener('webglcontextlost', unavailable)
    return () => {
      disposed = true
      cancelAnimationFrame(animation)
      resize.disconnect()
      renderer.domElement.removeEventListener('webglcontextlost', unavailable)
      panels.forEach(({ material, texture }) => { material.dispose(); texture.dispose() })
      frame.dispose()
      surface.dispose()
      edge.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [cards, onUnavailable])

  const drag = useRef<number | null>(null)

  return (
    <div className={styles.sceneGallery}>
      <div ref={host} className={styles.sceneStage}
        onPointerDown={event => { drag.current = event.clientX; event.currentTarget.setPointerCapture(event.pointerId) }}
        onPointerCancel={() => { drag.current = null }}
        onPointerUp={event => {
          const origin = drag.current
          drag.current = null
          if (origin === null || Math.abs(event.clientX - origin) < 30) return
          move(active + (event.clientX < origin ? 1 : -1))
        }} />
      <div className={styles.sceneControls}>
        <button type="button" onClick={() => move(active - 1)} disabled={active === 0} aria-label="Previous 3D project">←</button>
        <a className={styles.textLink} href={cards[active].href}>{cards[active].name} · Open demo</a>
        <button type="button" onClick={() => move(active + 1)} disabled={active === cards.length - 1} aria-label="Next 3D project">→</button>
      </div>
    </div>
  )
}
