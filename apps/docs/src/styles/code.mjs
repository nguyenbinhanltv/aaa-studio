// Code in shades of grey: words by weight and light, never by hue.
const theme = (name, type, [bg, fg, soft, faint]) => ({
  name,
  type,
  colors: { 'editor.background': bg, 'editor.foreground': fg },
  tokenColors: [
    { settings: { background: bg, foreground: fg } },
    { scope: ['comment', 'punctuation.definition.comment'], settings: { foreground: faint, fontStyle: 'italic' } },
    { scope: ['string', 'constant.other.symbol', 'markup.inline.raw'], settings: { foreground: soft } },
    { scope: ['keyword', 'storage', 'entity.name.tag', 'support.type.property-name', 'markup.heading'], settings: { foreground: fg, fontStyle: 'bold' } },
    { scope: ['punctuation', 'meta.brace'], settings: { foreground: faint } },
  ],
})
export const codeLight = theme('mono-light', 'light', ['#fafafa', '#0a0a0a', '#404040', '#636363'])
export const codeDark = theme('mono-dark', 'dark', ['#171717', '#fafafa', '#d4d4d4', '#a3a3a3'])
