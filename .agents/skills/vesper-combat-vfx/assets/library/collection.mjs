import manifest from "./00gamedevs/manifest.json";
import meteor_strike from "./00gamedevs/meteor-strike.js";
import dark_pillar_burst from "./00gamedevs/dark-pillar-burst.js";
import flame_magic_bolt from "./00gamedevs/flame-magic-bolt.js";
import lightning_fire_tornado from "./00gamedevs/lightning-fire-tornado.js";
import thousand_slashes from "./00gamedevs/thousand-slashes.js";
import dark_lightning from "./00gamedevs/dark-lightning.js";
import energy_blade_flying_slash from "./00gamedevs/energy-blade-flying-slash.js";
import hyperdimensional_meteor_arrow from "./00gamedevs/hyperdimensional-meteor-arrow.js";
import doomsday_meteor from "./00gamedevs/doomsday-meteor.js";
import fire_god_sword from "./00gamedevs/fire-god-sword.js";
import dark_gravity_sphere from "./00gamedevs/dark-gravity-sphere.js";
import dark_annihilation_beam from "./00gamedevs/dark-annihilation-beam.js";
import colorful_big_explosion from "./00gamedevs/colorful-big-explosion.js";
import fireworks_bloom from "./00gamedevs/fireworks-bloom.js";
import five_thunder_lances from "./00gamedevs/five-thunder-lances.js";
import watercolor_rose from "./00gamedevs/watercolor-rose.js";
import stellar_explosion from "./00gamedevs/stellar-explosion.js";
const factories = {
  meteor_strike,
  dark_pillar_burst,
  flame_magic_bolt,
  lightning_fire_tornado,
  thousand_slashes,
  dark_lightning,
  energy_blade_flying_slash,
  hyperdimensional_meteor_arrow,
  doomsday_meteor,
  fire_god_sword,
  dark_gravity_sphere,
  dark_annihilation_beam,
  colorful_big_explosion,
  fireworks_bloom,
  five_thunder_lances,
  watercolor_rose,
  stellar_explosion,
};
export const catalog = manifest.assets;
// [label, focal height, viewing distance, preview time, yaw, elevation]
export const shots = {
  "thousand-slashes": ["Thiên trảm", 2.1, 20, 1.27],
  "energy-blade-flying-slash": ["Phi kiếm", 2, 22, 1.1, 1.1],
  "five-thunder-lances": ["Ngũ lôi", 8, 48, 5.18],
  "watercolor-rose": ["Hồng hoa", 2, 12, 4],
  "stellar-explosion": ["Tinh bạo", 2.1, 18, 7.67],
  "dark-gravity-sphere": ["Hắc tinh", 4, 33, 2.4],

  "fire-god-sword": ["Hỏa thần kiếm", 15, 85, 6.54],
  "dark-lightning": ["Hắc lôi", 2, 13, 1.72],
  "dark-pillar-burst": ["Trụ hắc ám", 5, 36, 7],
  "lightning-fire-tornado": ["Lốc hỏa lôi", 3, 17, 4],
  "dark-annihilation-beam": ["Tia hủy diệt", 6, 46, 3.7, 0.67],
  "meteor-strike": ["Thiên thạch", 7, 67, 1.63],
  "hyperdimensional-meteor-arrow": ["Mưa sao", 5, 30, 4],
  "doomsday-meteor": ["Ngày tận thế", 64, 398, 10.6],
  "flame-magic-bolt": ["Hỏa tiễn", 1, 9, 1.2, 1.22],
  "colorful-big-explosion": ["Vỡ sắc", 1.5, 13, 0.6],
  "fireworks-bloom": ["Pháo hoa", 9, 43, 2.3],
};
export function mount(id, scene, options = {}) {
  const entry = catalog.find((e) => e.id === id);
  if (!entry) throw Error("Unknown effect " + id);
  const eye = scene.position.clone();
  const fx = factories[id.replaceAll("-", "_")](options);
  scene.add(fx.group);
  let disposed = false;
  return {
    fx,
    entry,
    draw(renderer, camera, seconds) {
      if (disposed) throw Error("Disposed " + id);
      fx.setCameraPosition?.(camera.getWorldPosition(eye));
      fx.seek(seconds, camera);
      if (id !== "dark-annihilation-beam" && typeof fx.render === "function")
        fx.render(renderer, scene, camera);
      else renderer.render(scene, camera);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      fx.group.removeFromParent();
      fx.dispose();
    },
  };
}
