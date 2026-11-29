import { Fragment, useState } from 'react'
import { BRAND } from '../lib/colors'
import SearchInput from './SearchInput'
import Switch from './Switch'
import { COUVERTURE_OPACITY, LEGEND_GROUP_TITLES, SHARED_MODES, type ColorMode, type LegendItem, type SharedMode } from '../lib/mapModel'
import { formatPct, perfBucketOf, perfText, type Perf } from '../lib/performance'
import { NO_PRIORITY_COLOR, PRIORITES } from '../lib/recrutement'
import { plural } from '../lib/text'
import type { Couverture } from '../lib/types'

type SwatchKind = Couverture | SharedMode

/** Pastille de légende dessinée comme sur la carte (mêmes motifs). */
export function KeySwatch({ kind }: { kind: SwatchKind }) {
  const c = BRAND.saphir
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" className="key-swatch" aria-hidden="true">
      <defs>
        <clipPath id={`ks-${kind}`}>
          <rect width="18" height="18" rx="4.5" />
        </clipPath>
        <pattern id="ks-dots" patternUnits="userSpaceOnUse" width="4.5" height="4.5">
          <circle cx="2.25" cy="2.25" r="1.05" fill={c} />
        </pattern>
      </defs>
      <g clipPath={`url(#ks-${kind})`}>
        <rect width="18" height="18" fill="#ffffff" />
        {kind === 'propre' && <rect width="18" height="18" fill={c} fillOpacity={COUVERTURE_OPACITY.propre} />}
        {kind === 'partiel' &&
          [-18, -9, 0, 9, 18].map((o) => (
            <path key={o} d={`M${o},18 L${o + 18},0 L${o + 22.5},0 L${o + 4.5},18 Z`} fill={c} fillOpacity={COUVERTURE_OPACITY.partiel} />
          ))}
        {kind === 'gestion_partiel' &&
          [-13.5, -4.5, 4.5, 13.5].map((o) => (
            <path key={o} d={`M${o},18 L${o + 18},0`} stroke={c} strokeWidth={1.6} strokeDasharray="2.6 1.9" fill="none" />
          ))}
        {kind === 'gestion' && (
          <>
            <rect width="18" height="18" fill={c} fillOpacity={0.16} />
            <rect width="18" height="18" fill="url(#ks-dots)" />
          </>
        )}
        {kind === 'rayures' &&
          [-18, -9, 0, 9, 18].map((o, i) => (
            <path key={o} d={`M${o},18 L${o + 18},0 L${o + 22.5},0 L${o + 4.5},18 Z`} fill={i % 2 ? BRAND.jaune : c} />
          ))}
        {kind === 'decoupage' && (
          <>
            <rect width="6" height="18" fill={c} />
            <rect x="6" width="6" height="18" fill={BRAND.jaune} />
            <rect x="12" width="6" height="18" fill="#3f9b6b" />
          </>
        )}
        {kind === 'dominante' && (
          <>
            <rect width="18" height="18" fill={c} fillOpacity={COUVERTURE_OPACITY.propre} />
            <rect x="7" y="9.5" width="10" height="7" rx="3.5" fill="#ffffff" />
            <text x="12" y="13.2" fontSize="5.6" fontWeight="700" fill={c} textAnchor="middle" dominantBaseline="central">
              +2
            </text>
          </>
        )}
        {kind === 'camemberts' && (
          <>
            <rect width="18" height="18" fill="#eef3fa" />
            <path d="M9,9 L9,3.5 A5.5,5.5 0 0 1 9,14.5 Z" fill={c} />
            <path d="M9,9 L9,14.5 A5.5,5.5 0 0 1 9,3.5 Z" fill={BRAND.jaune} />
          </>
        )}
      </g>
      <rect x="0.5" y="0.5" width="17" height="17" rx="4" fill="none" stroke="rgb(0 0 0 / 12%)" />
    </svg>
  )
}

/** Pastille d'un département à recruter, comme sur la carte : rayée à la couleur de sa priorité, de gris sans priorité. */
export function HatchSwatch({ color }: { color: string }) {
  const id = `hs-${color.slice(1)}`
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" className="key-swatch" aria-hidden="true">
      <defs>
        <clipPath id={id}>
          <rect width="18" height="18" rx="4.5" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>
        <rect width="18" height="18" fill="#ffffff" />
        <rect width="18" height="18" fill={color} fillOpacity={0.14} />
        {[-12, -6, 0, 6, 12].map((o) => (
          <path key={o} d={`M${o},0 L${o + 18},18`} stroke={color} strokeWidth={1.8} fill="none" />
        ))}
      </g>
      <rect x="0.5" y="0.5" width="17" height="17" rx="4" fill="none" stroke="rgb(0 0 0 / 12%)" />
    </svg>
  )
}

