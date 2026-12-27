import { gearIcon, iconUrl } from '../scripts/icon'

const SMALL = '?x-oss-process=image/resize,w_128/format,webp'

test('ikon HoYoWiki diminta dalam ukuran kecil', () => {
  expect(iconUrl({ hoyowiki_icon: 'https://act-webstatic.hoyoverse.com/a.png', mihoyo_icon: 'https://upload-os-bbs.mihoyo.com/b.png' }))
    .toBe(`https://act-webstatic.hoyoverse.com/a.png${SMALL}`)
})

test('server yang tidak bisa mengecilkan gambar diganti sumber kedua', () => {
  expect(iconUrl({ hoyowiki_icon: 'https://bbs.hoyolab.com/hoyowiki/picture/character/Hu Tao_icon.png', mihoyo_icon: 'https://upload-os-bbs.mihoyo.com/b.png' }))
    .toBe(`https://upload-os-bbs.mihoyo.com/b.png${SMALL}`)
})

test('tanpa ikon atau dari alamat lain: tidak ada ikon', () => {
  expect(iconUrl(undefined)).toBeUndefined()
  expect(iconUrl({})).toBeUndefined()
  expect(iconUrl({ hoyowiki_icon: 'https://contoh.com/a.png' })).toBeUndefined()
  expect(iconUrl({ hoyowiki_icon: 'http://act-webstatic.hoyoverse.com/a.png' })).toBeUndefined()
})

test('gambar senjata dan artefak', () => {
  expect(gearIcon('UI_EquipIcon_Pole_Homa')).toBe(
    'https://upload-os-bbs.mihoyo.com/game_record/genshin/equip/UI_EquipIcon_Pole_Homa.png?x-oss-process=image/resize,w_128/format,webp')
  expect(gearIcon(undefined)).toBeUndefined()
  expect(gearIcon('../rahasia')).toBeUndefined()
  expect(gearIcon('ikon?x=1')).toBeUndefined()
})
