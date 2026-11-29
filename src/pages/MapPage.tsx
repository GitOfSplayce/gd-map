import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import AppHeader from '../components/AppHeader'
import ExportMenu from '../components/ExportMenu'
import FiltersPanel from '../components/FiltersPanel'
import Icon from '../components/Icon'
import Legend from '../components/Legend'
import MapView, { type MapViewMode } from '../components/MapView'
import ZonePanel from '../components/ZonePanel'
import PlaceCommercial from '../components/PlaceCommercial'
import Sliding from '../components/Sliding'
import Select from '../components/Select'
import Switch from '../components/Switch'
import ZoneTooltip from '../components/ZoneTooltip'
import { useGeo } from '../hooks/useGeo'
import { useMapAccess } from '../hooks/useMapAccess'
import { useSession } from '../hooks/useSession'
import { exportLegend } from '../lib/exportLegend'
import { exportMapPng, visibleZones } from '../lib/exportPng'
import {
  DEFAULT_FILTERS,
  SHARED_MODES,
  activeFilterCount,
  buildMapModel,
  type ColorMode,
  type Filters,
  type SharedMode,
  type Tab,
} from '../lib/mapModel'
import { availableYears, defaultYear } from '../lib/performance'
import { activeManagers, managerLabel } from '../lib/managers'
import { plural } from '../lib/text'
import { signIn, signOut, type SessionRole } from '../lib/session'
import { sortStructures, structureCodes } from '../lib/structures'
import type { MapData } from '../lib/types'
import CodeGate from './CodeGate'

const VIEWS: { key: MapViewMode; label: string }[] = [
  { key: 'france', label: 'France' },
  { key: 'idf', label: 'Île-de-France' },
  { key: 'paris', label: 'Paris' },
]
const COLOR_MODES: { key: ColorMode; label: string }[] = [
  { key: 'commercial', label: 'Commercial' },
  { key: 'manager1', label: 'Manager 1' },
  { key: 'manager2', label: 'Manager 2' },
  { key: 'couverture', label: 'Couverture' },
  { key: 'performance', label: 'Performance' },
]
const SHARED_MODE_KEYS = SHARED_MODES.map((m) => m.key)

/** Le jour de l'export : « 25/11/2026 » dans l'image, « 2026-11-25 » dans le nom du fichier. */
const exportDay = () => {
  const now = new Date()
  return { text: now.toLocaleDateString('fr-FR'), file: now.toISOString().slice(0, 10) }
}

export default function MapPage() {
  const session = useSession()
  const role = session.me.role
  const access = useMapAccess({ loading: session.loading, signedIn: role !== null })

  if (access.data && access.status !== 'locked') {
    return <MapScreen data={access.data} role={role} onLock={access.lock} onReload={access.reload} />
  }
  if (session.loading || access.status === 'checking' || (access.status === 'loading' && role !== null)) {
    return <div className="map-empty">Chargement…</div>
  }
  return (
    <CodeGate
      error={access.error}
      busy={access.status === 'loading'}
      onSubmit={access.submit}
      onPortal={() => signIn('/')}
      // Connecté par le portail, mais sans rôle dans la carte : le code, comme tout le monde
      deniedEmail={session.me.user && !role ? session.me.user.email : null}
      onSignOut={leave}
    />
  )
}

interface ScreenProps {
  data: MapData
  /** null : ouverte avec le code d'accès. */
  role: SessionRole | null
  onLock: () => void
  onReload: () => Promise<unknown>
}

const leave = async () => {
  await signOut()
  window.location.assign('/')
}

