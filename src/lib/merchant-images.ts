import bread from "@/assets/padaria-manobela.jpg";
import produce from "@/assets/mercado-verde.jpg";
import chicken from "@/assets/cantina-nona.jpg";

const images: Record<string, string> = {
  padaria: bread,
  mercado: produce,
  cantina: chicken,
};

export function imageFor(key: string): string {
  return images[key] ?? bread;
}

export const money = (value: number) => `${new Intl.NumberFormat("pt-AO").format(Math.round(value))} Kz`;
