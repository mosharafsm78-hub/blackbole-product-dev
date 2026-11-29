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

/* ---------- Boot loader ---------- */
export function Boot({ label = 'Product Development' }) {
  return (
    <motion.div className="boot" initial={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: .5 } }}>
      <div className="boot-inner">
        <motion.div className="boot-mark" initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: .6 }}>
          Black<em>Bole</em>
        </motion.div>
        <div className="boot-bar"><span /></div>
        <div className="boot-sub">{label}</div>
      </div>
    </motion.div>
  )
}

/* ---------- Page wrapper with motion ---------- */
export function Page({ title, sub, actions, children }) {
  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: .35, ease: [.2, .7, .2, 1] }}>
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

export const Stagger = ({ children, className = '', style }) => (
  <motion.div className={className} style={style} initial="h" animate="s" variants={{ s: { transition: { staggerChildren: .05 } } }}>
    {children}
  </motion.div>
)
export const Item = ({ children, className = '', style, onClick, as = 'div' }) => {
  const C = motion[as]
  return (
    <C className={className} style={style} onClick={onClick} variants={{ h: { opacity: 0, y: 12 }, s: { opacity: 1, y: 0, transition: { duration: .35 } } }}>
      {children}
    </C>
  )
}

/* ---------- Modal ---------- */
export function Modal({ open, onClose, title, children, footer, wide }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
          <motion.div className="modal" style={wide ? { width: 'min(1000px,100%)' } : undefined} initial={{ y: 24, scale: .97, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ y: 16, opacity: 0 }} transition={{ type: 'spring', damping: 26, stiffness: 320 }}>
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
  const c = score >= 75 ? ['var(--olive-soft)', 'var(--olive)'] : score >= 50 ? ['var(--amber-soft)', 'var(--amber)'] : ['var(--red-soft)', 'var(--red)']
  return <span className="score" style={{ background: c[0], color: c[1] }}>{score}</span>
}

const CLASS_COLORS = { 'Potential Hero': 'leather', 'Limited Model': 'blue', 'Bulk Production': 'olive', 'Test First': 'amber' }
export const ClassTags = ({ list = [] }) => (
  <div className="tags">{list.map((c) => <span key={c} className={`tag ${CLASS_COLORS[c] || ''}`}>{c}</span>)}</div>
)

const STATUS_COLORS = { idea: '', approved: 'blue', sent_to_supplier: 'amber', sampling: 'amber', revision: 'red', sample_approved: 'olive', production: 'olive', launched: 'leather', dropped: 'red' }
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
