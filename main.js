import './style.css'

const BUCKET_COUNT = 101
const STORAGE_KEY = 'student-hash-table-records'

class HashTable {
  constructor(size = BUCKET_COUNT) {
    this.size = size
    this.buckets = Array.from({ length: size }, () => [])
  }

  hash(key) {
    let h = 0
    const normalized = String(key).trim().toUpperCase()
    for (let i = 0; i < normalized.length; i++) {
      h = (h * 31 + normalized.charCodeAt(i)) >>> 0
    }
    return h % this.size
  }

  insert(record) {
    const key = record.regNo.trim().toUpperCase()
    const index = this.hash(key)
    const bucket = this.buckets[index]
    if (bucket.some((r) => r.regNo.toUpperCase() === key)) return false
    bucket.push({ ...record, regNo: key })
    return true
  }

  get(key) {
    const normalized = String(key).trim().toUpperCase()
    const bucket = this.buckets[this.hash(normalized)]
    return bucket.find((r) => r.regNo.toUpperCase() === normalized) || null
  }

  update(key, changes) {
    const normalized = String(key).trim().toUpperCase()
    const bucket = this.buckets[this.hash(normalized)]
    const record = bucket.find((r) => r.regNo.toUpperCase() === normalized)
    if (!record) return false
    Object.assign(record, changes)
    record.regNo = normalized
    return true
  }

  delete(key) {
    const normalized = String(key).trim().toUpperCase()
    const index = this.hash(normalized)
    const bucket = this.buckets[index]
    const idx = bucket.findIndex((r) => r.regNo.toUpperCase() === normalized)
    if (idx === -1) return false
    bucket.splice(idx, 1)
    return true
  }

  getAll() {
    return this.buckets.flat()
  }

  stats() {
    const used = this.buckets.filter((b) => b.length > 0).length
    const longest = this.buckets.reduce((max, b) => Math.max(max, b.length), 0)
    return {
      records: this.getAll().length,
      usedBuckets: used,
      loadFactor: this.getAll().length / this.size,
      longestChain: longest,
    }
  }

  toJSON() {
    return JSON.stringify(this.buckets)
  }

  static fromJSON(json, size = BUCKET_COUNT) {
    const table = new HashTable(size)
    if (json) {
      try {
        const parsed = JSON.parse(json)
        if (Array.isArray(parsed) && parsed.length === size) {
          table.buckets = parsed.map(
            (b) => (Array.isArray(b) ? b.filter((r) => r && typeof r === 'object' && r.regNo) : [])
          )
        }
      } catch {
        // corrupt storage: start fresh
      }
    }
    return table
  }
}

const table = HashTable.fromJSON(localStorage.getItem(STORAGE_KEY) || 'null')

const persist = () => localStorage.setItem(STORAGE_KEY, table.toJSON())

const form = document.getElementById('student-form')
const regNoInput = document.getElementById('reg-no')
const nameInput = document.getElementById('name')
const deptInput = document.getElementById('department')
const cgpaInput = document.getElementById('cgpa')
const tableBody = document.getElementById('table-body')
const emptyState = document.getElementById('empty-state')
const recordCount = document.getElementById('record-count')
const toast = document.getElementById('toast')

let toastTimer = null
function showToast(message, type = 'info') {
  toast.textContent = message
  toast.className = `toast show ${type}`
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (toast.className = 'toast'), 3200)
}

function readForm() {
  const regNo = regNoInput.value.trim()
  const name = nameInput.value.trim()
  const department = deptInput.value
  const cgpa = parseFloat(cgpaInput.value)

  if (!regNo || !name || !department) {
    showToast('Please fill in register number, name and department.', 'error')
    return null
  }
  if (Number.isNaN(cgpa) || cgpa < 0 || cgpa > 10) {
    showToast('CGPA must be a number between 0 and 10.', 'error')
    return null
  }
  return { regNo, name, department, cgpa }
}

function cgpaClass(cgpa) {
  if (cgpa >= 8.5) return 'cgpa-excellent'
  if (cgpa >= 6.5) return 'cgpa-good'
  return 'cgpa-average'
}

