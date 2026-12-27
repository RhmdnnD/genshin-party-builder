type Images = { hoyowiki_icon?: string; mihoyo_icon?: string }

/** Server gambar HoYoverse yang bisa mengecilkan gambar. bbs.hoyolab.com tidak bisa. */
const RESIZING_HOSTS = new Set([
  'act-webstatic.hoyoverse.com', 'upload-static.hoyoverse.com', 'act-upload.hoyoverse.com', 'upload-os-bbs.mihoyo.com',
])
const SMALL = '?x-oss-process=image/resize,w_128/format,webp'

export const TRAVELER_ICON =
  `https://upload-os-bbs.mihoyo.com/game_record/genshin/character_icon/UI_AvatarIcon_PlayerGirl.png${SMALL}`

/** Alamat ikon berukuran kecil. HoYoWiki didahulukan karena memuat karakter terbaru. */
export function iconUrl(images: Images | undefined): string | undefined {
  const url = [images?.hoyowiki_icon, images?.mihoyo_icon].find(u => {
    if (!u || !URL.canParse(u)) return false
    const { protocol, host } = new URL(u)
    return protocol === 'https:' && RESIZING_HOSTS.has(host)
  })
  return url && url + SMALL
}

/** Gambar senjata dan artefak, dari nama file di dalam game. */
export function gearIcon(filename: string | undefined): string | undefined {
  return filename && /^\w+$/.test(filename)
    ? `https://upload-os-bbs.mihoyo.com/game_record/genshin/equip/${filename}.png${SMALL}` : undefined
}
