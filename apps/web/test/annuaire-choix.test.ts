import type { ClassKey } from "personnages";
import {
	isValidElement,
	type MouseEvent,
	type ReactElement,
	type ReactNode,
} from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { ClassOptions } from "../app/annuaire/class-options.tsx";
import { classCounts } from "./annuaire.ts";
import { linksOf, render, textOf } from "./balisage.ts";

// Les choix de la feuille s'appellent ici comme une fonction, sans navigateur. Le routeur de Next.js
// est un double qui note les navigations sans jamais les mener à terme : le serveur ne revient pas.
// `useOptimistic` garde la dernière valeur posée, comme React tant que la transition qui la pose
// est en cours (next 16.4.6, `dist/docs/01-app/02-guides/interactive-apps.md`, « Step 2 »). Chaque
// appui rappelle la fonction, comme React rend la feuille à nouveau entre deux appuis : il rend une
// valeur optimiste sur la voie synchrone (react-dom 19.3.1, `dispatchOptimisticSetState`, `lane: 2`).
const doubles = vi.hoisted(() => ({
	router: { push: vi.fn() },
	optimistic: undefined as unknown,
}));
vi.mock(import("next/navigation"), async (importOriginal) => ({
	...(await importOriginal()),
	useRouter: () => doubles.router as never,
}));
vi.mock(import("react"), async (importOriginal) => ({
	...(await importOriginal()),
	useOptimistic: ((passthrough: unknown) => [
		doubles.optimistic ?? passthrough,
		(value: unknown) => {
			doubles.optimistic = value;
		},
	]) as never,
}));

beforeEach(() => {
	doubles.router = { push: vi.fn() };
	doubles.optimistic = undefined;
});

// La recherche des tests, gardée par chaque choix.
const SEARCH = "arm";

// Les choix de la feuille sous la sélection `classKeys` de l'adresse, tels qu'ils s'affichent.
const sheetOf = (classKeys: ClassKey[]) =>
	ClassOptions({
		search: SEARCH,
		classKeys,
		classCounts: classCounts({ wizard: 160, golem: 12 }),
	});

type Anchor = ReactElement<{
	onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
}>;

// Les liens de `node`, chaque composant appelé comme au rendu.
function anchorsOf(node: ReactNode): Anchor[] {
	if (Array.isArray(node)) {
		return node.flatMap(anchorsOf);
	}
	if (!isValidElement<{ children?: ReactNode }>(node)) {
		return [];
	}
	if (typeof node.type === "function") {
		return anchorsOf((node.type as (props: unknown) => ReactNode)(node.props));
	}
	return node.type === "a" ? [node as Anchor] : anchorsOf(node.props.children);
}

// Un clic sur un lien : du bouton principal, sans touche de modification, sauf ce qu'en dit
// `click`. `defaultPrevented` dit s'il a été retenu.
function clickOf(click: Partial<MouseEvent> = {}) {
	return {
		button: 0,
		ctrlKey: false,
		metaKey: false,
		shiftKey: false,
		altKey: false,
		defaultPrevented: false,
		preventDefault() {
			this.defaultPrevented = true;
		},
		...click,
	};
}

// L'appui `click` sur le choix dont le texte commence par `label`, dans la feuille telle qu'elle
// s'affiche sous la sélection `classKeys` de l'adresse.
function tap(classKeys: ClassKey[], label: string, click = clickOf()) {
	const choice = anchorsOf(sheetOf(classKeys)).find((anchor) =>
		textOf(render(anchor)).startsWith(label),
	);
	choice?.props.onClick?.(click as unknown as MouseEvent<HTMLAnchorElement>);
	return click;
}

// Les navigations demandées au routeur, dans l'ordre.
const pushes = () => doubles.router.push.mock.calls;

describe("appui sur un choix de la feuille", () => {
	test.each<[string, ClassKey[], string[], string[]]>([
		[
			"Magicien puis Golem",
			[],
			["Magicien", "Golem"],
			["/?q=arm&classe=magicien", "/?q=arm&classe=magicien&classe=golem"],
		],
		[
			"Golem puis Magicien",
			[],
			["Golem", "Magicien"],
			["/?q=arm&classe=golem", "/?q=arm&classe=magicien&classe=golem"],
		],
		[
			"sous le filtre Magicien, « Toutes les classes » puis Golem",
			["wizard"],
			["Toutes les classes", "Golem"],
			["/?q=arm", "/?q=arm&classe=golem"],
		],
		[
			"Magicien deux fois",
			[],
			["Magicien", "Magicien"],
			["/?q=arm&classe=magicien", "/?q=arm"],
		],
	])(
		"%s, coup sur coup, sans retour du serveur : le second appui part de la sélection du premier",
		(_, classKeys, labels, addresses) => {
			for (const label of labels) {
				tap(classKeys, label);
			}
			expect(pushes()).toEqual(
				addresses.map((address) => [address, { scroll: false }]),
			);
		},
	);

	test("l'appui coche aussitôt la classe, sans attendre le serveur, et chaque lien mène depuis la sélection affichée", () => {
		tap([], "Magicien");
		const html = render(sheetOf([]));
		expect(linksOf(html)).toEqual([
			{ href: "/?q=arm", text: "Toutes les classes 172" },
			{ href: "/?q=arm", text: "Magicien 160" },
			{ href: "/?q=arm&classe=magicien&classe=golem", text: "Golem 12" },
			...["guerrier", "nain", "vampire", "druide", "paysan", "fee"].map(
				(slug) => ({
					href: `/?q=arm&classe=magicien&classe=${slug}`,
					text: expect.any(String),
				}),
			),
		]);
		expect(html).toMatch(/Magicien<svg class="check"[^>]*aria-label="cochée"/);
		expect(html).not.toContain("aria-current");
	});

	test("un clic simple ne recharge pas la page : il est retenu, et l'annuaire navigue par le routeur, sans défiler", () => {
		const click = tap([], "Golem");
		expect({ prevented: click.defaultPrevented, pushes: pushes() }).toEqual({
			prevented: true,
			pushes: [["/?q=arm&classe=golem", { scroll: false }]],
		});
	});

	test.each<[string, Partial<MouseEvent>]>([
		["Ctrl", { ctrlKey: true }],
		["Cmd", { metaKey: true }],
		["Maj", { shiftKey: true }],
		["Alt", { altKey: true }],
		["bouton du milieu", { button: 1 }],
	])(
		"un clic avec %s reste au navigateur : ni retenu, ni navigation par le routeur, ni coche",
		(_, modifier) => {
			const click = tap([], "Golem", clickOf(modifier));
			expect({
				prevented: click.defaultPrevented,
				pushes: pushes(),
				checked: render(sheetOf([])).includes('aria-label="cochée"'),
			}).toEqual({ prevented: false, pushes: [], checked: false });
		},
	);
});
