import type { CSSProperties } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

// Placements in fractions of the stage: centre x, centre y, width, height / width.
// The lower right photo lands last and becomes the cover.
type Placement = [number, number, number, number]
const wide: Placement[] = [
  [.842, .795, .139, .68], [.92, .52, .229, 1.05], [.11, .72, .146, 1.2], [.32, .135, .15, 1.45],
  [.64, .13, .065, 1], [.78, .11, .0695, 1.3], [.37, .82, .0833, .72], [.67, .88, .1264, 1.08],
]
const phone: Placement[] = [
  [.91, .675, .237, .68], [.925, .45, .248, 1.2], [0, .46, .36, 1.2], [.20, .18, .205, 1.45],
  [.825, .135, .102, 1], [.64, .246, .144, 1.3], [.29, .79, .187, .72], [.7, .83, .184, 1.08],
]

export function tileStyle(index: number) {
  const [x, y, w, ratio] = wide[index]
  const [px, py, pw, pr] = phone[index]
  return {
    '--x': x * 100 + '%', '--y': y * 100 + '%', '--w': w * 100 + '%', '--ratio': ratio,
    '--phone-x': px * 100 + '%', '--phone-y': py * 100 + '%', '--phone-w': pw * 100 + '%', '--phone-ratio': pr,
    '--delay': .1 + index * .055 + 's', '--order': index,
  } as CSSProperties
}

// Time is measured in scrolled viewport heights. Interpolate positions and
// velocities together so a direction change retraces the very same arc.
function sample(keys: readonly number[], time: number) {
  const last = keys.length - 1
  if (time <= 0) return keys[0]
  if (time >= last) return keys[last]
  const i = Math.floor(time)
  const t = time - i
  const a = keys[i], b = keys[i + 1]
  const slopeA = (b - keys[Math.max(i - 1, 0)]) * .5
  const slopeB = i + 1 === last ? 0 : (keys[i + 2] - a) * .5
  return a + t * (slopeA + t * (3 * (b - a) - 2 * slopeA - slopeB + t * (2 * (a - b) + slopeA + slopeB)))
}

const clamp = (n: number) => Math.max(0, Math.min(1, n))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const zoom = [0, .0135, .0287, .0506, .0882, .1511, .2461, .3744, .5289, .6941, .8479, .958, 1]

// Flights overlap. Angle is the orbit about the stage centre, tilt is the
// rotation of the picture itself. The last part of each arc settles off-axis.
type Flight = { orbit: number[]; radius: number[]; tilt: number[]; size: number[] }
const flights: Flight[] = [
  { orbit: [0,7,41,90,162,200], radius: [1,.96,.74,.45,.09,0], tilt: [0,-1,-6.4,-10.9,-10.9,-7.9,-6.7], size: [0,.17,.56,.84,.97,1] },
  { orbit: [0,4,37,90,141,200], radius: [1,.95,.79,.48,.09,0], tilt: [0,-.7,-5,-8.3,-7.1,-2.9,-1.1], size: [0,.06,.36,.72,.95,1] },
  { orbit: [.7,5,36,87,149,205], radius: [1,.97,.78,.5,.13,0], tilt: [-.1,-.7,-5,-8.9,-8.3,-4.2,-2.1], size: [0,.02,.16,.41,.69,.92,1] },
  { orbit: [1.7,6,34,88,142,205], radius: [1,.97,.82,.53,.17,0], tilt: [-.3,-.8,-5.3,-9.9,-10,-6.1,-3.6], size: [0,.02,.16,.43,.7,.92,1] },
  { orbit: [3.4,7,38,92,154,210], radius: [1,1,.86,.55,.2,0], tilt: [-.6,-1.2,-5.2,-9.2,-8.6,-3.8,-.5], size: [0,.01,.13,.4,.68,.91,1] },
  { orbit: [6.3,14,41,95,156,215], radius: [1,1,.84,.57,.24,0], tilt: [-1.1,-2,-6.1,-10.6,-10.4,-6,-2.4], size: [0,.01,.13,.35,.64,.91,1] },
  { orbit: [11,20,47,97,152,214], radius: [1,.98,.87,.61,.26,0], tilt: [-2,-3.2,-6.1,-8.4,-6.1,.4,5.3,5.5], size: [0,.005,.12,.35,.65,.89,1] },
  { orbit: [18,28,48,95,152,203,220], radius: [1,1,.90,.64,.30,.043,0], tilt: [-3.2,-4.4,-7.2,-10.6,-9.9,-5,-.4,0], size: [0,0,.05,.27,.55,.85,.99,1] },
]

