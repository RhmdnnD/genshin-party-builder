import '@testing-library/jest-dom/vitest'

// jsdom menganggap layarnya 1024 piksel. Tes memakai susunan buku yang lebar, kecuali yang mengubahnya sendiri.
if (typeof window !== 'undefined') {
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList
}
