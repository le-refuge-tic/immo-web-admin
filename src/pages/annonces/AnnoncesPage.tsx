import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { SearchIcon, PinIcon, ChevronLeftIcon, ChevronRightIcon } from '../../components/Icons';
import { getAdminBien } from '../../api/getAdminBien';
import { libellePrix, suffixeUnite } from '../../utils/prix';

const STATUT_FILTER = [
  { key: '',            label: 'Tous' },
  { key: 'en_attente',  label: 'En attente' },
  { key: 'approuve',    label: 'Approuvés' },
  { key: 'rejete',      label: 'Rejetés' },
  { key: 'conditionnel',label: 'Conditionnels' },
];

const TYPE_BADGE: Record<string, string> = {
  // sous-types (prioritaires)
  chambre_salon:       'CHAMBRE-SALON',
  entree_coucher:      'ENTRÉE-COUCHER',
  appartement:         'APPARTEMENT',
  villa:               'VILLA',
  maison_individuelle: 'MAISON',
  villa_maison:        'VILLA / MAISON',
  boutique:            'BOUTIQUE / LOCAL',
  bureau:              'BUREAU',
  duplex:              'DUPLEX',
  terrain:             'TERRAIN',
  // types DB (fallback)
  maison:              'MAISON',
  appart_vide:         'APPARTEMENT',
  appart_meuble:       'APPART. MEUBLÉ',
  guesthouse:          'GUESTHOUSE',
  salle_fete:          'SALLE DE FÊTES',
};

const TYPE_NAME: Record<string, string> = {
  chambre_salon:       'Chambre-Salon',
  entree_coucher:      'Entrée-Coucher',
  appartement:         'Appartement',
  villa:               'Villa',
  maison_individuelle: 'Maison',
  villa_maison:        'Villa / Maison',
  boutique:            'Boutique / Local',
  bureau:              'Bureau',
  duplex:              'Duplex',
  terrain:             'Terrain',
  maison:              'Maison',
  appart_vide:         'Appartement',
  appart_meuble:       'Appartement meublé',
  guesthouse:          'Guesthouse',
  salle_fete:          'Salle de fêtes',
};

function getBienBadge(b: any): string {
  const sous = b.amenites?.sous_type;
  return TYPE_BADGE[sous] ?? TYPE_BADGE[b.type] ?? b.type.toUpperCase();
}

function getBienName(b: any): string {
  const sous = b.amenites?.sous_type;
  return TYPE_NAME[sous] ?? TYPE_NAME[b.type] ?? b.type;
}

const MOD_BADGE: any = {
  en_attente:   { label: 'EN ATTENTE',   bg: '#D97706', color: '#fff', shadow: 'rgba(217,119,6,0.35)'   },
  approuve:     { label: 'APPROUVÉ',     bg: '#16A34A', color: '#fff', shadow: 'rgba(22,163,74,0.35)'   },
  rejete:       { label: 'REJETÉ',       bg: '#DC2626', color: '#fff', shadow: 'rgba(220,38,38,0.35)'   },
  conditionnel: { label: 'CONDITIONNEL', bg: '#D97706', color: '#fff', shadow: 'rgba(217,119,6,0.35)'   },
};

const LIMIT = 12;
const DELAI_RECHERCHE_MS = 300;

/** Types de la base : le filtre est appliqué par le serveur, sur toutes les pages. */
const TYPE_FILTER = [
  { key: '',              label: 'Tous' },
  { key: 'appart_vide',   label: 'Appartement / chambre' },
  { key: 'appart_meuble', label: 'Meublé' },
  { key: 'maison',        label: 'Maison' },
  { key: 'terrain',       label: 'Terrain' },
  { key: 'guesthouse',    label: 'Guesthouse' },
  { key: 'salle_fete',    label: 'Salle de fêtes' },
];

