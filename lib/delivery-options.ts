export const deliveryOptions = [
  { code: "omniva", label: "Omniva Latvija", destination: "Pakomāta nosaukums un pilsēta" },
  { code: "dpd", label: "DPD paku bode", destination: "Paku punkta nosaukums un pilsēta" },
  { code: "latvijas-pasts", label: "Latvijas Pasts", destination: "Adrese, pilsēta un pasta indekss" },
  { code: "pickup", label: "Saņemšana darbnīcā Aizputē", destination: null },
] as const;
