export const defaultAnimator = () => ({ clip: 0, enabled: true, loop: true, speed: 1 })

export function readAnimator(value, model) {
  const { clip, enabled, loop, speed } = value ?? {}
  if (
    !model ||
    !Number.isInteger(clip) ||
    clip < 0 ||
    clip >= 256 ||
    clip >= model.clipCount ||
    typeof enabled !== 'boolean' ||
    typeof loop !== 'boolean' ||
    !Number.isFinite(speed) ||
    speed < 0.01 ||
    speed > 8
  )
    throw Error('Invalid Animator settings.')
  return { clip, enabled, loop, speed }
}

export function install(ctx) {
  const panel = document.createElement('details')
  panel.open = true
  panel.innerHTML = `
    <summary>Model</summary>
    <div class="sceneField" data-info></div>
    <details><summary>Skeleton</summary><div style="max-height:160px;overflow:auto"></div></details>
    <details><summary>Animation clips</summary><div style="max-height:160px;overflow:auto"></div></details>
    <div class="dockActions"><button type="button">Add Component · Animator</button></div>
    <details open>
      <summary>Animator</summary>
      <label>Enabled<input type="checkbox" name="enabled"></label>
      <label>Clip<select name="clip"></select></label>
      <label>Speed<input type="number" min="0.01" max="8" step="0.01" name="speed"></label>
      <label>Loop<input type="checkbox" name="loop"></label>
      <div class="dockActions"><button type="button">Remove Animator</button></div>
    </details>
    <div class="sceneField" data-note></div>`
  ctx.inspector.append(panel)
  const [bones, clips, animator] = panel.querySelectorAll('details')
  const [add, remove] = panel.querySelectorAll('button')
  const [enabled, clip, speed, loop] = panel.querySelectorAll('input,select')

  function set(value) {
    const changes = ctx.selected().map((item) => {
      const next = { ...item }
      if (value) next.components = { ...item.components, animator: { ...value } }
      else {
        const { animator, ...rest } = item.components ?? {}
        if (Object.keys(rest).length) next.components = rest
        else delete next.components
      }
      return [item, next]
    })
    ctx.run({ entities: changes })
  }
  add.onclick = () => set(defaultAnimator())
  remove.onclick = () => set(null)
  for (const field of [enabled, clip, speed, loop])
    field.onchange = () => {
      if (!speed.checkValidity() || !speed.value || clip.selectedIndex < 0) return refresh()
      set({ enabled: enabled.checked, clip: +clip.value, loop: loop.checked, speed: +speed.value })
    }
  function refresh() {
    const items = ctx.selected()
    const first = items[0]
    const model = first && ctx.modelFor(first.prefab)
    panel.hidden = !model || items.some((item) => item.prefab !== first.prefab)
    if (panel.hidden) return
    const { rigs, joints, clips: animations } = model
    panel.querySelector('[data-info]').textContent =
      `${rigs} rigs · ${joints.length} bones · ${animations.length} clips`
    bones.hidden = !joints.length
    clips.hidden = !animations.length
    bones.lastElementChild.replaceChildren(
      ...joints.map(({ name, depth }) => {
        const row = document.createElement('div')
        row.style.paddingLeft = Math.min(depth, 12) * 10 + 'px'
        row.textContent = name
        return row
      }),
    )
    const labels = animations.map((a, i) => `${i + 1}. ${a.name} · ${a.duration.toFixed(2)} s`)
    clips.lastElementChild.replaceChildren(
      ...labels.map((text) => {
        const row = document.createElement('div')
        row.textContent = text
        return row
      }),
    )
    const settings = first.components?.animator
    const mixed = items.some(
      (item) => JSON.stringify(item.components?.animator) !== JSON.stringify(settings),
    )
    add.parentElement.hidden = !animations.length || (!!settings && !mixed)
    add.textContent = mixed ? 'Reset Animator on selection' : 'Add Component · Animator'
    animator.hidden = !settings || mixed
    panel.querySelector('[data-note]').textContent = mixed
      ? 'Mixed Animator settings'
      : animations.length || rigs
        ? 'ZIP includes original GLB and component settings. Exported scenes use the static pose.'
        : ''
    if (animator.hidden) return
    clip.replaceChildren(...labels.map((label, i) => new Option(label, i)))
    clip.value = String(settings.clip)
    enabled.checked = settings.enabled
    speed.value = settings.speed
    loop.checked = settings.loop
  }
  return { refresh }
}