/** Département vide, sans priorité ni groupe : gris uni, comme sur la carte. */
export function EmptySwatch() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" className="key-swatch" aria-hidden="true">
      <rect x="0.75" y="0.75" width="16.5" height="16.5" rx="4" fill="#e9ecf1" stroke="#b4c0cf" strokeWidth="1.5" />
    </svg>
  )
}

/** Occupé mais à recruter : la couleur d'un commercial, les hachures de la priorité par-dessus (D-016). */
export function OverlaySwatch({ color }: { color: string }) {
  const id = `os-${color.slice(1)}`
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" className="key-swatch" aria-hidden="true">
      <defs>
        <clipPath id={id}>
          <rect width="18" height="18" rx="4.5" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>
        <rect width="18" height="18" fill={BRAND.saphir} fillOpacity={COUVERTURE_OPACITY.propre} />
        {[-12, -6, 0, 6, 12].map((o) => (
          <Fragment key={o}>
            <path d={`M${o},0 L${o + 18},18`} stroke="#ffffff" strokeOpacity={0.85} strokeWidth={3.2} fill="none" />
            <path d={`M${o},0 L${o + 18},18`} stroke={color} strokeWidth={1.6} fill="none" />
          </Fragment>
        ))}
      </g>
      <rect x="0.5" y="0.5" width="17" height="17" rx="4" fill="none" stroke="rgb(0 0 0 / 12%)" />
    </svg>
  )
}

interface KeyProps {
  sharedMode?: SharedMode
  onSharedMode?: (mode: SharedMode) => void
  /** Afficher ou cacher les départements à recruter (le même réglage que dans les filtres). */
  recruit?: RecruitToggle
}

export interface RecruitToggle {
  shown: boolean
  onChange: (shown: boolean) => void
  /** Pourquoi ils restent cachés malgré tout (un filtre de personnes). */
  note?: string | null
}

