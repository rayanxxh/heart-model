import {detailId} from './additions.js'
const normalize = (value) =>
  value
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
export function makeIndex(groups) {
  return groups.flatMap(([group, view, items], g) =>
    items.map(([name, , , , info, keywords], i) => ({
      group,
      view,
      g,
      i,
      name,
      slug: normalize(name).replaceAll(' ', '-'),
      terms: normalize([name, keywords, group, info].join(' ')),
      priority: normalize([name, keywords].join(' ')),
    })),
  )
}
export function findParts(index, text, filter) {
  const term = normalize(text)
  const words = term.split(' ')
  const rank = (entry) =>
    normalize(entry.name) === term
      ? 0
      : entry.priority.startsWith(term)
        ? 1
        : entry.priority.includes(term)
          ? 2
          : 3
  return index
    .filter(
      (entry) =>
        (!filter || filter === entry.group) &&
        words.every((word) => entry.terms.includes(word)),
    )
    .sort((a, b) => rank(a) - rank(b))
}
export function setupSearch(index, selectPart) {
  const dialog = document.querySelector('#atlas')
  const input = dialog.querySelector('input'),
    filter = dialog.querySelector('select')
  const results = dialog.querySelector('#results')
  for (const group of new Set(index.map((row) => row.group)))
    filter.add(new Option(group, group))
  let matches, onlyNew=false
  const latest=dialog.querySelector('#latest')
  latest.onclick=()=> {
    onlyNew=!onlyNew
    if(onlyNew){input.value='';filter.value=''}
    refresh()
  }
  function refresh() {
    latest.setAttribute('aria-pressed',onlyNew)
    matches = findParts(onlyNew ? index.filter(entry=>detailId(entry.name)) : index, input.value, filter.value)
    results.replaceChildren(
      ...matches.map((entry) => {
        const button = document.createElement('button')
        button.textContent = entry.name
        const tag = document.createElement('small')
        tag.textContent = entry.group
        button.append(tag)
        button.onclick = () => {
          dialog.close()
          selectPart(entry)
        }
        return button
      }),
    )
    results.scrollTop = 0
    dialog.querySelector('output').textContent = matches.length
      ? matches.length +
        ' ' +
        (matches.length === 1 ? 'structure' : 'structures')
      : 'No matches. Try another name or region.'
  }
  input.oninput = filter.onchange = refresh
  input.onkeydown = (e) => {
    if (e.key === 'Enter' && matches.length) {
      e.preventDefault()
      results.firstChild.click()
    }
    if (e.key === 'ArrowDown' && matches.length) {
      e.preventDefault()
      results.firstChild.focus()
    }
  }
  results.onkeydown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const next =
        e.key === 'ArrowDown'
          ? e.target.nextElementSibling
          : e.target.previousElementSibling || input
      next?.focus()
    }
  }
  dialog.querySelector('#close').onclick = () => dialog.close()
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close()
  }
  function open(added=false) {
    onlyNew=added===true
    input.value = ''
    filter.value = ''
    refresh()
    dialog.showModal()
    input.focus()
    input.select()
  }
  document.querySelectorAll('.browse').forEach((button) => {
    button.querySelector('span').textContent = 'All ' + index.length + ' parts'
    button.onclick = open
  })
  return { dialog, open }
}
