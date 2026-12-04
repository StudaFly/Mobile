import { getApiErrorMessage, getApiErrorStatus } from '@/core/api/errors';

const MESSAGES: Record<number, string> = {
  404: "Ce document n'existe plus.",
  409: "Ton espace de stockage est plein. Supprime un document pour en ajouter un autre.",
  413: 'Ce fichier est trop volumineux.',
  415: 'Format non pris en charge : choisis un PDF, une photo JPEG ou PNG.',
  429: 'Tu as ajouté beaucoup de documents récemment. Réessaie dans un moment.',
  503: 'Le stockage des documents est momentanément indisponible. Réessaie plus tard.',
};

/** A French message for a documents API error (never the technical detail). */
export function documentErrorMessage(error: unknown): string {
  const status = getApiErrorStatus(error);
  return (status && MESSAGES[status]) || getApiErrorMessage(error);
}