// Stack offsets and final tilt, in landing order.
const deck = [
  [-.15, -.17, -6.7], [.12, -.20, -1.1], [.08, -.13, -2.1], [.23, 0, -3.6],
  [-.02, -.025, -.5], [.21, -.15, -2.4], [0, -.215, 5.5], [0, 0, 0],
]
const portraitDeck = [
  [-.235,-.16,-4,.86], [-.22,-.055,4.6,1.1], [-.07,-.14,.5,1.02], [-.08,.28,-6.5,.97],
  [.22,.085,-5.5,.9], [.02,.285,-3.3,1.13], [.03,.13,6.6,1.1], [0,0,0,1],
]

function placeTile(el: HTMLElement, origin: Placement, rank: number, mobile: boolean,
  w: number, h: number, fw: number, fh: number, pages: number) {
  const [x, y, width, ratio] = origin
  const cover = rank === 7
  const [ox, oy, angle] = (mobile ? portraitDeck : deck)[rank]
  const path = flights[rank]
  const tick = pages / .08
  const start = rank
  const phase = tick - start
  const easing = clamp(sample(path.size, phase))
  const stackWidth = mobile ? portraitDeck[rank][3] * fw : Math.min(.95 * fw, 1.3 * fh / ratio)
  const targetW = cover ? fw : stackWidth
  const targetH = cover ? fh : stackWidth * ratio
  const dw = mix(w * width, targetW, easing)
  const dh = mix(w * width * ratio, targetH, easing)
  const wind = start ? clamp(tick / start) ** 2.8 : 1
  const orbit = sample(path.orbit, phase) * wind * Math.PI / 180
  const radius = Math.max(0, sample(path.radius, phase))
  const dx = (x - .5) * Math.cos(orbit) + (y - .5) * Math.sin(orbit)
  const dy = (y - .5) * Math.cos(orbit) - (x - .5) * Math.sin(orbit)
  const settle = clamp(phase - 4)
  const land = settle * settle * (3 - 2 * settle)
  const cx = dx * radius * w + land * ox * fw
  const cy = dy * radius * h + land * oy * (mobile ? fw : fh)
  const tilt = sample(path.tilt, phase) * wind + land * (angle - deck[rank][2])
  const z = phase <= 0 ? 1 : 21 + rank
  el.style.zIndex = String(z)
  el.style.transform = 'translate(-50%, -50%) translate3d(' + (cx + (.5 - x) * w) + 'px,' +
    (cy + (.5 - y) * h) + 'px,0) rotate(' + tilt + 'deg)' +
    (cover ? '' : ' scale(' + dw / (width * w) + ')')
  if (cover) {
    el.style.width = dw + 'px'
    el.style.height = dh + 'px'
    el.style.setProperty('--corner', 4 * (1 - clamp((pages - .92) / .16)) + 'px')
  } else {
    el.style.visibility = pages > 1.79 ? 'hidden' : ''
  }
}

