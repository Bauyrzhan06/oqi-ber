import type { Word } from '../content'
import { GROUND, STORY, countedThing, type Pose, type StoryFrame } from '../game/story'
import { CALM, botaFrame, type BotaPose } from '../pixel/bota'
import { crisp } from '../pixel/crisp'
import { pixelEmoji } from '../pixel/emoji'
import { drawProp } from '../pixel/props'
import { drawScene } from '../pixel/scene'
import { pictureUrl } from './pictureUrl'

const BOTA_W = 46

function newCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')!]
}

/** A word's picture as a 16×16 canvas, or its emoji if the picture does not load. */
function picture(word: Word): Promise<HTMLCanvasElement> {
  return new Promise((resolve) => {
    const [c, g] = newCanvas(16, 16)
    const img = new Image()
    let second = false
    img.onload = () => {
      g.drawImage(img, 0, 0, 16, 16)
      crisp(g, 16, 16)
      resolve(c)
    }
    img.onerror = () => {
      if (second) return resolve(c)
      second = true
      img.src = pixelEmoji(word.emoji, 16)
    }
    img.src = pictureUrl(word) ?? pixelEmoji(word.emoji, 16)
  })
}

export interface StoryPainter {
  /** `tick` moves the clouds. */
  paint: (g: CanvasRenderingContext2D, frame: StoryFrame, tick: number) => void
}

/** Loads everything one scene needs and returns a function that draws its frames. */
export async function storyPainter(
  word: Word,
  accessories: readonly string[],
  goldYurt: boolean,
): Promise<StoryPainter> {
  const thing = countedThing(word)
  const calm: BotaPose = { ...CALM, lookX: 1, lookY: -1 }
  const [hero, item, bota, laughing] = await Promise.all([
    picture(word),
    thing ? picture(thing) : null,
    botaFrame(BOTA_W, accessories, calm),
    botaFrame(BOTA_W, accessories, { ...calm, eyes: 'laugh', mouth: 'open', ear: true }),
  ])
  const { w: W, h: H } = STORY
  const [back, bg] = newCanvas(W, H)
  let backTick = -1

  function actor(
    g: CanvasRenderingContext2D,
    img: HTMLCanvasElement,
    p: Pose,
    scale: number,
    shadow: boolean,
  ) {
    const w = img.width * scale
    const h = img.height * scale
    if (shadow) {
      const s = Math.max(4, w * 0.4 * p.sx * (1 - (GROUND - p.y) / 90))
      g.fillStyle = 'rgba(59,29,14,.28)'
      g.fillRect(Math.round(p.x - s), GROUND - 1, Math.round(s * 2), 2)
    }
    g.save()
    g.translate(Math.round(p.x), Math.round(p.y - (h / 2) * p.sy))
    g.rotate((p.rot * Math.PI) / 180)
    g.scale(p.sx, p.sy)
    g.drawImage(img, -w / 2, -h / 2, w, h)
    g.restore()
  }

  return {
    paint(g, f, tick) {
      if (tick !== backTick) {
        backTick = tick
        drawScene(bg, W, H, tick, goldYurt)
      }
      g.imageSmoothingEnabled = false
      g.globalAlpha = 1
      g.drawImage(back, 0, 0)

      const veil = {
        day: '',
        night: 'rgba(18,22,66,.68)',
        rain: 'rgba(40,58,86,.45)',
        snow: 'rgba(214,232,244,.35)',
        golden: 'rgba(255,196,64,.22)',
      }[f.sky]
      if (veil) {
        g.fillStyle = veil
        g.fillRect(0, 0, W, H)
      }
      if (f.tint) {
        const edge = Math.round(f.tint.front)
        g.globalAlpha = 0.5
        g.fillStyle = f.tint.color
        g.fillRect(0, 0, Math.max(0, Math.min(W, edge - 24)), H)
        g.globalAlpha = 0.8
        ;['#8E5BC0', '#2F7FD6', '#4FAE3F', '#F6CF3B', '#E9862B', '#D63A2A'].forEach((c, i) => {
          g.fillStyle = c
          g.fillRect(edge - 24 + i * 4, 0, 4, H)
        })
        g.globalAlpha = 1
      }

      const behind = f.props.filter((p) => p.kind === 'item')
      for (const p of behind) {
        if (item) g.drawImage(item, Math.round(p.x - 8), Math.round(p.y - 16))
        else drawProp(g, 'star', p.x, p.y - 8)
      }
      const b = f.joy ? laughing : bota
      if (b) actor(g, b, f.bota, 1, true)
      actor(g, hero, f.hero, 2, !f.water && word.category !== 'numbers')
      if (f.water) {
        for (let x = 0; x < W; x++) {
          const y = H - 13 + Math.round(Math.sin(x / 5 + tick * 0.8) * 1.4)
          g.fillStyle = '#2E8FB0'
          g.globalAlpha = 0.85
          g.fillRect(x, y, 1, H - y)
          g.globalAlpha = 1
          g.fillStyle = '#BFE8EE'
          g.fillRect(x, y, 1, 1)
        }
      }
      for (const p of f.props) {
        if (p.kind === 'item') continue
        g.globalAlpha = p.alpha
        drawProp(g, p.kind, p.x, p.y)
      }
      g.globalAlpha = 1
    },
  }
}
