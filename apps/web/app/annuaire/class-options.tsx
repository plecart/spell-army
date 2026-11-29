"use client";

import { useRouter } from "next/navigation";
import { CLASS_KEYS, type ClassKey } from "personnages";
import {
	type MouseEvent,
	type MouseEventHandler,
	type ReactNode,
	startTransition,
	useOptimistic,
} from "react";
import { classColor } from "../class-style.ts";
import { CLASS_NAMES, directoryHref, toggleClassKey } from "./address.ts";
import { COUNT_FORMAT } from "./count-format.ts";

/**
 * Le contenu de la feuille du filtre : « Toutes les classes », qui vide le filtre, puis chaque
 * classe, qui s'y coche ou s'en décoche, avec son nombre de recrues `classCounts` sous la recherche
 * `search`. Chaque lien garde la recherche et revient à la page 1.
 *
 * La feuille montre la sélection `classKeys` de l'adresse, ou celle des appuis que le serveur n'a
 * pas encore rendus : chaque appui part de la sélection affichée, si bien que deux appuis coup sur
 * coup cumulent leurs classes.
 */
export function ClassOptions({
	search,
	classKeys,
	classCounts,
}: {
	search: string;
	classKeys: ClassKey[];
	classCounts: Record<ClassKey, number>;
}) {
	const router = useRouter();
	const [selection, setSelection] = useOptimistic(classKeys);
	// Le lien vers la sélection `next`. Un clic simple l'affiche aussitôt et y mène par le routeur,
	// sans recharger la page ni la faire défiler ; la sélection affichée vaut tant que la navigation
	// est en cours (next 16.4.6, `dist/docs/01-app/02-guides/interactive-apps.md`, « Step 3 »). La
	// page garde l'état de ses composants quand seuls les paramètres de l'adresse changent (même
	// version, `dist/client/components/layout-router.js`, clé d'état d'un segment) : la feuille
	// reste ouverte. Un clic modifié (nouvel onglet, nouvelle fenêtre), ou sans JavaScript, mène à
	// `href` par le navigateur.
	const linkTo = (next: ClassKey[]) => {
		const href = directoryHref({ search, classKeys: next });
		return {
			href,
			onClick: (event: MouseEvent<HTMLAnchorElement>) => {
				if (!isPlainClick(event)) {
					return;
				}
				event.preventDefault();
				startTransition(() => {
					setSelection(next);
					router.push(href, { scroll: false });
				});
			},
		};
	};
	const total = CLASS_KEYS.reduce(
		(sum, classKey) => sum + classCounts[classKey],
		0,
	);
	return (
		<ul className="class-options">
			<ClassOption
				link={linkTo([])}
				current={selection.length === 0}
				count={total}
			>
				Toutes les classes
			</ClassOption>
			{CLASS_KEYS.map((classKey) => (
				<ClassOption
					key={classKey}
					link={linkTo(toggleClassKey(selection, classKey))}
					count={classCounts[classKey]}
				>
					<span className="dot" style={classColor(classKey)} />
					{CLASS_NAMES[classKey].label}
					{selection.includes(classKey) && (
						<svg
							className="check"
							role="img"
							aria-label="cochée"
							viewBox="0 0 24 24"
						>
							<path d="M5 12l5 5 9-10" />
						</svg>
					)}
				</ClassOption>
			))}
		</ul>
	);
}

// Un clic du bouton principal, sans touche de modification.
const isPlainClick = (event: MouseEvent) =>
	event.button === 0 &&
	!(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey);

// Un choix de la feuille, de lien `link`, suivi de son nombre de recrues. « Toutes les classes »
// est `current` quand aucune classe n'est cochée. Une classe cochée le dit par le nom de sa coche,
// « cochée » : un lien ne porte ni `aria-pressed`, ni `aria-checked`, ni `aria-selected` (biome
// 2.6.9, `useAriaPropsSupportedByRole`, mesuré le 2026-11-29), et `aria-current` ne marque qu'un
// élément d'un ensemble (WAI-ARIA 1.2, `aria-current`).
function ClassOption({
	link,
	current = false,
	count,
	children,
}: {
	link: { href: string; onClick: MouseEventHandler<HTMLAnchorElement> };
	current?: boolean;
	count: number;
	children: ReactNode;
}) {
	return (
		<li>
			<a {...link} aria-current={current ? "true" : undefined}>
				{children}
				<span className="count">{COUNT_FORMAT.format(count)}</span>
			</a>
		</li>
	);
}
