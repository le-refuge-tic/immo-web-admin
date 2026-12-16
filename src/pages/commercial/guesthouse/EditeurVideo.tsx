import { useState } from 'react'
import SectionVideo from '../../annonces/SectionVideo'
import { Card } from '../formUi'

/**
 * Vidéo d'une guesthouse ou d'une salle de fêtes dans « Modifier » : même section que pour
 * un bien classique (ajout, remplacement, retrait). Recette du 16/12 : elle manquait ici.
 */
export default function EditeurVideo({ bienId, videoUrl }: { bienId: number; videoUrl?: string | null }) {
  const [url, setUrl] = useState<string | null>(videoUrl ?? null)
  return (
    <Card>
      <SectionVideo bienId={bienId} videoUrl={url} onChange={setUrl} />
    </Card>
  )
}
