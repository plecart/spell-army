"use client";

import { usePathname } from "next/navigation";
import type { ReactElement } from "react";

// Les pages de l'annuaire : `/`, et la fiche d'une recrue posée sur lui, ouverte d'un clic ou
// directement.
const DIRECTORY_PAGE = /^\/(?:recrues\/[^/]+)?$/;

/**
 * Le début de l'en-tête de la page `pathname`, à gauche du bouton de thème : sur « Informations »,
 * le lien « ← Accueil » à la place du logo ; sur l'annuaire, le logo puis la banderole
 * « SAISON 1 » ; ailleurs, le logo seul.
 */
export function headerStartOf(pathname: string): ReactElement {
	if (pathname === "/informations") {
		return (
			<a className="back" href="/">
				<span aria-hidden="true">← </span>Accueil
			</a>
		);
	}
	const logo = (
		<a className="logo" href="/">
			SPELL ARMY
		</a>
	);
	return DIRECTORY_PAGE.test(pathname) ? (
		<>
			{logo}
			<p className="banderole">
				<span>SAISON 1</span>
			</p>
		</>
	) : (
		logo
	);
}

/** Le début de l'en-tête de la page qu'on voit (`headerStartOf`). */
export function HeaderStart() {
	return headerStartOf(usePathname());
}