export function CoverageKey({ sharedMode = 'rayures', onSharedMode, recruit }: KeyProps) {
  return (
    <div className="coverage-key" aria-label="Lecture des couleurs">
      <div>
        <KeySwatch kind="propre" /> Propre
      </div>
      <div>
        <KeySwatch kind="partiel" /> Partiel
      </div>
      <div>
        <KeySwatch kind="gestion" /> Gestion
      </div>
      <div>
        <KeySwatch kind="gestion_partiel" /> Gestion-partiel
      </div>
      {PRIORITES.map((p) => (
        <div key={p.value}>
          <HatchSwatch color={p.color} /> À recruter, priorité {p.value}
        </div>
      ))}
      <div>
        <HatchSwatch color={NO_PRIORITY_COLOR} /> À recruter, sans priorité
      </div>
      <div>
        <OverlaySwatch color={PRIORITES[0].color} /> Déjà occupé, à recruter aussi
      </div>
      <div>
        <EmptySwatch /> Sans commercial
      </div>
      {recruit && (
        <div className="recruit-toggle">
          <Switch checked={recruit.shown} onChange={recruit.onChange} label="Afficher les départements à recruter" />
          {recruit.note && <span className="muted small">{recruit.note}</span>}
        </div>
      )}
      {onSharedMode && (
        <div className="shared-mode">
          <span>Zones partagées</span>
          <div className="shared-picker" role="group" aria-label="Affichage des zones partagées">
            {SHARED_MODES.map((m) => (
              <button key={m.key} type="button" aria-pressed={sharedMode === m.key} onClick={() => onSharedMode(m.key)}>
                <KeySwatch kind={m.key} />
                <span>{m.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/** Barre de progression vers l'objectif (pleine à 100 %, couleur du niveau atteint). */
export function PerfBar({ perf }: { perf: Perf }) {
  const pct = perf.pct ?? 0
  return (
    <span className="perf-line">
      <span className="perf-bar" aria-hidden="true">
        <span style={{ width: `${Math.min(100, pct * 100)}%`, background: perfBucketOf(perf.pct).color }} />
      </span>
      <span className="perf-text">{perfText(perf)}</span>
    </span>
  )
}

function PerfKey({ year }: { year: number }) {
  return (
    <div className="heat-key">
      <p>
        Couleur d'une zone : taux d'atteinte de l'objectif {year} des commerciaux présents (CA cumulés ÷ objectifs
        cumulés). L'onglet et les filtres s'appliquent.
      </p>
      <p className="muted small">Cliquez sur un niveau pour isoler ses zones, ou sur un commercial du classement.</p>
    </div>
  )
}

function HeatKey() {
  return (
    <div className="heat-key">
      <p>
        Score par zone : chaque commercial compte <strong>1</strong> en propre, <strong>½</strong> en partiel,{' '}
        <strong>¼</strong> en gestion et <strong>⅛</strong> en gestion-partiel. Les filtres et l'onglet s'appliquent.
      </p>
      <p className="muted small">Cliquez sur un niveau pour isoler ses zones.</p>
    </div>
  )
}

interface Props {
  items: LegendItem[]
  /** Vue Performance : commerciaux classés par taux d'atteinte. */
  ranking: LegendItem[]
  year: number
  colorMode: ColorMode
  /** Ce que la recherche parcourt : « commercial », « Manager »… */
  what: string
  highlighted: Set<string>
  onToggle: (key: string) => void
  onClear: () => void
  sharedMode: SharedMode
  onSharedMode: (mode: SharedMode) => void
  recruit?: RecruitToggle
}

export default function Legend({ items, ranking, year, colorMode, what, highlighted, onToggle, onClear, sharedMode, onSharedMode, recruit }: Props) {
  const [search, setSearch] = useState('')
  const perfMode = colorMode === 'performance'
  const heat = colorMode === 'couverture' || perfMode
  const q = search.trim().toLowerCase()
  const visible = q && !heat ? items.filter((it) => it.label.toLowerCase().includes(q) || it.detail.toLowerCase().includes(q)) : items

  return (
    <>
      {perfMode ? <PerfKey year={year} /> : heat ? <HeatKey /> : <CoverageKey sharedMode={sharedMode} onSharedMode={onSharedMode} recruit={recruit} />}
      <div className="row" style={{ marginBottom: 8 }}>
        {!heat && items.length > 8 && (
          <SearchInput className="grow" value={search} onChange={setSearch} placeholder={`Rechercher un ${what}…`} />
        )}
        {highlighted.size > 0 && (
          <button type="button" className="btn small" onClick={onClear}>
            Tout afficher
          </button>
        )}
      </div>
      {!items.length && <p className="muted">Aucune zone à afficher avec ces filtres.</p>}
      <ul className="legend-list">
        {visible.map((it, i) => (
          <Fragment key={it.key}>
            {it.group && it.group !== visible[i - 1]?.group && (
              <li className="legend-group">
                <span>{LEGEND_GROUP_TITLES[it.group]}</span>
                <span className="muted">{visible.filter((x) => x.group === it.group).length}</span>
              </li>
            )}
            <li>
              <button
                type="button"
                className="legend-item"
                aria-pressed={highlighted.has(it.key)}
                onClick={() => onToggle(it.key)}
                title={heat ? 'Cliquer pour isoler les zones de ce niveau' : 'Cliquer pour mettre ses zones en évidence'}
              >
                {it.key.startsWith('r:') ? <HatchSwatch color={it.color} /> : <span className="swatch" style={{ background: it.color }} />}
                <span style={{ minWidth: 0 }}>
                  <span className="l-name">{it.shortLabel ?? it.label}</span>
                  {it.detail && <span className="l-detail">{it.detail}</span>}
                  {it.perf?.hasData && <PerfBar perf={it.perf} />}
                </span>
                <span className="l-count">
                  {plural(it.zoneCount, 'zone')}
                </span>
              </button>
            </li>
          </Fragment>
        ))}
      </ul>
      {heat && <p className="muted small">Comptes sur les départements, les DROM et Monaco{perfMode ? ' couverts' : ''}.</p>}
      {perfMode && (
        <div className="ranking">
          <h3>Classement {year}</h3>
          {!ranking.length && <p className="muted small">Aucun CA ni objectif saisi pour {year} avec ces filtres.</p>}
          <ol className="legend-list">
            {ranking.map((it, i) => (
              <li key={it.key}>
                <button
                  type="button"
                  className="legend-item rank-item"
                  aria-pressed={highlighted.has(it.key)}
                  onClick={() => onToggle(it.key)}
                  title="Cliquer pour mettre ses zones en évidence"
                >
                  <span className="rank">{i + 1}</span>
                  <span style={{ minWidth: 0 }}>
                    <span className="l-name">{it.label}</span>
                    {it.perf && <PerfBar perf={it.perf} />}
                  </span>
                  <span className="l-count rank-pct" style={{ color: perfBucketOf(it.perf?.pct ?? null).color }}>
                    {formatPct(it.perf?.pct ?? null)}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      )}
    </>
  )
}
