import type { VisiblePlayersPage } from "joueurs";
import { BACKDROPS, CLASS_KEYS } from "personnages";
import { createElement } from "react";
import { describe, expect, test, vi } from "vitest";
import {
	type DirectoryQuery,
	readDirectoryQuery,
} from "../app/annuaire/address.ts";
import { Directory } from "../app/annuaire/directory.tsx";
import { classCounts, emptyPage, NO_QUERY, recruit } from "./annuaire.ts";
import { elementsOf, linksOf, render, textOf } from "./balisage.ts";

// L'annuaire se rend ici hors du routeur de Next.js, où le `useRouter()` des choix de la feuille
// lèverait ; le rendu au serveur n'appelle pas le routeur qu'il reçoit.
vi.mock(import("next/navigation"), async (importOriginal) => ({
	...(await importOriginal()),
	useRouter: () => ({}) as never,
}));

function renderDirectory(
	query: DirectoryQuery,
	result: Partial<VisiblePlayersPage>,
): string {
	return render(createElement(Directory, { query, result: emptyPage(result) }));
}

// Une armée de 1 284 recrues des huit classes, dont 12 golems.
const ARMY = classCounts({
	wizard: 160,
	golem: 12,
	warrior: 170,
	dwarf: 165,
	vampire: 190,
	druid: 187,
	peasant: 200,
	fairy: 200,
});

// La recherche « arm », le filtre Magicien et Golem, la page 2.
const FILTERED: DirectoryQuery = {
	search: "arm",
	classKeys: ["wizard", "golem"],
	page: 2,
};

// Le séparateur des milliers en français : l'espace fine insécable (Intl, locale « fr-FR »).
const THIN = "\u202f";

describe("en-tête de l'annuaire", () => {
	test("le titre en tête, sans banderole, puis le chapeau, texte fixe", () => {
		expect(textOf(renderDirectory(NO_QUERY, {}))).toMatch(
			/^L'armée Chaque abonné du compte est une recrue, avec sa classe, ses stats et son sort\. Trouve la tienne\. /,
		);
	});
});

describe("recherche", () => {
	// Le formulaire de la zone de recherche (`<search>`).
	const searchFormOf = (html: string) =>
		elementsOf(html, "search", "search")[0]?.match(
			/<form [\s\S]*<\/form>/,
		)?.[0];

	test("un formulaire GET vers l'annuaire, au champ « q » prérempli, qui garde les classes du filtre, dans l'ordre des classes, et revient à la page 1", () => {
		const form = searchFormOf(
			renderDirectory(FILTERED, { total: 172, classCounts: ARMY }),
		);
		const opening = form?.match(/^<form [^>]*>/)?.[0];
		expect(opening).toContain('action="/"');
		expect(opening).toContain('method="get"');
		expect(form).toMatch(/<input [^>]*name="q"[^>]*value="arm"/);
		expect(form).toMatch(/<input [^>]*placeholder="Ton pseudo Instagram"/);
		expect(form?.match(/<input type="hidden"[^>]*>/g)).toEqual([
			'<input type="hidden" name="classe" value="magicien"/>',
			'<input type="hidden" name="classe" value="golem"/>',
		]);
		expect(form).not.toContain('name="page"');
	});

	test("sans filtre, la recherche ne porte aucune classe", () => {
		const form = searchFormOf(renderDirectory(NO_QUERY, {}));
		expect(form).toMatch(/<input [^>]*name="q"/);
		expect(form).not.toContain('name="classe"');
	});
});

