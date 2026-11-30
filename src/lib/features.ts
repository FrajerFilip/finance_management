/**
 * Přepínače funkcí, které vyžadují placenou službu (Fáze 3).
 * Bez nastaveného klíče jsou vypnuté a v UI se nezobrazí.
 * Pouze pro server – klíče nikdy neposíláme do prohlížeče.
 */
export const features = {
  aiAssistant: !!process.env.AI_API_KEY,
  bankSync: !!process.env.BANK_AGGREGATOR_SECRET,
} as const;
