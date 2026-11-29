"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { isBackdropClick } from "../sheet-backdrop.ts";
import { once } from "../once.ts";

/**
 * Où mène la fermeture de la fiche : `"back"` revient d'un pas dans l'historique, à l'annuaire
 * laissé derrière dans son état (fiche ouverte d'un clic) ; `"home"` mène à l'annuaire nu, `/`
 * (fiche ouverte directement, sans annuaire derrière elle dans l'historique).
 */
export type SheetClose = "back" | "home";

/**
 * La fermeture que partagent les gestes de la modale, gardée par `once` : un double clic sur
 * « Fermer », ou « Fermer » puis Échap, reculerait sinon de deux pas, hors de l'annuaire laissé
 * derrière, voire hors du site. `router` est le routeur de Next.js, ou tout objet qui a son `back`
 * et son `push`.
 */
export function sheetCloseOf(
	onClose: SheetClose,
	router: { back(): void; push(href: string): void },
): () => void {
	return once(() => (onClose === "back" ? router.back() : router.push("/")));
}

/**
 * La modale qui porte la fiche par-dessus l'annuaire (direction artistique § 3, « Fiche ») : un
 * `<dialog>` modal, ouvert au montage, au centre de l'écran (`globals.css`, `.sheet.modal`). En
 * haut, son titre `title`, d'identifiant `labelledBy`, qui la nomme, et le bouton « Fermer »
 * restent en place ; en dessous, `children` défile seul. Le navigateur y porte le focus et rend
 * inerte le reste de la page. Le bouton « Fermer », Échap et un appui hors de la modale la
 * ferment par la route, selon `onClose`, une seule fois : un second geste avant que la route ne
 * retire la modale ne fait rien. Le retour du navigateur la ferme aussi, par la route.
 * Démontée, la modale rend le focus à l'élément qui l'avait à son ouverture, la carte d'origine,
 * s'il est encore dans la page : un `<dialog>` retiré par la navigation ne le rend pas.
 */
export function Sheet({
	title,
	labelledBy,
	onClose,
	children,
}: {
	title: string;
	labelledBy: string;
	onClose: SheetClose;
	children: ReactNode;
}) {
	const router = useRouter();
	const sheet = useRef<HTMLDialogElement>(null);
	useEffect(() => {
		const dialog = sheet.current;
		const opener = document.activeElement;
		dialog?.showModal();
		return () => {
			// Fermée avant de rendre le focus : remontée aussitôt (mode strict de React, en
			// développement), la modale se rouvre depuis le même élément.
			dialog?.close();
			if (opener instanceof HTMLElement && opener.isConnected) {
				opener.focus();
			}
		};
	}, []);
	// Créée au montage, la fermeture garde l'`onClose` de la page, qui n'en change pas, et le `back`
	// et le `push` du routeur, ceux de son instance unique (next 16.4.6,
	// `client/components/navigation.js`, `useRouter`).
	const [close] = useState(() => sheetCloseOf(onClose, router));
	return (
		// biome-ignore lint/a11y/useKeyWithClickEvents: au clavier, Échap ferme déjà la modale ; ce clic n'est que l'appui hors de la modale.
		<dialog
			className="sheet modal"
			aria-labelledby={labelledBy}
			ref={sheet}
			onCancel={(event) => {
				// Échap ferme par la route, qui retire la modale, et non par le navigateur seul.
				event.preventDefault();
				close();
			}}
			onClick={(event) => {
				if (isBackdropClick(event)) {
					close();
				}
			}}
		>
			<div className="sheet-header">
				<h2 id={labelledBy}>{title}</h2>
				<button
					type="button"
					className="icon-button"
					aria-label="Fermer"
					onClick={close}
				>
					<svg viewBox="0 0 24 24" aria-hidden="true">
						<path d="M6 6l12 12M18 6L6 18" />
					</svg>
				</button>
			</div>
			<div className="sheet-body">{children}</div>
		</dialog>
	);
}
