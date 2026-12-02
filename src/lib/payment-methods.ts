// Les deux moyens de payer l'admin : MVola et Orange Money (utilisable côté serveur et navigateur).

export type PayMethod = "mvola" | "orange";

export const PAY_METHOD_NAMES: Record<PayMethod, string> = { mvola: "MVola", orange: "Orange Money" };

/** Une valeur reçue (formulaire, base) -> un moyen connu. Par défaut : MVola (les anciens paiements). */
export function asPayMethod(value: unknown): PayMethod {
  return value === "orange" ? "orange" : "mvola";
}
