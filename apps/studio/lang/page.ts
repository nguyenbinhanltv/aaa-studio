// A page whose HTML holds both languages (index.html, editor.html, a package's front page): <span data-l="en"> and
// <span data-l="vi"> side by side, one of them hidden by the page's stylesheet, so the words are right in the first
// paint. An attribute is English in the HTML with its Vietnamese in `data-vi`; this puts it in place.
export function pageWords(root: ParentNode = document) {
  for (const e of root.querySelectorAll<HTMLElement>('[data-vi]'))
    for (const name of ['alt', 'placeholder', 'aria-label']) if (e.hasAttribute(name)) e.setAttribute(name, e.dataset.vi!)
}
