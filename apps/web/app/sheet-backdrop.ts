import type { MouseEvent } from "react";

/**
 * Vrai si `event` est un appui hors d'un dialogue, feuille ou modale, sur son fond : il atteint le
 * `<dialog>` lui-même, jamais son contenu, car un dialogue n'a pas de marge intérieure et son contenu
 * le remplit (`globals.css`, `.sheet`).
 */
export const isBackdropClick = (event: MouseEvent<HTMLDialogElement>) =>
	event.target === event.currentTarget;
