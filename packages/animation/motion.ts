// Closed form of a critically damped spring over a constant target interval.
export class Spring {
  velocity = 0;
  constructor(public x = 0) {}
  reset(x: number) {
    this.velocity = 0;
    this.x = x;
  }
  to(target: number, omega: number, dt: number) {
    const delta = this.x - target,
      b = this.velocity + omega * delta,
      e = Math.exp(-omega * dt);
    this.velocity = (this.velocity - omega * b * dt) * e;
    return (this.x = target + (delta + b * dt) * e);
  }
}
// Under-damped impulse spring around zero, for recoil, wobble and camera kicks.
// Sub-stepped so stiff settings stay stable at low frame rates.
export class Recoil {
  x = 0;
  v = 0;
  constructor(
    public k = 260,
    public c = 14,
  ) {}
  kick(impulse: number) {
    this.v += impulse;
  }
  reset() {
    this.x = this.v = 0;
  }
  step(dt: number) {
    const n = Math.ceil(dt / 0.006),
      h = n ? dt / n : 0;
    for (let i = 0; i < n; i++) {
      this.v += (-this.k * this.x - this.c * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
}
