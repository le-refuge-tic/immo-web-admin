import axios from 'axios';
const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api/v1';
const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem('access_token')}` } });

/**
 * Plan recette 2.14 — compteurs calculés par le serveur (décision du 23/12) :
 * `messages` = non lus par moi ; `supervision` = en attente des commerciaux
 * (null pour un commercial). Plus de masque de lecture dans le navigateur.
 */
export interface CompteursMessages {
  messages: number;
  supervision: number | null;
}

/** Signal pour rafraîchir les badges après une lecture. */
export const EVENEMENT_CONV_LUE = 'conv-read';

/**
 * Marque lue une conversation dont je suis participant (le serveur refuse les autres) :
 * ouvrir une conversation supervisée ne change pas les compteurs.
 */
export async function marquerLue(id: number): Promise<void> {
  await axios.post(`${BASE}/chat/conversations/${id}/lus`, {}, auth());
  window.dispatchEvent(new CustomEvent(EVENEMENT_CONV_LUE, { detail: { id } }));
}

/* ── API ─────────────────────────────────────────────────────── */

export const getMessages = {
  conversations: (params?: any) =>
    axios.get(`${BASE}/admin/conversations`, { ...auth(), params }).then(r => r.data),

  thread: (id: number, params?: any) =>
    axios.get(`${BASE}/admin/conversations/${id}/messages`, { ...auth(), params }).then(r => r.data),

  supervision: (params?: any) =>
    axios.get(`${BASE}/admin/conversations`, { ...auth(), params: { limit: 200, ...params } }).then(r => {
      const raw = r.data;
      const data: any[] = raw.data ?? raw;
      return { data, total: raw.total ?? data.length };
    }),

  compteurs: (): Promise<CompteursMessages> =>
    axios.get(`${BASE}/admin/conversations/compteurs`, auth()).then(r => r.data),
};
