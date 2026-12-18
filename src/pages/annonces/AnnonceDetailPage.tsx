import { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { getAdminBien } from '../../api/getAdminBien';
import CarteConclusion from './CarteConclusion';
import { patchAdminBien } from '../../api/patchAdminBien';
import { getGeocoding } from '../../api/getGeocoding';
import { deleteAdminBien } from '../../api/deleteAdminBien';
import { ChevronLeftIcon, PinIcon, TrashIcon, EditIcon } from '../../components/Icons';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { libellePrix, suffixeUnite, lignesTarifsMeuble } from '../../utils/prix';
import { libelleReductionCash, prixCashDuBien } from '../../utils/prixCash';
import { apiMessage } from '../../utils/apiMessage';
import { useConfirm } from '../../shared/dialogues/useConfirm';
import { photosDuBien } from '../../shared/biens/approbation';
import { blocageApprobation } from '../moderation/moderationChecks';
import DialogueDecision, { type DecisionTexte } from './DialogueDecision';
import { EmailInput, ErreurChamp, PhoneInput } from '../../shared/saisie/champs';
import { idErreur, useValidation } from '../../shared/saisie/validation';
import { schemaProprietaire } from '../../validation/schemas';
import { libelleCour, libelleCuisine, libelleEau, libelleEcheance, libelleElectricite } from '../../utils/amenitesLabels';

// ── Labels lisibles pour les champs amenites ────────────────────────────────
const STANDING_LABELS: Record<string, string> = {
  sanitaire: 'Sanitaire',
  semi_sanitaire: 'Semi sanitaire',
  sanitaire_semi_staffe: 'Sanitaire semi-staffé',
  sanitaire_staffe: 'Sanitaire staffé',
  haut_standing_vip: 'Haut Standing / VIP',
}

const AMENITE_FIELD_GROUPS = [
  {
    title: 'Caractéristiques',
    fields: [
      { key: 'parking',          label: 'Parking',            fmt: (v: any, a: any) => v ? (a.parking_capacite ? `Oui — ×${a.parking_capacite}` : 'Oui') : 'Non' },
      { key: 'type_cour',        label: 'Cour',               fmt: (_v: unknown, a: Record<string, unknown>) => libelleCour(a) },
      { key: 'boyerie',          label: 'Boyerie',            fmt: (v: any) => v ? 'Oui' : 'Non' },
      { key: 'standing',         label: 'Standing',           fmt: (v: any, a: any) => STANDING_LABELS[v] ?? (v === 'autre' ? (a.standing_autre || 'Autre') : null) },
      { key: 'chambre_couloir',  label: 'Maison à couloir',   fmt: (v: any) => v == null ? null : (v ? 'Oui' : 'Non') },
      { key: 'acces_vehicule',   label: 'Accès véhicule',     fmt: (v: any, a: any) => v == null ? null : (v ? (a.nb_vehicules ? `Oui — ${a.nb_vehicules} véh.` : 'Oui') : 'Non') },
    ],
  },
  {
    title: 'Équipements',
    fields: [
      { key: 'electricite', label: 'Électricité', fmt: (_v: unknown, a: Record<string, unknown>) => libelleElectricite(a) },
      { key: 'eau',         label: 'Eau',         fmt: (_v: unknown, a: Record<string, unknown>) => libelleEau(a) },
      { key: 'cuisine',     label: 'Cuisine',     fmt: (_v: unknown, a: Record<string, unknown>) => libelleCuisine(a) },
    ],
  },
  {
    title: 'Conditions financières',
    fields: [
      { key: 'avance_mois',          label: 'Avance',             fmt: (v: any) => v > 0 ? `${v} mois` : null },
      { key: 'loyer_pre_paye_mois',  label: 'Loyer prépayé',      fmt: (v: any) => v > 0 ? `${v} mois` : null },
      { key: 'caution_eau',          label: 'Caution eau',         fmt: (v: any) => v > 0 ? `${Number(v).toLocaleString('fr-FR')} FCFA` : null },
      { key: 'caution_elec',         label: 'Caution élec.',       fmt: (v: any) => v > 0 ? `${Number(v).toLocaleString('fr-FR')} FCFA` : null },
      { key: 'commission_agence',    label: 'Commission agence',   fmt: (_v: any, _a: any, bien?: any) => {
        const role = bien?.user?.role_principal ?? bien?.user?.role;
        if (role === 'proprietaire' || role === 'locataire' || role === 'prospect') return '500 FCFA (fixe Refuge)';
        const v = _v;
        return v > 0 ? `${Number(v).toLocaleString('fr-FR')} FCFA` : '—';
      }},
      { key: 'echeance_mois',        label: 'Échéance du loyer',   fmt: (_v: unknown, a: Record<string, unknown>) => libelleEcheance(a) },
    ],
  },
];

const TYPE_LABELS: any = {
  maison:        'Maison',
  appart_vide:   'Appartement vide',
  appart_meuble: 'Appartement meublé',
  guesthouse:    'Guesthouse',
  salle_fete:    'Salle de fêtes',
  terrain:       'Terrain',
};

const MOD_BADGE: any = {
  en_attente:   { label: 'EN ATTENTE',   bg: '#D97706', color: '#fff', shadow: 'rgba(217,119,6,0.30)'   },
  approuve:     { label: 'APPROUVÉ',     bg: '#16A34A', color: '#fff', shadow: 'rgba(22,163,74,0.30)'   },
  rejete:       { label: 'REJETÉ',       bg: '#DC2626', color: '#fff', shadow: 'rgba(220,38,38,0.30)'   },
  conditionnel: { label: 'CONDITIONNEL', bg: '#D97706', color: '#fff', shadow: 'rgba(217,119,6,0.30)'   },
};

const STATUT_BIEN: any = {
  actif:   'Actif',
  vendu:   'Vendu',
  loue:    'Loué',
  archive: 'Archivé',
};

const ROLE_LABELS: Record<string, string> = {
  prospect:     'Prospect',
  locataire:    'Locataire',
  proprietaire: 'Propriétaire',
  demarcheur:   'Démarcheur',
  commercial:   'Commercial',
  admin:        'Administrateur',
  super_admin:  'Super admin',
};

/** Rôle lisible, quelle que soit la casse renvoyée par l'API (« SUPER_ADMIN »). */
const libelleRole = (role?: string | null) => (role ? ROLE_LABELS[role.toLowerCase()] ?? role : '');

function formatPrice(v: any) {
  return Number(v).toLocaleString('fr-FR');
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function AnnonceDetailPage() {
  const { id }       = useParams();
  const navigate     = useNavigate();
  const location     = useLocation();
  const { user }     = useAuth();
  const showToast    = useToast();
  const from         = (location.state as any)?.from;
  const backTo       = from === 'mes-annonces' ? '/mes-annonces' : from === 'moderation' ? '/moderation' : '/annonces';
  const backLabel    = from === 'moderation' ? 'Retour à la modération' : from === 'supervision' ? 'Retour au suivi des échanges' : 'Retour aux annonces';
  // Depuis le suivi des échanges : revenir à l'entrée précédente garde la personne et l'onglet ouverts.
  const retour       = () => (from === 'supervision' ? navigate(-1) : navigate(backTo));
  const userRole     = user?.role_principal ?? user?.role;
  const isCommercial = userRole === 'commercial';
  const isSuperAdmin = userRole === 'super_admin';
  const canModerate  = userRole === 'admin' || userRole === 'super_admin';

  const [bien, setBien]         = useState(null as any);
  const [adresseGps, setAdresseGps] = useState('');
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');
  const [saving, setSaving]     = useState(false);
  const [photoIdx, setPhotoIdx] = useState(0);
  // Lot 7 : rejet, conditions et retrait passent par un dialogue avec texte obligatoire.
  const [action, setAction]     = useState<DecisionTexte | null>(null);
  const [erreurDecision, setErreurDecision] = useState('');
  const { confirmer } = useConfirm();
  const [fraisVisite, setFraisVisite] = useState('500');
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Édition proprietaire_info (super admin uniquement)
  const [editProprietaire, setEditProprietaire] = useState(false);
  const [propPrenom, setPropPrenom]   = useState('');
  const [propNom, setPropNom]         = useState('');
  const [propTel, setPropTel]         = useState('');
  const [propEmail, setPropEmail]     = useState('');
  const vProprio = useValidation('proprio-detail', schemaProprietaire, { prenom: propPrenom, nom: propNom, telephone: propTel, email: propEmail });

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError('');
    getAdminBien.byId(Number(id))
      .then(data => {
        setBien(data);
        setFraisVisite(Number(data.frais_visite) === 1000 ? '1000' : '500');
        const pi = data.amenites?.proprietaire_info;
        if (pi) {
          setPropPrenom(pi.prenom ?? '');
          setPropNom(pi.nom ?? '');
          setPropTel(pi.telephone ?? '');
          setPropEmail(pi.email ?? '');
        }
      })
      .catch(() => setError('Impossible de charger ce bien. Vérifie que le backend est bien déployé.'))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    const lat = bien?.localisation?.latitude;
    const lng = bien?.localisation?.longitude;
    // Position déduite du quartier (plan 1.4) : son « adresse » ne dirait rien du bien.
    if (lat == null || lng == null || bien?.localisation?.position_approximative) { setAdresseGps(''); return; }
    getGeocoding.reverse(Number(lat), Number(lng))
      .then(res => setAdresseGps(res.adresse))
      .catch(() => setAdresseGps(''));
  }, [bien?.localisation?.latitude, bien?.localisation?.longitude, bien?.localisation?.position_approximative]);

  // Lot 7 : même comptage que la file de modération et l'API (bien + pièces, sans doublon).
  const allPhotos: any[] = bien ? photosDuBien(bien) : [];

  const MODERATION_LABELS: Record<string, string> = {
    approuve:     'Bien approuvé et publié.',
    rejete:       'Bien rejeté.',
    conditionnel: 'Bien passé en conditionnel.',
    en_attente:   'Publication retirée : l’auteur est prévenu.',
  };

  async function handleModerate(statut: string, extra?: any) {
    setSaving(true);
    setErreurDecision('');
    try {
      await patchAdminBien.moderate(bien.id, { statut_moderation: statut, ...extra });
      const updated = await getAdminBien.byId(bien.id);
      setBien(updated);
      setFraisVisite(Number(updated.frais_visite) === 1000 ? '1000' : '500');
      setAction(null);
      showToast(MODERATION_LABELS[statut] ?? 'Statut mis à jour.', statut === 'rejete' ? 'error' : statut === 'conditionnel' ? 'info' : 'success');
    } catch (err) {
      // Lot 7 : le vrai motif de l'API (photos manquantes, détails…), plus « Une erreur est survenue ».
      const message = apiMessage(err) ?? 'La décision n’a pas pu être enregistrée. Vérifiez votre connexion et réessayez.';
      setErreurDecision(message);
      showToast(message, 'error');
    } finally {
      setSaving(false);
    }
  }

  function confirmerDecision(texte: string) {
    if (action === 'rejeter') void handleModerate('rejete', { motif_refus: texte });
    else if (action === 'conditionnel') void handleModerate('conditionnel', { conditions_speciales: texte });
    else if (action === 'revoquer') void handleModerate('en_attente', { motif_refus: texte });
  }

  const handleSaveProprietaire = () => vProprio.soumettre(async (d) => {
    setSaving(true);
    try {
      const updated = await patchAdminBien.update(bien.id, {
        amenites: {
          ...bien.amenites,
          proprietaire_info: { prenom: d.prenom, nom: d.nom, telephone: d.telephone, email: d.email },
        },
      });
      setBien((prev: any) => ({ ...prev, ...updated }));
      setEditProprietaire(false);
      showToast('Informations propriétaire enregistrées.');
    } catch {
      showToast('Impossible d\'enregistrer les modifications.', 'error');
    } finally {
      setSaving(false);
    }
  });

  async function handleApprove() {
    const ok = await confirmer({
      titre: `Approuver et publier le bien n° ${bien.id} ?`,
      message: `L’annonce sera visible de tous, avec des frais de visite de ${Number(fraisVisite).toLocaleString('fr-FR')} FCFA. L’auteur est prévenu.`,
      confirmer: 'Approuver et publier',
    });
    if (!ok) return;
    setSaving(true);
    try {
      // Un seul appel : si l'API refuse l'approbation, les frais de visite ne changent pas non plus.
      await patchAdminBien.moderate(bien.id, { statut_moderation: 'approuve', frais_visite: Number(fraisVisite) });
      const updated = await getAdminBien.byId(bien.id);
      setBien(updated);
      setFraisVisite(Number(updated.frais_visite) === 1000 ? '1000' : '500');
      setAction(null);
      showToast('Bien approuvé et publié.');
    } catch (err) {
      showToast(apiMessage(err) ?? 'L’approbation a échoué. Vérifiez votre connexion et réessayez.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    setSaving(true);
    try {
      await deleteAdminBien.byId(bien.id);
      showToast('Bien supprimé définitivement.', 'info');
      navigate(backTo);
    } catch {
      showToast('Impossible de supprimer ce bien.', 'error');
    } finally {
      setSaving(false);
      setConfirmDelete(false);
    }
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', color: 'var(--c-muted)' }}>
        Chargement…
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '60vh', gap: '1rem' }}>
        <div style={{ color: 'var(--c-red)', fontWeight: 600 }}>{error}</div>
        <button className="detail-back-btn" onClick={retour}>
          <ChevronLeftIcon size={16} /> {backLabel}
        </button>
      </div>
    );
  }

  if (!bien) return null;

  const mod   = bien.statut_moderation ?? 'en_attente';
  const blocage = blocageApprobation(bien);
  const badge = MOD_BADGE[mod] ?? MOD_BADGE.en_attente;

  return (
    <>
      {/* ── Topbar ── */}
      <div className="immo-topbar">
        <button className="detail-back-btn" onClick={retour}>
          <ChevronLeftIcon size={16} />
          {backLabel}
        </button>
        <div className="immo-spacer" />
        <span style={{
          display: 'inline-flex', alignItems: 'center',
          padding: '4px 12px', borderRadius: 3,
          background: badge.bg,
          boxShadow: `0 2px 8px ${badge.shadow}`,
          transform: 'skewX(-10deg)',
        }}>
          <span style={{
            display: 'inline-block', transform: 'skewX(10deg)',
            fontSize: 10, fontWeight: 800, letterSpacing: '0.6px',
            color: badge.color, lineHeight: 1.4,
          }}>{badge.label}</span>
        </span>
        {!isCommercial && (
          <button className="detail-edit-btn" onClick={() => navigate(`/annonces/${id}/modifier`)}>
            <EditIcon size={14} />
            Modifier
          </button>
        )}
      </div>

      <div className="immo-page detail-page-layout">

        {/* ════════════ Colonne gauche ════════════ */}
        <div className="detail-left">

          {/* Galerie photos */}
          {allPhotos.length > 0 ? (
            <div className="detail-gallery">
              <div className="detail-gallery-main">
                <img src={allPhotos[photoIdx]?.url} alt="Photo du bien" />
                {allPhotos.length > 1 && (
                  <>
                    <button
                      className="detail-gallery-nav prev"
                      onClick={() => setPhotoIdx(i => (i - 1 + allPhotos.length) % allPhotos.length)}
                    >‹</button>
                    <button
                      className="detail-gallery-nav next"
                      onClick={() => setPhotoIdx(i => (i + 1) % allPhotos.length)}
                    >›</button>
                    <span className="detail-gallery-counter">{photoIdx + 1} / {allPhotos.length}</span>
                  </>
                )}
              </div>
              {allPhotos.length > 1 && (
                <div className="detail-gallery-thumbs">
                  {allPhotos.map((ph: any, i: number) => (
                    <img
                      key={ph.id ?? i}
                      src={ph.url}
                      className={`detail-gallery-thumb${photoIdx === i ? ' active' : ''}`}
                      onClick={() => setPhotoIdx(i)}
                      alt=""
                    />
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="detail-no-photo">Aucune photo disponible</div>
          )}

          {/* Vidéo : WebM en priorité, MP4 en secours (navigateurs sans VP9) */}
          {bien.video_url && (
            <div className="detail-section">
              <div className="detail-section-title">Vidéo</div>
              <video key={bien.video_url} className="detail-video" controls preload="metadata">
                {bien.video_webm_url && <source src={bien.video_webm_url} type={'video/webm; codecs="vp9, opus"'} />}
                <source src={bien.video_url} type="video/mp4" />
              </video>
            </div>
          )}

          {/* Description */}
          {bien.description && (
            <div className="detail-section">
              <div className="detail-section-title">Description</div>
              <p className="detail-description">{bien.description}</p>
            </div>
          )}

          {/* Aménités & équipements — affichage structuré par groupes */}
          {bien.amenites && (
            <div className="detail-section">
              <div className="detail-section-title">Aménités &amp; équipements</div>

              {/* Composition (pièces groupées) */}
              {bien.pieces?.length > 0 && (() => {
                const counts: Record<string, number> = {};
                for (const p of bien.pieces) counts[p.nom] = (counts[p.nom] ?? 0) + 1;
                return (
                  <div className="detail-amenites-group">
                    <div className="detail-amenites-group-title">Composition</div>
                    <div className="detail-amenites-rows">
                      {Object.entries(counts).map(([nom, n]) => (
                        <div className="detail-amenite-row" key={nom}>
                          <span className="detail-amenite-key">{nom}</span>
                          <span className="detail-amenite-val">{n as number}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Groupes structurés */}
              {AMENITE_FIELD_GROUPS.map(group => {
                const rows = group.fields
                  .map(f => ({ label: f.label, value: (f.fmt as any)(bien.amenites[f.key], bien.amenites, bien) }))
                  .filter(r => r.value != null);
                if (rows.length === 0) return null;
                return (
                  <div className="detail-amenites-group" key={group.title}>
                    <div className="detail-amenites-group-title">{group.title}</div>
                    <div className="detail-amenites-rows">
                      {rows.map(r => (
                        <div className="detail-amenite-row" key={r.label}>
                          <span className="detail-amenite-key">{r.label}</span>
                          <span className="detail-amenite-val">{r.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}

              {/* Voisinage */}
              {bien.amenites.voisinage?.length > 0 && (
                <div className="detail-amenites-group">
                  <div className="detail-amenites-group-title">Voisinage</div>
                  <div className="detail-amenites-tags">
                    {bien.amenites.voisinage.map((tag: string) => (
                      <span className="detail-amenite-tag" key={tag}>{tag}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ════════════ Colonne droite (sticky) ════════════ */}
        <div className="detail-right">

          {/* En-tête bien */}
          <div className="detail-card">
            <div className="detail-bien-type">{TYPE_LABELS[bien.type] ?? bien.type}</div>
            <div className="detail-bien-price">
              {formatPrice(bien.prix)} <span>FCFA{suffixeUnite(bien)}</span>
            </div>
            <div className="detail-bien-price-type">
              {prixCashDuBien(bien) != null ? 'Prix normal (paiement échelonné)' : libellePrix(bien)}
            </div>
            {prixCashDuBien(bien) != null && (
              <div style={{ marginTop: 10 }}>
                <div className="detail-bien-price-type">Prix cash (paiement comptant)</div>
                <div className="detail-bien-price">{formatPrice(prixCashDuBien(bien)!)} <span>FCFA</span></div>
                <div className="detail-bien-price-type">{libelleReductionCash(Number(bien.prix), prixCashDuBien(bien))}</div>
              </div>
            )}
            {lignesTarifsMeuble(bien.amenites).length > 0 && (
              <div className="detail-info-rows" style={{ marginTop: 10 }}>
                {lignesTarifsMeuble(bien.amenites).map(t => (
                  <div key={t.label} className="detail-info-row">
                    <span>{t.label}</span>
                    <strong>{formatPrice(t.montant)} FCFA{t.unite}</strong>
                  </div>
                ))}
              </div>
            )}
            {bien.localisation && (
              <div className="detail-bien-location">
                <PinIcon size={13} />
                {bien.localisation.ville}
                {bien.localisation.quartier ? `, ${bien.localisation.quartier}` : ''}
                {bien.localisation.arrondissement ? `, ${bien.localisation.arrondissement}` : ''}
              </div>
            )}
          </div>

          {/* Infos générales */}
          <div className="detail-card">
            <div className="detail-section-title">Informations</div>
            <div className="detail-info-rows">
              <div className="detail-info-row">
                <span>Statut bien</span>
                <strong>{STATUT_BIEN[bien.statut] ?? bien.statut}</strong>
              </div>
              <div className="detail-info-row">
                <span>Frais de visite</span>
                {/* Décision D7 : l'admin choisit 500 ou 1 000 FCFA avant d'approuver. */}
                {canModerate && bien.statut_moderation !== 'approuve' ? (
                  <select
                    aria-label="Tarif des frais de visite"
                    value={fraisVisite}
                    onChange={e => setFraisVisite(e.target.value)}
                    disabled={saving}
                  >
                    <option value="500">500 FCFA — promotionnel</option>
                    <option value="1000">1 000 FCFA — normal</option>
                  </select>
                ) : (
                  <strong>{Number(fraisVisite).toLocaleString('fr-FR')} FCFA</strong>
                )}
              </div>
              {bien.details_maison && (
                <>
                  <div className="detail-info-row">
                    <span>Superficie</span>
                    <strong>{formatPrice(bien.details_maison.superficie)} m²</strong>
                  </div>
                  <div className="detail-info-row">
                    <span>Clôturée</span>
                    <strong>{bien.details_maison.cloture ? 'Oui' : 'Non'}</strong>
                  </div>
                </>
              )}
              {bien.details_appart && (
                <div className="detail-info-row">
                  <span>Entrée personnelle</span>
                  <strong>{bien.details_appart.entree_personnelle ? 'Oui' : 'Non'}</strong>
                </div>
              )}
              {bien.details_terrain && (
                <>
                  <div className="detail-info-row">
                    <span>Superficie</span>
                    <strong>{formatPrice(bien.details_terrain.superficie)} m²</strong>
                  </div>
                  <div className="detail-info-row">
                    <span>Clôturé</span>
                    <strong>{bien.details_terrain.cloture ? 'Oui' : 'Non'}</strong>
                  </div>
                </>
              )}
              <div className="detail-info-row">
                <span>Score qualité</span>
                <strong>{Number(bien.score_qualite).toFixed(1)} / 5</strong>
              </div>
              <div className="detail-info-row">
                <span>Consultations</span>
                <strong>{bien.nb_consultations}</strong>
              </div>
              <div className="detail-info-row">
                <span>Publié le</span>
                <strong>{formatDate(bien.created_at)}</strong>
              </div>
            </div>
          </div>

          {/* Localisation */}
          {bien.localisation && (
            <div className="detail-card">
              <div className="detail-section-title">Localisation</div>
              <div className="detail-info-rows">
                <div className="detail-info-row">
                  <span>Adresse</span>
                  <strong>{bien.localisation.adresse}</strong>
                </div>
                <div className="detail-info-row">
                  <span>Ville</span>
                  <strong>{bien.localisation.ville}</strong>
                </div>
                <div className="detail-info-row">
                  <span>Quartier</span>
                  {bien.localisation.quartier
                    ? <strong>{bien.localisation.quartier}</strong>
                    : <strong style={{ color: 'var(--c-muted)' }}>—</strong>}
                </div>
                <div className="detail-info-row">
                  <span>Arrondissement</span>
                  {bien.localisation.arrondissement
                    ? <strong>{bien.localisation.arrondissement}</strong>
                    : <strong style={{ color: 'var(--c-muted)' }}>—</strong>}
                </div>
                <div className="detail-info-row">
                  <span>GPS</span>
                  <strong style={{ textAlign: 'right' }}>
                    {Number(bien.localisation.latitude).toFixed(5)}, {Number(bien.localisation.longitude).toFixed(5)}
                    {bien.localisation.position_approximative && (
                      <span style={{ display: 'block', fontWeight: 500, fontSize: 12, color: 'var(--c-muted)' }}>
                        Position approximative (centre du quartier ou de la ville)
                      </span>
                    )}
                  </strong>
                </div>
                {adresseGps && (
                  <div className="detail-info-row">
                    <span>Adresse (GPS)</span>
                    <strong style={{ textAlign: 'right', maxWidth: '60%', wordBreak: 'break-word' }}>{adresseGps}</strong>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Commercial / Auteur */}
          {bien.user && (
            <div className="detail-card">
              <div className="detail-section-title">
                {(bien.user.role_principal === 'commercial' || bien.user.role === 'commercial') ? 'Commercial ayant ajouté le bien' : 'Auteur'}
              </div>
              <div className="detail-author-row">
                <div className="detail-author-avatar">
                  {bien.user.prenom?.[0]}{bien.user.nom?.[0]}
                </div>
                <div>
                  <div className="detail-author-name">{bien.user.prenom} {bien.user.nom}</div>
                  <div className="detail-author-email">{bien.user.email}</div>
                  <div className="detail-author-role">{libelleRole(bien.user.role_principal ?? bien.user.role)}</div>
                </div>
              </div>
            </div>
          )}

          {/* Propriétaire du bien (renseigné par le commercial) */}
          {bien.amenites?.proprietaire_info && (
            <div className="detail-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <div className="detail-section-title" style={{ margin: 0 }}>Propriétaire du bien</div>
                {isSuperAdmin && !editProprietaire && (
                  <button onClick={() => setEditProprietaire(true)} style={{
                    fontSize: 11, fontWeight: 600, padding: '4px 10px', borderRadius: 6,
                    border: '1.5px solid var(--c-border)', background: 'transparent',
                    color: 'var(--c-blue)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4,
                  }}>
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
                    </svg>
                    Modifier
                  </button>
                )}
              </div>
              {editProprietaire && isSuperAdmin ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="form-grid-2" style={{ gap: 8 }}>
                    <div>
                      <label className="detail-form-label">Prénom *</label>
                      <input className="immo-form-input" maxLength={100} value={propPrenom} onChange={e => setPropPrenom(e.target.value)} placeholder="Prénom" {...vProprio.propsChamp('prenom')} />
                      <ErreurChamp id={idErreur('proprio-detail', 'prenom')} message={vProprio.erreurs.prenom} />
                    </div>
                    <div>
                      <label className="detail-form-label">Nom *</label>
                      <input className="immo-form-input" maxLength={100} value={propNom} onChange={e => setPropNom(e.target.value)} placeholder="Nom" {...vProprio.propsChamp('nom')} />
                      <ErreurChamp id={idErreur('proprio-detail', 'nom')} message={vProprio.erreurs.nom} />
                    </div>
                  </div>
                  <div>
                    <label className="detail-form-label">Téléphone *</label>
                    <PhoneInput className="immo-form-input" indicatif value={propTel} onChange={e => setPropTel(e.target.value)} {...vProprio.propsChamp('telephone')} />
                    <ErreurChamp id={idErreur('proprio-detail', 'telephone')} message={vProprio.erreurs.telephone} />
                  </div>
                  <div>
                    <label className="detail-form-label">Email (optionnel)</label>
                    <EmailInput className="immo-form-input" value={propEmail} onChange={e => setPropEmail(e.target.value)} placeholder="email@example.com" {...vProprio.propsChamp('email')} />
                    <ErreurChamp id={idErreur('proprio-detail', 'email')} message={vProprio.erreurs.email} />
                  </div>
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 4 }}>
                    <button className="btn-cancel" onClick={() => { setEditProprietaire(false); const pi = bien.amenites?.proprietaire_info; if (pi) { setPropPrenom(pi.prenom ?? ''); setPropNom(pi.nom ?? ''); setPropTel(pi.telephone ?? ''); setPropEmail(pi.email ?? ''); } }}>
                      Annuler
                    </button>
                    <button className="btn-submit" onClick={handleSaveProprietaire}
                      disabled={saving || vProprio.envoiEnCours}>
                      {saving ? 'Enregistrement…' : 'Enregistrer'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="detail-info-rows">
                  {['prenom', 'nom', 'telephone', 'email'].map(k => bien.amenites.proprietaire_info[k] ? (
                    <div className="detail-info-row" key={k}>
                      <span style={{ textTransform: 'capitalize' }}>{k}</span>
                      <strong style={{ color: k === 'nom' || k === 'prenom' ? 'var(--c-text)' : undefined }}>
                        {bien.amenites.proprietaire_info[k]}
                      </strong>
                    </div>
                  ) : null)}
                </div>
              )}
            </div>
          )}

          {/* Admin approbateur */}
          {bien.approved_by && (
            <div className="detail-card">
              <div className="detail-section-title">Approuvé par</div>
              <div className="detail-author-row">
                <div className="detail-author-avatar">
                  {bien.approved_by.role_principal === 'super_admin'
                    ? 'SA'
                    : `${bien.approved_by.prenom?.[0] ?? ''}${bien.approved_by.nom?.[0] ?? ''}`}
                </div>
                <div>
                  <div className="detail-author-name">
                    {bien.approved_by.role_principal === 'super_admin'
                      ? 'Super Admin'
                      : `${bien.approved_by.prenom ?? ''} ${bien.approved_by.nom ?? ''}`.trim()}
                  </div>
                  {bien.approved_by.role_principal !== 'super_admin' && (
                    <div className="detail-author-email">{bien.approved_by.email}</div>
                  )}
                  <div className="detail-author-role">{libelleRole(bien.approved_by.role_principal ?? bien.approved_by.role)}</div>
                  {bien.approved_at && (
                    <div style={{ fontSize: 11, color: 'var(--c-muted)', marginTop: 2 }}>
                      {new Date(bien.approved_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Historique modération */}
          {(bien.motif_refus || bien.conditions_speciales) && (
            <div className="detail-card detail-card--warn">
              <div className="detail-section-title">Modération</div>
              {bien.motif_refus && (
                <div className="detail-mod-block">
                  <div className="detail-mod-label">Motif de refus</div>
                  <div className="detail-mod-text">{bien.motif_refus}</div>
                </div>
              )}
              {bien.conditions_speciales && (
                <div className="detail-mod-block">
                  <div className="detail-mod-label">Conditions spéciales</div>
                  <div className="detail-mod-text">{bien.conditions_speciales}</div>
                </div>
              )}
            </div>
          )}

          {/* ── Zone d'actions modération ── */}
          {canModerate && <div className="detail-card detail-card--actions">
            <div className="detail-section-title">Actions de modération</div>

              <div className="detail-action-btns">
                {mod !== 'approuve' && (
                  <button
                    className="detail-btn detail-btn--approve"
                    onClick={() => void handleApprove()}
                    disabled={saving || !!blocage}
                    aria-describedby={blocage ? 'blocage-approbation' : undefined}
                  >
                    ✓ Approuver
                  </button>
                )}
                {mod !== 'rejete' && (
                  <button
                    className="detail-btn detail-btn--reject"
                    onClick={() => { setErreurDecision(''); setAction('rejeter'); }}
                    disabled={saving}
                  >
                    ✗ Rejeter
                  </button>
                )}
                {mod !== 'conditionnel' && (
                  <button
                    className="detail-btn detail-btn--cond"
                    onClick={() => { setErreurDecision(''); setAction('conditionnel'); }}
                    disabled={saving}
                  >
                    ⚠ Conditionnel
                  </button>
                )}
                {mod === 'approuve' && (
                  <button
                    className="detail-btn detail-btn--revoke"
                    onClick={() => { setErreurDecision(''); setAction('revoquer'); }}
                    disabled={saving}
                  >
                    ↩ Retirer la publication
                  </button>
                )}
              </div>
            {mod !== 'approuve' && blocage && (
              <p id="blocage-approbation" role="note" style={{ fontSize: 12, color: 'var(--s-red)', margin: '8px 0 0' }}>{blocage}</p>
            )}
            {action && (
              <DialogueDecision decision={action} bienId={bien.id} enCours={saving} erreur={erreurDecision}
                onAnnuler={() => setAction(null)} onConfirmer={confirmerDecision} />
            )}

            <div className="detail-delete-zone">
              {confirmDelete ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '12px 16px', background: 'rgba(220,38,38,0.06)', borderRadius: 10, border: '1px solid rgba(220,38,38,0.25)' }}>
                  <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: 'var(--s-red)' }}>Supprimer définitivement ce bien ? Cette action est irréversible.</p>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      className="detail-btn detail-btn--delete"
                      onClick={handleDelete}
                      disabled={saving}
                      style={{ flex: 1 }}
                    >
                      <TrashIcon size={14} />
                      {saving ? 'Suppression…' : 'Confirmer la suppression'}
                    </button>
                    <button
                      className="detail-btn"
                      onClick={() => setConfirmDelete(false)}
                      disabled={saving}
                      style={{ flex: 1 }}
                    >
                      Annuler
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  className="detail-btn detail-btn--delete"
                  onClick={() => setConfirmDelete(true)}
                  disabled={saving}
                >
                  <TrashIcon size={14} />
                  Supprimer définitivement
                </button>
              )}
            </div>
          </div>}

          {canModerate && mod === 'approuve' && (
            <CarteConclusion
              bien={bien}
              notifier={showToast}
              onDeclaree={() => getAdminBien.byId(bien.id).then(setBien).catch(() => {})}
            />
          )}

        </div>
      </div>
    </>
  );
}