describe("feuille du filtre", () => {
	test("« Toutes les classes », qui vide le filtre, puis les huit classes, chacune avec son nombre, qui s'y coche ou s'en décoche ; chaque lien garde la recherche et revient à la page 1", () => {
		const html = renderDirectory(FILTERED, {
			total: 172,
			classCounts: ARMY,
			page: 2,
			pageCount: 8,
		});
		const [sheet = ""] = elementsOf(html, "dialog", "sheet");
		// L'adresse du filtre en cours, à laquelle une classe non cochée s'ajoute.
		const kept = "/?q=arm&classe=magicien&classe=golem";
		expect(linksOf(sheet)).toEqual([
			{ href: "/?q=arm", text: `Toutes les classes 1${THIN}284` },
			{ href: "/?q=arm&classe=golem", text: "Magicien 160" },
			{ href: "/?q=arm&classe=magicien", text: "Golem 12" },
			{ href: `${kept}&classe=guerrier`, text: "Guerrier 170" },
			{ href: `${kept}&classe=nain`, text: "Nain 165" },
			{ href: `${kept}&classe=vampire`, text: "Vampire 190" },
			{ href: `${kept}&classe=druide`, text: "Druide 187" },
			{ href: `${kept}&classe=paysan`, text: "Paysan 200" },
			{ href: `${kept}&classe=fee`, text: "Fée 200" },
		]);
	});

	// Le texte des liens de la feuille dont le balisage porte `marker`.
	const sheetLinksWith = (html: string, marker: RegExp) =>
		[
			...(elementsOf(html, "dialog", "sheet")[0] ?? "").matchAll(
				/<a [^>]*>[\s\S]*?<\/a>/g,
			),
		]
			.map(([link]) => link)
			.filter((link) => marker.test(link))
			.map(textOf);

	test.each<[string, DirectoryQuery, string[], string[]]>([
		[
			"sans filtre, « Toutes les classes » est mise en avant, sans coche",
			NO_QUERY,
			[`Toutes les classes 1${THIN}284`],
			[],
		],
		[
			"sous le filtre Magicien et Golem, ces deux classes sont cochées, d'une coche nommée « cochée », et aucun choix n'est mis en avant",
			FILTERED,
			[],
			["Magicien 160", "Golem 12"],
		],
	])("%s", (_, query, current, checked) => {
		const html = renderDirectory(query, { classCounts: ARMY });
		expect(sheetLinksWith(html, /^<a [^>]*aria-current="true"/)).toEqual(
			current,
		);
		expect(
			sheetLinksWith(
				html,
				/<svg class="check" role="img" aria-label="cochée"[^>]*>/,
			),
		).toEqual(checked);
	});

	test("un dialogue nommé, ouvert par un bouton qui dit ce qu'il ouvre, et qu'un bouton « Fermer » referme", () => {
		const html = renderDirectory(NO_QUERY, {});
		expect(html).toMatch(
			/<button type="button" class="icon-button" aria-label="Filtrer par classe" aria-haspopup="dialog">/,
		);
		const [sheet = ""] = elementsOf(html, "dialog", "sheet");
		const label = sheet.match(/^<dialog [^>]*aria-labelledby="([^"]+)"/)?.[1];
		expect(sheet).toContain(`<h2 id="${label}">Filtrer par classe</h2>`);
		expect(sheet).toMatch(
			/<form method="dialog"><button [^>]*aria-label="Fermer"[^>]*>/,
		);
	});
});

describe("étiquettes du filtre", () => {
	test("chaque classe du filtre a son étiquette, dans l'ordre des classes, dont le lien la retire seule en gardant la recherche, à la page 1", () => {
		const query = readDirectoryQuery({
			q: "arm",
			classe: ["golem", "magicien"],
			page: "2",
		});
		const html = renderDirectory(query, { total: 172, classCounts: ARMY });
		expect(elementsOf(html, "a", "chip")).toEqual([
			'<a class="chip" href="/?q=arm&amp;classe=golem" aria-label="Retirer le filtre Magicien">Magicien<span aria-hidden="true">×</span></a>',
			'<a class="chip" href="/?q=arm&amp;classe=magicien" aria-label="Retirer le filtre Golem">Golem<span aria-hidden="true">×</span></a>',
		]);
	});

	test("les huit classes cochées : huit étiquettes, dans l'ordre des classes", () => {
		const html = renderDirectory(
			{ ...NO_QUERY, classKeys: [...CLASS_KEYS] },
			{ total: 1284, classCounts: ARMY },
		);
		expect(elementsOf(html, "a", "chip").map(textOf)).toEqual([
			"Magicien ×",
			"Golem ×",
			"Guerrier ×",
			"Nain ×",
			"Vampire ×",
			"Druide ×",
			"Paysan ×",
			"Fée ×",
		]);
	});

	test("sans filtre, ni étiquette ni rangée d'étiquettes", () => {
		const html = renderDirectory(NO_QUERY, {});
		expect(elementsOf(html, "a", "chip")).toEqual([]);
		expect(html).not.toContain('class="chips"');
	});
});

describe("compteur", () => {
	test.each<[string, string, DirectoryQuery, Partial<VisiblePlayersPage>]>([
		[
			"toutes les classes",
			`1${THIN}284 recrues · 8 classes`,
			NO_QUERY,
			{ total: 1284, classCounts: ARMY },
		],
		[
			"sous le filtre Magicien et Golem",
			"172 recrues · 2 classes",
			FILTERED,
			{ total: 172, classCounts: ARMY },
		],
		[
			"sous le filtre Golem et Fée, sans fée",
			"12 recrues · 1 classe",
			{ ...NO_QUERY, classKeys: ["golem", "fairy"] },
			{ total: 12, classCounts: classCounts({ golem: 12 }) },
		],
		[
			"une seule recrue",
			"1 recrue · 1 classe",
			NO_QUERY,
			{ total: 1, classCounts: classCounts({ fairy: 1 }) },
		],
		[
			"deux recrues de deux classes",
			"2 recrues · 2 classes",
			NO_QUERY,
			{ total: 2, classCounts: classCounts({ fairy: 1, golem: 1 }) },
		],
	])("%s : « %s »", (_, counter, query, result) => {
		expect(
			elementsOf(renderDirectory(query, result), "p", "counter").map(textOf),
		).toEqual([counter]);
	});
});