function MapScreen({ data, role, onLock, onReload }: ScreenProps) {
  const [params, setParams] = useSearchParams()
  const pick = <T extends string>(key: string, allowed: readonly T[], fallback: T): T => {
    const v = params.get(key) as T | null
    return v && allowed.includes(v) ? v : fallback
  }
  // Onglets : vue globale puis une par structure, dans l'ordre choisi dans l'admin
  const tabs = useMemo<{ key: Tab; label: string; sub: string }[]>(
    () => [
      { key: 'ALL', label: 'Globale', sub: 'Toutes structures' },
      ...sortStructures(data.structures).map((s) => ({ key: s.code, label: s.code, sub: s.nom })),
    ],
    [data.structures],
  )
  const tab = pick<Tab>('onglet', tabs.map((t) => t.key), 'ALL')
  const view = pick<MapViewMode>('vue', VIEWS.map((v) => v.key), 'france')
  // CA et objectifs : admins et managers (vue Performance, année, chiffres de la légende). Un manager
  // désactivé dans les paramètres n'a plus de vue.
  const managers = useMemo(() => activeManagers(data.settings), [data.settings])
  const colorModes = COLOR_MODES.filter(
    (c) => (c.key !== 'performance' || data.chiffres) && ((c.key !== 'manager1' && c.key !== 'manager2') || managers.includes(c.key)),
  ).map((c) => (c.key === 'manager1' || c.key === 'manager2' ? { ...c, label: managerLabel(c.key, managers) } : c))
  const colorMode = pick<ColorMode>('couleur', colorModes.map((c) => c.key), 'commercial')
  const years = useMemo(() => availableYears(data.objectifs), [data.objectifs])
  const year = Number(params.get('annee')) || defaultYear(data.objectifs)
  const showLabels = params.get('codes') !== '0'
  // Mode choisi dans l'adresse, sinon celui fixé par les admins (Paramètres), sinon les rayures
  const defaultShared: SharedMode = data.settings?.default_shared_mode ?? 'rayures'
  const sharedMode = pick<SharedMode>('partage', SHARED_MODE_KEYS, defaultShared)

  const setParam = (key: string, value: string, fallback: string) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p)
        if (value === fallback) next.delete(key)
        else next.set(key, value)
        return next
      },
      { replace: true },
    )

  const [filters, setFilters] = useState<Filters>(() => ({ ...DEFAULT_FILTERS, managerField: managers[0] }))
  const [showFilters, setShowFilters] = useState(false)
  const [highlighted, setHighlighted] = useState<Set<string>>(new Set())
  const [selected, setSelected] = useState<string | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [hover, setHover] = useState<{ code: string; x: number; y: number; w: number; h: number } | null>(null)
  const [reloading, setReloading] = useState(false)
  const svgRef = useRef<SVGSVGElement | null>(null)
  const { geo, error: geoError } = useGeo()

  const model = useMemo(() => buildMapModel(data, tab, filters, colorMode, year), [data, tab, filters, colorMode, year])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setShowFilters(false)
      setSelected(null)
      setSheetOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const toggleHighlight = (key: string) =>
    setHighlighted((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  const setColorMode = (m: ColorMode) => {
    setHighlighted(new Set())
    setParam('couleur', m, 'commercial')
  }

  const filterCount = activeFilterCount(filters)
  /** Lignes de la légende qui sont des personnes (les départements à recruter à part). */
  const people = model.legend.filter((l) => !l.group).length
  const tabInfo = tabs.find((t) => t.key === tab)!
  const updated = data.updated_at ? new Date(data.updated_at).toLocaleDateString('fr-FR') : null

  const reload = async () => {
    setReloading(true)
    try {
      await onReload()
    } finally {
      setReloading(false)
    }
  }

  const exportPng = async ({ withZones }: { withZones: boolean }) => {
    const svg = svgRef.current
    if (!svg) return
    const day = exportDay()
    const parts = [
      VIEWS.find((v) => v.key === view)!.label,
      `couleur : ${colorModes.find((c) => c.key === colorMode)!.label}`,
      filterCount ? `${plural(filterCount, 'filtre actif', 'filtres actifs')}` : null,
      `export du ${day.text}`,
    ]
    await exportMapPng(svg, {
      title: `Carte commerciale – ${tab === 'ALL' ? 'Vue globale' : `${tab} (${tabInfo.sub})`}`,
      subtitle: parts.filter(Boolean).join(' · '),
      legend: exportLegend(model, { shown: visibleZones(svg), sharedMode, highlighted, withZones }),
      filename: `carte-${tab.toLowerCase()}-${view}-${day.file}.png`,
    })
  }

  return (
    <div className="app-shell">
      <AppHeader
        nav={
          <Sliding as="nav" className="tabs" role="tablist" aria-label="Structure">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={tab === t.key}
                onClick={() => {
                  setParam('onglet', t.key, 'ALL')
                  setSelected(null)
                }}
                title={t.sub}
              >
                {t.label}
                <span className="tab-sub hide-mobile">{t.sub}</span>
              </button>
            ))}
          </Sliding>
        }
        actions={
          <>
            <Link className="btn small ghost" to="/aide">
              <Icon name="help" size={16} />
              <span className="hide-mobile">Aide</span>
            </Link>
            {role === 'admin' ? (
              <Link className="btn small" to="/admin">
                <Icon name="settings" size={16} />
                Admin
              </Link>
            ) : role === 'manager' ? (
              <>
                <Link className="btn small" to="/admin">
                  <Icon name="users" size={16} />
                  Mon équipe
                </Link>
                <button type="button" className="btn small ghost" onClick={() => void leave()} title="Fermer la session de la carte">
                  <Icon name="logout" size={16} />
                  <span className="hide-mobile">Déconnexion</span>
                </button>
              </>
            ) : (
              <button type="button" className="btn small" onClick={onLock} title="Oublier le code sur cet appareil">
                <Icon name="logout" size={16} />
                Quitter
              </button>
            )}
          </>
        }
      />

      <div className="toolbar">
        <div className="group">
          <span className="label">Vue</span>
          <Sliding className="seg">
            {VIEWS.map((v) => (
              <button
                key={v.key}
                type="button"
                aria-pressed={view === v.key}
                onClick={() => {
                  setParam('vue', v.key, 'france')
                  setHover(null)
                }}
              >
                {v.label}
              </button>
            ))}
          </Sliding>
        </div>
        <div className="group">
          <span className="label">Couleur</span>
          <Sliding className="seg">
            {colorModes.map((c) => (
              <button key={c.key} type="button" aria-pressed={colorMode === c.key} onClick={() => setColorMode(c.key)}>
                {c.label}
              </button>
            ))}
          </Sliding>
        </div>
        {data.chiffres && (
          <div className="group">
            <span className="label">CA</span>
            <Select
              className="auto year-select"
              ariaLabel="Année des CA et objectifs"
              value={String(year)}
              options={years.map((y) => ({ value: String(y), label: String(y) }))}
              onChange={(v) => setParam('annee', v, String(defaultYear(data.objectifs)))}
              searchable={false}
            />
          </div>
        )}
        <div className="group">
          <button type="button" className="btn small" aria-expanded={showFilters} onClick={() => setShowFilters((s) => !s)}>
            <Icon name="filter" size={16} />
            Filtres
            {filterCount > 0 && <span className="count-dot">{filterCount}</span>}
          </button>
          <ExportMenu disabled={!geo} levels={colorMode === 'couverture' || colorMode === 'performance'} onExport={exportPng} />
          <Switch
            checked={showLabels}
            onChange={(on) => setParam('codes', on ? '1' : '0', '1')}
            label={
              <>
                <span className="hide-mobile">Code postal</span>
                <span className="show-mobile">CP</span>
              </>
            }
          />
        </div>
        <div className="updated hide-mobile">
          {updated && <span>Données du {updated}</span>}
          <button
            type="button"
            className="btn small ghost icon"
            onClick={reload}
            disabled={reloading}
            title="Recharger les données"
            aria-label="Recharger les données"
          >
            <Icon name="refresh" size={16} className={reloading ? 'spin' : undefined} />
          </button>
        </div>
      </div>

      <div className="map-layout">
        <section className="map-area" onPointerLeave={() => setHover(null)}>
          {geo ? (
            <MapView
              view={view}
              geo={geo}
              model={model}
              highlighted={highlighted}
              selected={selected}
              showLabels={showLabels}
              onHover={(code, pos) => setHover(code && pos ? { code, ...pos } : null)}
              onSelect={(code) => {
                setSelected(code)
                setSheetOpen(true)
                setShowFilters(false)
              }}
              sharedMode={sharedMode}
              onBackground={() => {
                setSelected(null)
                setHighlighted(new Set())
                setShowFilters(false)
                setSheetOpen(false)
              }}
              onSvg={(el) => {
                svgRef.current = el
              }}
            />
          ) : (
            <div className="map-empty">{geoError ?? 'Chargement de la carte…'}</div>
          )}

          {hover && (
            <ZoneTooltip
              code={hover.code}
              x={hover.x}
              y={hover.y}
              model={model}
              containerWidth={hover.w}
              containerHeight={hover.h}
            />
          )}

          {showFilters && (
            <FiltersPanel
              filters={filters}
              onChange={setFilters}
              model={model}
              commerciaux={data.commerciaux.filter((c) => tab === 'ALL' || c.structures.includes(tab))}
              onClose={() => setShowFilters(false)}
            />
          )}

          {!showFilters && <div className="map-hint hide-mobile">Molette ou boutons pour zoomer · clic sur une zone pour le détail</div>}
        </section>

        {/* Sur mobile : panneau du bas, replié en simple barre tant qu'on ne l'ouvre pas */}
        <aside className={'sidebar sheet' + (sheetOpen ? ' open' : '')}>
          <div
            className="sidebar-head"
            onClick={() => setSheetOpen((o) => !o)}
            role="button"
            tabIndex={-1}
            aria-expanded={sheetOpen}
          >
            <span className="sheet-handle" aria-hidden="true" />
            {selected ? (
              <>
                <h2 className="grow">Détail de la zone</h2>
                <button
                  type="button"
                  className="btn small ghost icon"
                  onClick={(e) => {
                    e.stopPropagation()
                    setSelected(null)
                    setSheetOpen(false)
                  }}
                  aria-label="Fermer le détail"
                  title="Fermer"
                >
                  <Icon name="x" size={18} />
                </button>
              </>
            ) : (
              <>
                <h2 className="grow">
                  {colorMode === 'couverture' ? 'Couverture' : colorMode === 'performance' ? `Performance ${year}` : 'Légende'}
                </h2>
                {colorMode !== 'couverture' && colorMode !== 'performance' && (
                  <span className="muted small">
                    {colorMode === 'commercial'
                      ? plural(people, 'commercial', 'commerciaux')
                      : plural(people, 'manager')}
                  </span>
                )}
                <span className="sheet-toggle" aria-hidden="true">
                  <Icon name="chevronDown" size={18} />
                </span>
              </>
            )}
          </div>
          <div className="sidebar-body">
            {selected ? (
              <ZonePanel
                code={selected}
                model={model}
                single={tab !== 'ALL'}
                view={view}
                highlighted={highlighted}
                onToggleHighlight={toggleHighlight}
                onChangeView={(v) => setParam('vue', v, 'france')}
              >
                {data.manager && (
                  <PlaceCommercial key={selected} code={selected} data={data} structures={tab === 'ALL' ? structureCodes(data.structures) : [tab]} onSaved={onReload} />
                )}
              </ZonePanel>
            ) : (
              <Legend
                items={model.legend}
                ranking={model.ranking}
                year={year}
                colorMode={colorMode}
                what={colorMode === 'manager1' || colorMode === 'manager2' ? managerLabel(colorMode, managers).toLowerCase() : 'commercial'}
                highlighted={highlighted}
                onToggle={toggleHighlight}
                onClear={() => setHighlighted(new Set())}
                sharedMode={sharedMode}
                onSharedMode={(m) => setParam('partage', m, defaultShared)}
                recruit={{
                  shown: !filters.hideARecruter,
                  onChange: (shown) => setFilters((f) => ({ ...f, hideARecruter: !shown })),
                  note: !filters.hideARecruter && !model.showsRecruit ? "Cachés tant qu'un manager, un commercial, une couverture ou un statut est filtré." : null,
                }}
              />
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}
