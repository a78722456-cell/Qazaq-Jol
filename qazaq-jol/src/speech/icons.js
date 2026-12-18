const icons = {
  arrow:'M4 12h16m-6-6 6 6-6 6', back:'M20 12H4m6-6-6 6 6 6',
  time:'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
  mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11v1a7 7 0 0 0 14 0v-1m-7 8v3m-3 0h6',
  words:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  play:'M6 4l13 8-13 8z', stop:'M5 5h14v14H5z',
  down:'M6 9l6 6 6-6', reset:'M3 4v6h6M3 10a9 9 0 1 1 1 7',
  translate:'M2 5h12M8 2v3m4 0q-1 9-10 12m3-9q2 5 7 7m0 6 5-13 5 13m-8-4h6',
  shuffle:'M3 6h2q4 0 7 6t7 6h2m-3-3 3 3-3 3M3 18h2q2 0 4-3m6-6q2-3 4-3h2m-3-3 3 3-3 3',
  check:'M4 12l5 5L20 6', close:'M5 5l14 14M5 19 19 5',
  light:'M9 21h6M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9z',
  bag:'M9 5a3 3 0 0 1 6 0M4 12a8 8 0 0 1 16 0v8q0 2-2 2H6q-2 0-2-2zM8 21v-7h8v7M9 10h6',
  hat:'M2 9l10-5 10 5-10 5zM6 11v6q6 4 12 0v-6m4-2v7'
}
function icon(key){
  return `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="${icons[key]}"/></svg>`
}
function svg(box,body,label=''){
  return `<svg ${label ? 'role="img" aria-label="'+escapeText(label)+'"' : 'aria-hidden="true"'} viewBox="${box}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`
}
function at(x,y,k,art,angle=0){
  return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${k})">${art}</g>`
}
const spark = '<path d="M0-17Q1-1 13 0Q1 1 0 17Q-2 1-13 0Q-2-1 0-17" fill="#fffaf1"/>'
const plane = svg('0 0 290 100',`
  <path d="M4 74C56 22 97 90 130 69S115 28 110 58S176 89 220 39" stroke="#4eaaa2" stroke-width="2.6" stroke-dasharray="6 8" stroke-linecap="round" fill="none"/>
  <path fill="#087c78" d="M202 38L275 9l-52 60-4-24z"/>
  <path fill="#52cbc2" d="M192 34L275 9l-57 36z"/>
  <path fill="#20ada5" d="M221 49l54-40-26 62z"/>
  <path fill="#154f5a" d="M221 49l2 20 8-12z"/>
  <path d="M180 18l-6-8m16 6-1-9m-16 20-9-4M265 75l6 7m0-17 10 4" stroke="#f8b532" stroke-width="4" stroke-linecap="round"/>`)
