/**
 * Přepínače funkcí Fáze 3, které vyžadují placenou službu.
 * Bez nastavené proměnné jsou vypnuté a v UI se nezobrazí.
 * Placené klíče se nikdy nedávají do prohlížeče – takové funkce budou potřebovat
 * vlastní serverovou funkci (např. Supabase Edge Function), kde klíč zůstane.
 */
export const features = {
  aiAssistant: process.env.NEXT_PUBLIC_FEATURE_AI === "1",
  bankSync: process.env.NEXT_PUBLIC_FEATURE_BANK === "1",
} as const;