function render(records, title) {
  tableBody.innerHTML = ''

  if (records.length === 0) {
    emptyState.classList.remove('hidden')
    document.querySelector('.table-wrap table').style.display = 'none'
  } else {
    emptyState.classList.add('hidden')
    document.querySelector('.table-wrap table').style.display = ''
    for (const r of records) {
      const row = document.createElement('tr')
      row.className = 'row-in'
      row.innerHTML = `
        <td class="mono">${escapeHtml(r.regNo)}</td>
        <td>${escapeHtml(r.name)}</td>
        <td>${escapeHtml(r.department)}</td>
        <td><span class="cgpa-pill ${cgpaClass(r.cgpa)}">${r.cgpa.toFixed(2)}</span></td>
        <td class="mono">${table.hash(r.regNo)}</td>
        <td class="actions-col">
          <button class="icon-btn" data-action="load" data-reg="${escapeHtml(r.regNo)}" title="Load into form">Edit</button>
          <button class="icon-btn danger" data-action="delete" data-reg="${escapeHtml(r.regNo)}" title="Delete record">Delete</button>
        </td>`
      tableBody.appendChild(row)
    }
  }

  recordCount.textContent = `${records.length} record${records.length === 1 ? '' : 's'}`
  document.querySelector('.results-header .card-title').textContent = title

  const stats = table.stats()
  document.getElementById('stat-records').textContent = stats.records
  document.getElementById('stat-buckets').textContent = `${stats.usedBuckets} / ${table.size}`
  document.getElementById('stat-load').textContent = stats.loadFactor.toFixed(2)
  document.getElementById('stat-longest').textContent = stats.longestChain
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]))
}

function resetForm() {
  form.reset()
  regNoInput.focus()
}

document.getElementById('btn-add').addEventListener('click', () => {
  const record = readForm()
  if (!record) return
  if (table.get(record.regNo)) {
    showToast(`A student with register number ${record.regNo.toUpperCase()} already exists.`, 'error')
    return
  }
  table.insert(record)
  persist()
  render([record], 'Added Record')
  showToast(`${record.name} added to bucket ${table.hash(record.regNo)}.`, 'success')
  resetForm()
})

document.getElementById('btn-search').addEventListener('click', () => {
  const key = regNoInput.value.trim()
  if (!key) {
    showToast('Enter a register number to search.', 'error')
    return
  }
  const record = table.get(key)
  if (!record) {
    render([], `Search: ${key.toUpperCase()}`)
    showToast(`No student found with register number ${key.toUpperCase()}.`, 'error')
    return
  }
  nameInput.value = record.name
  deptInput.value = record.department
  cgpaInput.value = record.cgpa
  render([record], `Search: ${record.regNo}`)
  showToast(`Found ${record.name} in bucket ${table.hash(record.regNo)}.`, 'success')
})

document.getElementById('btn-update').addEventListener('click', () => {
  const record = readForm()
  if (!record) return
  const existing = table.get(record.regNo)
  if (!existing) {
    showToast(`No student with register number ${record.regNo.toUpperCase()} to update.`, 'error')
    return
  }
  table.update(record.regNo, { name: record.name, department: record.department, cgpa: record.cgpa })
  persist()
  render([table.get(record.regNo)], 'Updated Record')
  showToast(`Record ${record.regNo.toUpperCase()} updated.`, 'success')
})

document.getElementById('btn-delete').addEventListener('click', () => {
  const key = regNoInput.value.trim()
  if (!key) {
    showToast('Enter a register number to delete.', 'error')
    return
  }
  const record = table.get(key)
  if (!record) {
    showToast(`No student with register number ${key.toUpperCase()}.`, 'error')
    return
  }
  table.delete(key)
  persist()
  resetForm()
  render(table.getAll(), 'All Records')
  showToast(`Record ${record.regNo} deleted.`, 'success')
})

document.getElementById('btn-display').addEventListener('click', () => {
  render(table.getAll(), 'All Records')
  if (table.getAll().length === 0) showToast('No records stored yet.', 'info')
})

tableBody.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-action]')
  if (!btn) return
  const reg = btn.dataset.reg
  if (btn.dataset.action === 'load') {
    const record = table.get(reg)
    if (record) {
      regNoInput.value = record.regNo
      nameInput.value = record.name
      deptInput.value = record.department
      cgpaInput.value = record.cgpa
      regNoInput.focus()
      showToast(`${record.name} loaded into the form.`, 'info')
    }
  } else if (btn.dataset.action === 'delete') {
    table.delete(reg)
    persist()
    render(table.getAll(), 'All Records')
    showToast(`Record ${reg} deleted.`, 'success')
  }
})

regNoInput.addEventListener('input', () => {
  regNoInput.value = regNoInput.value.toUpperCase()
})

render(table.getAll(), 'All Records')
