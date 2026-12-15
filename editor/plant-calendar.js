import { slider } from './controls.js'
import { svg } from './icons.js'

export function plantCalendar(parent, target, id, change, record, commit) {
  const calendar = document.createElement('section')
  calendar.className = 'growth'
  calendar.innerHTML = `<button class="growthToggle" role="switch" aria-checked="${!!target.phenology}">
    ${svg('Clock3')}Planting calendar<span></span></button><div class="site"></div>`
  parent.append(calendar)
  const toggle = calendar.firstElementChild, site = calendar.lastElementChild
  toggle.id = id
  const date = { day: 191, ...target.phenology }
  site.hidden = !target.phenology
  toggle.onclick = () => {
    record?.()
    site.hidden = !site.hidden
    toggle.setAttribute('aria-checked', String(!site.hidden))
    if (site.hidden) delete target.phenology
    else target.phenology = { ...date }
    change(true)
  }
  slider(site, 'Day of year', 'day', 1, '', date, [1, 365], (day, done) => {
    if (done && day !== date.day) record?.()
    date.day = day
    target.phenology = { ...date }
    change(done)
  }, record, commit)
  return calendar
}
