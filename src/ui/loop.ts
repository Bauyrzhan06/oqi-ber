/** Calls `frame` with the seconds since the last one while it returns true, then sleeps until woken. */
export class FrameLoop {
  private id = 0
  private last = 0
  private frame: (dt: number) => boolean

  constructor(frame: (dt: number) => boolean) {
    this.frame = frame
  }

  wake(): void {
    if (this.id) return
    this.last = performance.now()
    this.id = requestAnimationFrame(this.tick)
  }

  stop(): void {
    cancelAnimationFrame(this.id)
    this.id = 0
  }

  private tick = (now: number): void => {
    const dt = Math.max(0, now - this.last) / 1000
    this.last = now
    this.id = this.frame(dt) ? requestAnimationFrame(this.tick) : 0
  }
}
