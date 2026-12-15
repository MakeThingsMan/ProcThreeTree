function requestScene(mode, operation) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('treegen-scenes', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('projects')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      const transaction = db.transaction('projects', mode)
      const request = operation(transaction.objectStore('projects'))
      transaction.oncomplete = () => { db.close(); resolve(request.result) }
      transaction.onabort = () => { db.close(); reject(transaction.error) }
    }
  })
}

export const recoverScene = () => requestScene('readonly', (store) => store.get('current'))
export const rememberScene = (scene) =>
  requestScene('readwrite', (store) => store.put(scene, 'current'))

export const rememberTree = (project) =>
  requestScene('readwrite', (store) => store.put(project, 'tree:' + Date.now() + ':' + project.species))
export const savedTrees = () =>
  requestScene('readonly', (store) => store.getAll(IDBKeyRange.bound('tree:', 'tree:\uffff')))