export function animateHero(hero: HTMLElement, mobile: boolean, onGather: (active: boolean) => void,
  onCover: (covered: boolean) => void) {
  const tiles = Array.from(hero.querySelectorAll<HTMLElement>('.hero-tile'))
  const copy = hero.querySelector<HTMLElement>('.hero-copy')
  const header = document.querySelector<HTMLElement>('.site-header--home')
  const bottom = hero.querySelector<HTMLElement>('.hero-bottom')
  if (!copy || !bottom || tiles.length !== wide.length) return
  let w = hero.clientWidth
  let h = hero.clientHeight
  // Offset positions are independent of transforms, including when resizing
  // in the middle of a flight. Measure the CSS layout only on refresh.
  const measure = () => tiles.map((tile, i): Placement => {
    const [, , width, ratio] = (mobile ? phone : wide)[i]
    return [tile.offsetLeft / w, tile.offsetTop / h, width, ratio]
  })
  let origins = measure()
  let gathering = false
  let covered = false
  let last = -1
  const drift = tiles.map(tile => {
    const target = tile.querySelector('.hero-drift')
    return {
      x: gsap.quickTo(target, 'x', { duration: .78, ease: 'power3.out' }),
      y: gsap.quickTo(target, 'y', { duration: .87, ease: 'power3.out' }),
    }
  })
  const follow = (event?: PointerEvent) => {
    const x = event ? event.clientX / w * 2 - 1 : 0
    const y = event ? event.clientY / h * 2 - 1 : 0
    drift.forEach((move, i) => {
      const depth = 11 + 12 * (1 - wide[i][2] / .23)
      move.x(x * depth)
      move.y(y * depth * .8)
    })
  }
  const pointer = (event: PointerEvent) => {
    if (event.pointerType === 'mouse' && !gathering) follow(event)
  }
  const reset = () => follow()
  if (!mobile) {
    hero.addEventListener('pointermove', pointer)
    hero.addEventListener('pointerleave', reset)
  }

  const draw = (progress: number) => {
    const pages = Math.min(progress * 2.3, 1.92)
    if (!w || !h || pages === last) return
    last = pages
    const next = pages > .032
    if (next !== gathering) {
      gathering = next
      if (next) reset()
      onGather(next)
    }
    const scale = clamp(sample(zoom, pages / .16))
    const fw = mix(w * (mobile ? .272 : .0759), w, scale)
    const fh = mix(w * (mobile ? .163 : .0354), h, scale)
    copy.style.setProperty('--frame-w', fw + 'px')
    copy.style.setProperty('--frame-h', fh + 'px')
    const caption = 1 - clamp((pages - 1.16) / .34)
    bottom.style.opacity = String(caption)
    header?.style.setProperty('--hero-chrome', String(Math.max(caption, clamp((pages - 1.6) / .22))))
    hero.classList.toggle('is-expanding', pages >= 1.57)
    // The top tile fills the frame and hides the other seven at this point.
    if (covered !== (pages > 1.79)) {
      covered = pages > 1.79
      onCover(covered)
    }
    const ranks = mobile ? [7,3,5,4,6,0,1,2] :
      w / h < 1.42 ? [7,4,5,1,2,6,0,3] : [7,4,5,2,1,6,0,3]
    tiles.forEach((tile, i) => placeTile(tile, origins[i], ranks[i], mobile, w, h, fw, fh, pages))
  }

  // Lenis already smooths the wheel. A second easing pass here would make the
  // layers lag behind the pointer when the user reverses direction.
  ScrollTrigger.create({
    trigger: hero, start: 'top top', end: () => '+=' + Math.round(hero.clientHeight * 2.3),
    pin: true, anticipatePin: 1, refreshPriority: 1,
    onUpdate: self => draw(self.progress),
    onRefresh: self => {
      w = hero.clientWidth
      h = hero.clientHeight
      origins = measure()
      last = -1
      draw(self.progress)
    },
  })
  return () => {
    hero.removeEventListener('pointermove', pointer)
    hero.removeEventListener('pointerleave', reset)
    hero.classList.remove('is-expanding')
    copy.style.removeProperty('--frame-w')
    copy.style.removeProperty('--frame-h')
    bottom.style.removeProperty('opacity')
    header?.style.removeProperty('--hero-chrome')
    for (const tile of tiles) {
      for (const prop of ['transform', 'width', 'height', 'z-index', 'visibility', '--corner']) tile.style.removeProperty(prop)
    }
    if (gathering) onGather(false)
    if (covered) onCover(false)
  }
}
