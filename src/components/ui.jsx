import { createContext, useCallback, useContext, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'

/* ---------- Toasts ---------- */
const ToastCtx = createContext(() => {})
export const useToast = () => useContext(ToastCtx)
export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const push = useCallback((msg, type = 'ok') => {
    const id = Math.random()
    setItems((x) => [...x, { id, msg, type }])
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 4200)
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts">
        <AnimatePresence>
          {items.map((t) => (
            <motion.div key={t.id} className={`toast ${t.type}`} initial={{ opacity: 0, y: 16, scale: .96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, x: 40 }}>
              {t.msg}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  )
}

/* ---------- Shoe line drawing (loafer, lateral side) ---------- */
export const SHOE_PATHS = {
  upper: 'M22 86 Q20 60 34 52 L86 47 Q104 40 124 39 L150 39 Q172 50 198 56 L226 62 Q247 67 247 79 Q247 86 236 86 Z',
  sole: 'M18 86 L240 86 Q246 86 246 91 L246 93 L18 93 Z',
  heel: 'M18 93 L18 101 L64 101 L64 93',
  collar: 'M34 52 Q60 58 86 47',
  stitch: 'M150 44 Q176 54 204 60 Q222 64 234 72',
  apron: 'M120 44 Q138 60 160 64 Q184 68 214 66',
}
export function ShoeLine({ className = '', withStitch = true }) {
  return (
    <svg viewBox="0 0 264 108" className={className} aria-hidden="true">
      <path d={SHOE_PATHS.sole} /><path d={SHOE_PATHS.heel} /><path d={SHOE_PATHS.upper} /><path d={SHOE_PATHS.collar} />
      {withStitch && <><path className="stitch" d={SHOE_PATHS.stitch} /><path className="stitch" d={SHOE_PATHS.apron} /></>}
    </svg>
  )
}

/* ---------- Boot loader ---------- */
export function Boot({ label = 'Product development' }) {
  return (
    <motion.div className="boot" initial={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: .35 } }}>
      <div className="boot-inner">
        <ShoeLine />
        <div className="boot-mark">BlackBole</div>
        <div className="boot-sub">{label}</div>
      </div>
    </motion.div>
  )
}

/* ---------- Page wrapper with motion ---------- */
export function Page({ title, sub, actions, children }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .18 }}>
      <div className="topbar">
        <div>
          <h1 className="page-title">{title}</h1>
          {sub && <p className="page-sub">{sub}</p>}
        </div>
        {actions && <div className="row wrap">{actions}</div>}
      </div>
      <div className="content">{children}</div>
    </motion.div>
  )
}

export const Stagger = ({ children, className = '', style }) => <div className={className} style={style}>{children}</div>
export const Item = ({ children, className = '', style, onClick }) => <div className={className} style={style} onClick={onClick}>{children}</div>

/* ---------- Modal ---------- */
export function Modal({ open, onClose, title, children, footer, wide }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
          <motion.div className="modal" style={wide ? { width: 'min(1000px,100%)' } : undefined} initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 6, opacity: 0 }} transition={{ duration: .18 }}>
            <div className="modal-head">
              <h2>{title}</h2>
              <button className="icon-btn" onClick={onClose}><X size={18} /></button>
            </div>
            <div className="modal-body">{children}</div>
            {footer && <div className="modal-foot">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/* ---------- Form bits ---------- */
export const Field = ({ label, hint, children }) => (
  <div className="field">
    {label && <label>{label}</label>}
    {children}
    {hint && <span className="hint">{hint}</span>}
  </div>
)

export function ChipSelect({ options, value = [], onChange, single }) {
  const toggle = (o) => {
    if (single) return onChange(value === o ? '' : o)
    onChange(value.includes(o) ? value.filter((v) => v !== o) : [...value, o])
  }
  const isOn = (o) => (single ? value === o : value.includes(o))
  return (
    <div className="chips">
      {options.map((o) => (
        <button type="button" key={o} className={`chip ${isOn(o) ? 'on' : ''}`} onClick={() => toggle(o)}>{o}</button>
      ))}
    </div>
  )
}

/** Chips from preset options plus free text for anything extra */
export function MultiPick({ options, value = [], onChange, placeholder = 'Add other…' }) {
  const [txt, setTxt] = useState('')
  const extra = value.filter((v) => !options.includes(v))
  const add = () => {
    const v = txt.trim()
    if (v && !value.includes(v)) onChange([...value, v])
    setTxt('')
  }
  return (
    <div>
      <ChipSelect options={[...options, ...extra]} value={value} onChange={onChange} />
      <input className="input" style={{ marginTop: 8 }} placeholder={placeholder} value={txt}
        onChange={(e) => setTxt(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }}
        onBlur={add} />
    </div>
  )
}

export function ListInput({ value = [], onChange, placeholder }) {
  return (
    <textarea className="input" style={{ minHeight: 70 }} placeholder={placeholder}
      value={value.join('\n')} onChange={(e) => onChange(e.target.value.split('\n').map((s) => s.replace(/^\s+/, '')).filter((s, i, a) => s || i === a.length - 1))} />
  )
}

export const Spinner = () => <span className="spin" />

export function ScoreBadge({ score }) {
  if (score === null || score === undefined) return <span className="tag">—</span>
  const c = score >= 75 ? ['var(--ok-soft)', 'var(--ok)'] : score >= 50 ? ['var(--warn-soft)', 'var(--warn)'] : ['var(--cut-soft)', 'var(--cut)']
  return <span className="score" style={{ background: c[0], color: c[1] }} title="Uniqueness score out of 100">{score}</span>
}

const CLASS_COLORS = { 'Potential Hero': 'pencil', 'Limited Model': 'blue', 'Bulk Production': 'olive', 'Test First': 'amber' }
export const ClassTags = ({ list = [] }) => (
  <div className="tags">{list.map((c) => <span key={c} className={`tag ${CLASS_COLORS[c] || ''}`}>{c}</span>)}</div>
)

const STATUS_COLORS = { idea: '', approved: 'blue', sent_to_supplier: 'amber', sampling: 'amber', revision: 'red', sample_approved: 'olive', production: 'olive', launched: 'pencil', dropped: 'red' }
export const StatusTag = ({ status, label }) => <span className={`tag ${STATUS_COLORS[status] || ''}`}>{label}</span>

export const cleanSvg = (s = '') => s
  .replace(/<script[\s\S]*?<\/script>/gi, '')
  .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
  .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*')/gi, '')
  .replace(/(href|xlink:href)\s*=\s*("|')\s*javascript:[^"']*\2/gi, '')

export function Svg({ markup, className = 'sketch' }) {
  if (!markup) return null
  return <div className={className} dangerouslySetInnerHTML={{ __html: cleanSvg(markup) }} />
}
