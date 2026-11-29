import { CLASS_KEYS, type ClassKey } from "personnages";
import { describe, expect, test } from "vitest";
import {
	CLASS_NAMES,
	type DirectoryQuery,
	directoryHref,
	readDirectoryQuery,
	toggleClassKey,
} from "../app/annuaire/address.ts";
import { NO_QUERY } from "./annuaire.ts";

type SearchParams = Parameters<typeof readDirectoryQuery>[0];

/** Les paramètres de `address`, chacun à toutes ses valeurs (`URLSearchParams.getAll`). */
const paramsOf = (address: string): SearchParams => {
	const { searchParams } = new URL(address, "https://annuaire.test");
	return Object.fromEntries(
		[...searchParams.keys()].map((key) => [key, searchParams.getAll(key)]),
	);
};

describe("lecture de l'adresse", () => {
	// Chaque champ (`q`, `classe`, `page`) balayé en une passe : absent, vide, répété, hors forme.
	test.each<[string, SearchParams, DirectoryQuery]>([
		["une adresse nue", {}, NO_QUERY],
		["un paramètre inconnu, ignoré", { tri: "nom" }, NO_QUERY],
		[
			"une recherche",
			{ q: "spell_army" },
			{ ...NO_QUERY, search: "spell_army" },
		],
		["une recherche vide", { q: "" }, NO_QUERY],
		[
			"une recherche entourée de blancs",
			{ q: "  arm  " },
			{ ...NO_QUERY, search: "arm" },
		],
		[
			"une recherche précédée de « @ »",
			{ q: "@arm" },
			{ ...NO_QUERY, search: "arm" },
		],
		[
			"une recherche répétée : la première",
			{ q: ["arm", "golem"] },
			{ ...NO_QUERY, search: "arm" },
		],
		[
			"une recherche de 31 caractères, tronquée à 30",
			{ q: "a".repeat(31) },
			{ ...NO_QUERY, search: "a".repeat(30) },
		],
		[
			"la classe « golem »",
			{ classe: "golem" },
			{ ...NO_QUERY, classKeys: ["golem"] },
		],
		[
			"la classe « fee »",
			{ classe: "fee" },
			{ ...NO_QUERY, classKeys: ["fairy"] },
		],
		[
			"une classe répétée : toutes, dans l'ordre des classes, sans doublon",
			{ classe: ["golem", "magicien", "golem"] },
			{ ...NO_QUERY, classKeys: ["wizard", "golem"] },
		],
		[
			"une classe connue et une inconnue : la connue",
			{ classe: ["magicien", "inconnue"] },
			{ ...NO_QUERY, classKeys: ["wizard"] },
		],
		[
			"une classe répétée, vide puis connue : la connue",
			{ classe: ["", "golem"] },
			{ ...NO_QUERY, classKeys: ["golem"] },
		],
		[
			"une classe répétée, toutes inconnues",
			{ classe: ["inconnue", "autre"] },
			NO_QUERY,
		],
		["une classe répétée, sans valeur", { classe: [] }, NO_QUERY],
		["une classe inconnue", { classe: "inconnue" }, NO_QUERY],
		["une classe vide", { classe: "" }, NO_QUERY],
		["une classe accentuée", { classe: "fée" }, NO_QUERY],
		["une classe en majuscules", { classe: "Golem" }, NO_QUERY],
		["une classe sous son nom du modèle", { classe: "wizard" }, NO_QUERY],
		[
			"une classe qui nomme une propriété d'objet",
			{ classe: "toString" },
			NO_QUERY,
		],
		["la page 2", { page: "2" }, { ...NO_QUERY, page: 2 }],
		["la page 007", { page: "007" }, { ...NO_QUERY, page: 7 }],
		[
			"une page répétée : la première",
			{ page: ["3", "4"] },
			{ ...NO_QUERY, page: 3 },
		],
		["une page vide", { page: "" }, NO_QUERY],
		["la page 0", { page: "0" }, NO_QUERY],
		["une page négative", { page: "-2" }, NO_QUERY],
		["une page décimale", { page: "2.5" }, NO_QUERY],
		["une page en notation scientifique", { page: "1e3" }, NO_QUERY],
		["une page entourée de blancs", { page: " 2 " }, NO_QUERY],
		["une page non numérique", { page: "deux" }, NO_QUERY],
	])("%s", (_, params, expected) => {
		expect(readDirectoryQuery(params)).toEqual(expected);
	});

	test("chaque classe a son nom dans l'adresse, et chacun se relit", () => {
		expect(
			CLASS_KEYS.map((classKey) =>
				readDirectoryQuery({ classe: CLASS_NAMES[classKey].slug }),
			),
		).toEqual(
			CLASS_KEYS.map((classKey) => ({ ...NO_QUERY, classKeys: [classKey] })),
		);
	});

	test("les huit classes, données à rebours, se relisent dans l'ordre des classes", () => {
		const slugs = CLASS_KEYS.map((classKey) => CLASS_NAMES[classKey].slug);
		expect(readDirectoryQuery({ classe: slugs.toReversed() })).toEqual({
			...NO_QUERY,
			classKeys: [...CLASS_KEYS],
		});
	});
});

describe("écriture de l'adresse", () => {
	test.each<[string, Partial<DirectoryQuery>, string]>([
		["rien", {}, "/"],
		["la page 1, qui ne s'écrit pas", { page: 1 }, "/"],
		["aucune classe, qui ne s'écrit pas", { classKeys: [] }, "/"],
		["une recherche", { search: "arm" }, "/?q=arm"],
		[
			"une recherche et une classe",
			{ search: "arm", classKeys: ["fairy"] },
			"/?q=arm&classe=fee",
		],
		[
			"une classe et une page",
			{ classKeys: ["golem"], page: 2 },
			"/?classe=golem&page=2",
		],
		[
			"des classes en désordre et en double : dans l'ordre des classes, sans doublon",
			{ classKeys: ["golem", "wizard", "golem"] },
			"/?classe=magicien&classe=golem",
		],
		["une recherche à encoder", { search: "a&b" }, "/?q=a%26b"],
	])("%s", (_, query, href) => {
		expect(directoryHref(query)).toBe(href);
	});

	test.each<[string, string]>([
		[
			"/?classe=golem&classe=magicien&classe=golem",
			"/?classe=magicien&classe=golem",
		],
		["/?classe=magicien&classe=inconnue", "/?classe=magicien"],
		["/?classe=inconnue", "/"],
		[
			"/?q=arm&classe=fee&classe=nain&page=2",
			"/?q=arm&classe=nain&classe=fee&page=2",
		],
	])(
		"%s se relit et se réécrit en %s, qui se relit à l'identique",
		(address, canonical) => {
			const query = readDirectoryQuery(paramsOf(address));
			expect(directoryHref(query)).toBe(canonical);
			expect(readDirectoryQuery(paramsOf(canonical))).toEqual(query);
		},
	);
});

describe("bascule d'une classe", () => {
	test.each<[string, ClassKey[], ClassKey, ClassKey[]]>([
		["cochée sur un filtre vide", [], "golem", ["golem"]],
		[
			"cochée, rangée dans l'ordre des classes",
			["golem"],
			"wizard",
			["wizard", "golem"],
		],
		["décochée, les autres gardées", ["wizard", "golem"], "golem", ["wizard"]],
		["décochée, la dernière : filtre vide", ["golem"], "golem", []],
	])("une classe %s", (_, classKeys, classKey, expected) => {
		expect(toggleClassKey(classKeys, classKey)).toEqual(expected);
	});
});