// Bien en attente dont les photos ne sont pas toutes arrivées : il n'entre pas en modération.
const BADGE_PHOTOS_EN_COURS = { label: 'PHOTOS EN COURS', bg: '#475569', color: '#fff', shadow: 'rgba(71,85,105,0.35)' };

export default function AnnoncesPage() {
  const navigate                         = useNavigate();
  const [biens, setBiens]                = useState([] as any[]);
  const [total, setTotal]                = useState(0);
  const [page, setPage]                  = useState(1);
  const [search, setSearch]              = useState('');
  const [loading, setLoading]            = useState(false);
  const [filterStatut, setFilterStatut]  = useState('');
  const [filterType, setFilterType]      = useState('');
  const [recherche, setRecherche]        = useState('');

  // La recherche part au serveur après une courte pause de frappe.
  useEffect(() => {
    const t = setTimeout(() => { setRecherche(search.trim()); setPage(1); }, DELAI_RECHERCHE_MS);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAdminBien.list({
        page,
        limit: LIMIT,
        statut_moderation: filterStatut || undefined,
        type: filterType || undefined,
        search: recherche || undefined,
      });
      setBiens(res.data);
      setTotal(res.total);
    } finally {
      setLoading(false);
    }
  }, [page, filterStatut, filterType, recherche]);

  useEffect(() => { load(); }, [load]);

  const totalPages = Math.ceil(total / LIMIT);

  function handleStatutChange(s: string) {
    setFilterStatut(s);
    setPage(1);
  }

  function handleTypeChange(t: string) {
    setFilterType(t);
    setPage(1);
  }

  const displayed = biens;

  return (
    <>
      <div className="immo-topbar">
        <div className="immo-topbar-title">
          <h1>Catalogue Immobilier</h1>
          <p>{total} bien{total > 1 ? 's' : ''} au total</p>
        </div>
        <div className="immo-spacer" />
        <div className="immo-search-wrap">
          <SearchIcon />
          <input
            placeholder="Ville, quartier, auteur ou n° d'annonce"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="immo-page">
        {/* ── Filtre statut (API-level) ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--c-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginRight: 2 }}>Statut</span>
            {STATUT_FILTER.map(opt => {
              const active = filterStatut === opt.key;
              return (
                <button key={opt.key} onClick={() => handleStatutChange(opt.key)} style={{
                  padding: '5px 13px', borderRadius: 20, fontSize: 12, fontWeight: active ? 700 : 500,
                  border: `1.5px solid ${active ? 'var(--c-blue)' : 'var(--c-border)'}`,
                  background: active ? 'var(--c-blue-solid)' : 'transparent',
                  color: active ? '#fff' : 'var(--c-muted)',
                  cursor: 'pointer', transition: 'all 0.15s',
                }}>
                  {opt.label}
                </button>
              );
            })}
          </div>
          {/* ── Filtre type (côté serveur, sur toutes les pages) ── */}
          {(
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--c-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginRight: 2 }}>Type</span>
              {TYPE_FILTER.map(opt => {
                const active = filterType === opt.key;
                return (
                  <button key={opt.key} onClick={() => handleTypeChange(opt.key)} style={{
                    padding: '5px 13px', borderRadius: 20, fontSize: 12, fontWeight: active ? 700 : 500,
                    border: `1.5px solid ${active ? 'var(--c-blue)' : 'var(--c-border)'}`,
                    background: active ? 'var(--c-blue-solid)' : 'transparent',
                    color: active ? '#fff' : 'var(--c-muted)',
                    cursor: 'pointer', transition: 'all 0.15s',
                  }}>
                    {opt.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {loading ? (
          <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--c-muted)' }}>
            Chargement…
          </div>
        ) : displayed.length === 0 ? (
          <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--c-muted)' }}>
            Aucun bien trouvé.
          </div>
        ) : (
          <div className="annonce-grid">
            {displayed.map((b: any) => {
              const cover = b.photos?.find((p: any) => p.is_cover) ?? b.photos?.[0];
              const mod   = b.statut_moderation ?? 'en_attente';
              const badge = mod === 'en_attente' && b.statut_medias === 'en_cours'
                ? BADGE_PHOTOS_EN_COURS
                : MOD_BADGE[mod] ?? MOD_BADGE.en_attente;

              return (
                <div
                  className="annonce-card annonce-card--clickable"
                  key={b.id}
                  onClick={() => navigate(`/annonces/${b.id}`)}
                >
                  <div className="annonce-img">
                    {cover ? (
                      <img src={cover.url} alt={b.type} />
                    ) : (
                      <div style={{
                        width: '100%', height: '100%', background: 'var(--c-surface-2)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        color: 'var(--c-muted)', fontSize: 13,
                      }}>
                        Pas de photo
                      </div>
                    )}
                    <div className="annonce-img-badges">
                      <span className="badge-type">{getBienBadge(b)}</span>
                    </div>
                    <span style={{
                      position: 'absolute', bottom: 8, right: 8,
                      display: 'inline-flex', alignItems: 'center',
                      padding: '3px 9px', borderRadius: 3,
                      background: badge.bg,
                      boxShadow: `0 2px 8px ${badge.shadow}`,
                      transform: 'skewX(-10deg)',
                    }}>
                      <span style={{
                        display: 'inline-block', transform: 'skewX(10deg)',
                        fontSize: 9, fontWeight: 800, letterSpacing: '0.6px',
                        color: badge.color, lineHeight: 1.4,
                      }}>{badge.label}</span>
                    </span>
                  </div>

                  <div className="annonce-body">
                    <div className="annonce-title-row">
                      <div className="annonce-name">
                        {getBienName(b)}
                        {b.localisation?.quartier ? ` – ${b.localisation.quartier.toUpperCase()}` : ''}
                      </div>
                      <div className="annonce-price-block">
                        <div className="annonce-price">
                          {Number(b.prix).toLocaleString('fr-FR')}
                          <span style={{ fontSize: 13, fontWeight: 600 }}> F{suffixeUnite(b)}</span>
                        </div>
                        <div className="annonce-price-type">
                          {libellePrix(b).toUpperCase()}
                        </div>
                      </div>
                    </div>

                    {b.localisation && (
                      <div className="annonce-location">
                        <PinIcon />
                        {b.localisation.ville}{b.localisation.quartier ? `, ${b.localisation.quartier}` : ''}{b.localisation.arrondissement ? `, ${b.localisation.arrondissement}` : ''}
                      </div>
                    )}

                    <div className="annonce-meta">
                      <div className="annonce-meta-item">
                        <span className="annonce-meta-label">Auteur</span>
                        <span className="annonce-meta-value">
                          {b.user ? `${b.user.prenom} ${b.user.nom}` : `#${b.user_id}`}
                        </span>
                      </div>
                      <div className="annonce-meta-item">
                        <span className="annonce-meta-label">Photos</span>
                        <span className="annonce-meta-value">{b.photos?.length ?? 0}</span>
                      </div>
                      <div className="annonce-meta-item">
                        <span className="annonce-meta-label">Vues</span>
                        <span className="annonce-meta-value">{b.nb_consultations ?? 0}</span>
                      </div>
                    </div>

                    <div className="annonce-card-arrow">
                      Voir le détail →
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="annonce-pagination-row">
          <span>
            {total === 0 ? '0 résultat' : `Affichage de ${(page - 1) * LIMIT + 1}–${Math.min(page * LIMIT, total)} sur ${total}`}
          </span>
          <div className="immo-pagination">
            <button className="page-btn" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              <ChevronLeftIcon />
            </button>
            {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                className={`page-btn ${page === p ? 'active' : ''}`}
                onClick={() => setPage(p)}
              >
                {p}
              </button>
            ))}
            <button className="page-btn" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              <ChevronRightIcon />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