describe("cartes", () => {
	// Les cartes de deux recrues, une fée puis un golem.
	const twoCards = () =>
		elementsOf(
			renderDirectory(NO_QUERY, {
				players: [
					recruit("1", "noahbois", "fairy"),
					recruit("2", "nina_lit", "golem"),
				],
				total: 2,
				classCounts: classCounts({ fairy: 1, golem: 1 }),
			}),
			"li",
			"card",
		);

	test("une carte par recrue, dans l'ordre : la vignette au décor de sa classe, @pseudo, pastille et nom de la classe", () => {
		const cards = twoCards();
		expect(cards.map(textOf)).toEqual(["@noahbois Fée", "@nina_lit Golem"]);
		expect(cards[0]).toContain("--class-color:#3f9c95");
		expect(cards[0]).toContain(encodeURIComponent(BACKDROPS.fairy));
		expect(cards[1]).toContain("--class-color:#857c6c");
		expect(cards[1]).toContain(encodeURIComponent(BACKDROPS.golem));
	});

	test("toute la carte est un lien vers la fiche de la recrue, à son identifiant", () => {
		const cards = twoCards();
		expect(cards.map(linksOf)).toEqual([
			[{ href: "/recrues/1", text: "@noahbois Fée" }],
			[{ href: "/recrues/2", text: "@nina_lit Golem" }],
		]);
		expect(cards[0]).toMatch(
			/^<li [^>]*><a [^>]*href="\/recrues\/1"[^>]*>[\s\S]*<\/a><\/li>$/,
		);
	});
});

describe("pages", () => {
	test.each<[number, (string | null)[]]>([
		[1, [null, "/?q=arm&classe=magicien&classe=golem&page=2"]],
		[
			2,
			[
				"/?q=arm&classe=magicien&classe=golem",
				"/?q=arm&classe=magicien&classe=golem&page=3",
			],
		],
		[3, ["/?q=arm&classe=magicien&classe=golem&page=2", null]],
	])(
		"page %i sur 3 : « Précédente » et « Suivante » mènent aux pages voisines, sous la même recherche et le même filtre, et se désactivent aux bornes",
		(page, [previous, next]) => {
			const [nav = ""] = elementsOf(
				renderDirectory(FILTERED, {
					total: 60,
					classCounts: ARMY,
					page,
					pageCount: 3,
				}),
				"nav",
				"pagination",
			);
			expect(textOf(nav)).toBe(`Précédente Page ${page} sur 3 Suivante`);
			expect(linksOf(nav)).toEqual(
				[
					previous && { href: previous, text: "Précédente" },
					next && { href: next, text: "Suivante" },
				].filter(Boolean),
			);
		},
	);
});

describe("états vides", () => {
	// Sans recherche, le nombre par classe compte toutes les recrues visibles : tout à zéro, l'armée
	// est vide, filtre ou non.
	test.each<[string, string, DirectoryQuery, Partial<VisiblePlayersPage>]>([
		[
			"ni recherche ni filtre, armée vide",
			"L'armée attend ses premières recrues.",
			NO_QUERY,
			{},
		],
		[
			"un filtre, armée vide",
			"L'armée attend ses premières recrues.",
			{ ...NO_QUERY, classKeys: ["golem"] },
			{},
		],
		[
			"une recherche",
			"Aucune recrue ne porte ce pseudo.",
			{ ...NO_QUERY, search: "zzz" },
			{},
		],
		[
			"un filtre sur une classe sans recrue, armée non vide",
			"Aucune recrue ne porte ce pseudo.",
			{ ...NO_QUERY, classKeys: ["golem"] },
			{ classCounts: classCounts({ fairy: 1 }) },
		],
	])(
		"aucune recrue, sous %s : « %s », sans compteur ni pages",
		(_, message, query, result) => {
			const html = renderDirectory(query, result);
			expect(elementsOf(html, "p", "empty").map(textOf)).toEqual([message]);
			expect(elementsOf(html, "p", "counter")).toEqual([]);
			expect(elementsOf(html, "nav", "pagination")).toEqual([]);
		},
	);

	test("des recrues : aucun message d'état vide", () => {
		const html = renderDirectory(NO_QUERY, {
			players: [recruit("1", "noahbois", "fairy")],
			total: 1,
			classCounts: classCounts({ fairy: 1 }),
		});
		expect(elementsOf(html, "p", "empty")).toEqual([]);
	});
});
