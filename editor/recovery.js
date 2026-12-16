import { projectURL, readProject } from './projects.js'
import { rememberPaint, recoverPaint, forgetPaint } from './scene-recovery.js'
import { svg } from './icons.js'
import './recovery.css'

const $ = (id) => document.getElementById(id)
const key = 'treegen.recent.v1'
const label = (p) =>
  p.kind === 'treegen-scene'
    ? 'Scene Designer · ' + p.entities.length.toLocaleString() + ' trees'
    : p.kind === 'treegen-forest'
    ? 'Forest · ' + p.config.count.toLocaleString() + ' instances'
    : p.species + (p.growth ? ' · ' + p.growth.age + ' yr' : '')
const caption = (p) => p.kind === 'treegen-scene' ? label(p) : label(p) + ' · Seed ' + (p.seed ?? p.config.seed)

export function projectsPanel({ snapshot, open, notify, pause, canRemember = () => true }) {
  const dialog = $('projects')
  let available = true
  let records = []
  const session = Date.now()
  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || '[]')
      if (Array.isArray(saved))
        records = saved.slice(0, 6).filter((r) => Number.isFinite(r?.time) && r?.project)
    } catch {
      available = false
    }
  }
  function write(previous) {
    try {
      localStorage.setItem(key, JSON.stringify(records))
      available = true
      for (const item of previous)
        if (item.paintId && !records.some((r) => r.paintId === item.paintId))
          forgetPaint(item.paintId).catch(() => {})
    } catch {
      available = false
    }
  }
  const revisions = new Map()
  async function remember() {
    if (!canRemember()) return
    // Save completed recipes only. Do not replace a previous session's work
    // when a new tab opens on the default oak.
    const project = snapshot()
    if (!project || project.kind === 'treegen-scene') return
    const id = session + ':' + (project.species ?? 'forest')
    const current = (revisions.get(id) ?? 0) + 1
    revisions.set(id, current)
    const entry = { id, time: Date.now(), project }
    if (project.paint) {
      const { paint, ...metadata } = project
      const paintId = id + ':' + current
      try {
        await rememberPaint(paintId, paint)
        if (revisions.get(id) !== current) return forgetPaint(paintId).catch(() => {})
        entry.project = metadata
        entry.paintId = paintId
      } catch {
        // Private browsing can block IndexedDB; try the full recipe locally.
        if (revisions.get(id) !== current) return
      }
    }
    load()
    const previous = records
    records = [entry, ...previous.filter((r) => r.id !== id)].sort((a, b) => b.time - a.time).slice(0, 6)
    write(previous)
    if (!available && project.paint) {
      if (entry.paintId) forgetPaint(entry.paintId).catch(() => {})
      notify('Browser recovery unavailable. Save JSON to keep your paint.', true)
    }
  }
  function recent() {
    const list = $('recents')
    list.replaceChildren()
    $('localNote').textContent = available
      ? records.length
        ? 'Up to six recent designs stay in this browser. Save JSON for a permanent copy.'
        : 'Your latest edits will appear here after a successful build.'
      : 'Browser storage is unavailable. Save JSON to keep your work.'
    for (const item of records) {
      let project
      try {
        project = readProject(item.project)
      } catch {
        continue
      }
      const row = document.createElement('div')
      const restore = document.createElement('button')
      restore.innerHTML = '<strong></strong><small></small>'
      restore.querySelector('strong').textContent = caption(project)
      restore.querySelector('small').textContent = new Date(item.time).toLocaleString()
      restore.onclick = async () => {
        dialog.close()
        try {
          if (!item.paintId) return await open(project)
          const paint = await recoverPaint(item.paintId)
          if (!paint) throw Error('Paint layers unavailable. Open the saved JSON instead.')
          await open(readProject({ ...item.project, paint }))
        } catch (error) {
          notify(error.message)
        }
      }
      const remove = document.createElement('button')
      remove.title = 'Remove local copy of ' + label(project)
      remove.setAttribute('aria-label', remove.title)
      remove.innerHTML = svg('X')
      remove.onclick = () => {
        // Preserve edits from other tabs made while the dialog was open.
        load()
        const previous = records
        records = records.filter((r) => r.id !== item.id || r.time !== item.time)
        write(previous)
        recent()
      }
      row.append(restore, remove)
      list.append(row)
    }
  }
  $('projectMenu').onclick = () => {
    pause()
    load()
    recent()
    const project = snapshot()
    $('projectTitle').textContent = project ? caption(project) : 'Waiting for a valid project'
    $('projectLink').hidden = true
    $('shareProject').disabled = $('saveProject').disabled = !project
    $('shareProject').textContent = 'Copy link'
    $('shareProject').onclick = async () => {
      const field = $('projectLink')
      const url = projectURL(project, true)
      if (!url) {
        $('localNote').textContent = 'Too large for a link. Use Save JSON to share this project.'
        return
      }
      field.value = url
      try {
        await navigator.clipboard.writeText(field.value)
        $('shareProject').textContent = 'Link copied'
      } catch {
        field.hidden = false
        field.focus()
        field.select()
        $('shareProject').textContent = 'Select link'
      }
    }
    dialog.showModal()
  }
  $('closeProjects').onclick = () => dialog.close()
  $('saveProject').onclick = () => {
    dialog.close()
    $('save').click()
  }
  $('openProject').onclick = () => {
    dialog.close()
    $('open').click()
  }
  return { remember }
}
