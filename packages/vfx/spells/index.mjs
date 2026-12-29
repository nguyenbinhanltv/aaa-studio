import { create as nhatLang } from './nhat-lang.mjs'
import { create as trieuBac } from './trieu-bac.mjs'
import { create as kiemPhien } from './kiem-phien.mjs'
import { create as giengSao } from './gieng-sao.mjs'
import { create as loiChi } from './loi-chi.mjs'
import { create as thuyDiep } from './thuy-diep.mjs'
export { createFilm } from './film.mjs'

const spells = {
  'studio-nhat-lang': nhatLang,
  'studio-trieu-bac': trieuBac,
  'studio-kiem-phien': kiemPhien,
  'studio-gieng-sao': giengSao,
  'studio-loi-chi': loiChi,
  'studio-thuy-diep': thuyDiep,
}
export function createSpell(entry) {
  return spells[entry.id](entry)
}
